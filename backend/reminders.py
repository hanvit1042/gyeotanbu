"""Foreground-only reminder API. Register router and init_reminders after accounts.

Only an authenticated elder (or a sample-only demo) can use the routes. The
browser cookie selects one setting inside the authorized family, never a family
or a user. /open is also a manual check of today's configured occurrence; it
works before the configured time and does not consume an automatic prompt.
"""
import os
import re
import secrets
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, conint

try:
    from .accounts_store import digest, transaction
    from .access import access
    from .reminder_store import (ANSWERS, answer_for, claim_notice, describe, dismiss_notice, eligible_rx,
                                 init_reminders, local_now, remove_setting, rx_for_setting, save_setting,
                                 setting_for, valid_day, write_answer)
except ImportError:
    from accounts_store import digest, transaction
    from access import access
    from reminder_store import (ANSWERS, answer_for, claim_notice, describe, dismiss_notice, eligible_rx,
                                init_reminders, local_now, remove_setting, rx_for_setting, save_setting,
                                setting_for, valid_day, write_answer)

router = APIRouter(prefix='/api/reminders')
DEVICE_COOKIE = 'gyeot_reminder_device'
RxId = conint(strict=True, ge=1, le=2**53 - 1)


class ReminderSetting(BaseModel):
    rxId: RxId
    time: str = Field(min_length=5, max_length=5)
    zone: str = Field(min_length=1, max_length=100)


class Occurrence(BaseModel):
    day: str = Field(min_length=10, max_length=10)
    rxId: RxId


class Reply(Occurrence):
    value: Literal['먹었어요', '안 먹었어요', '기억 안 나요']


def reminder_access(c, request):
    user, space, cfg = access(c, request)
    if user['role'] not in ('elder', 'demo'):
        raise HTTPException(403, '어르신 계정에서 복약 알림을 이용할 수 있어요.')
    return user, space, cfg


def browser(request, response=None):
    token = request.cookies.get(DEVICE_COOKIE, '')
    if re.fullmatch(r'[A-Za-z0-9_-]{32}', token):
        return digest(token)
    if response is None:
        return None
    token = secrets.token_urlsafe(24)
    secure = (request.url.scheme == 'https' or request.headers.get('x-forwarded-proto') == 'https'
              or os.environ.get('CARE_HTTPS_ONLY') == '1')
    response.set_cookie(DEVICE_COOKIE, token, httponly=True, secure=secure, samesite='lax',
                        max_age=365 * 86400, path='/')
    return digest(token)


def setting_clock(body):
    if not re.fullmatch(r'(?:[01][0-9]|2[0-3]):[0-5][0-9]', body.time):
        raise HTTPException(422, '알림 시각을 다시 선택해 주세요.')
    if (not re.fullmatch(r'[A-Za-z0-9_+.-]+(?:/[A-Za-z0-9_+.-]+)*', body.zone)
            or body.zone in ('localtime', 'posixrules') or body.zone.startswith(('right/', 'posix/'))):
        raise HTTPException(422, '휴대폰 시간대를 확인해 주세요.')
    try:
        return local_now(body.zone)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, '휴대폰 시간대를 확인해 주세요.')


def actual_occurrence(c, request, body):
    user, space, cfg = reminder_access(c, request)
    if not valid_day(body.day):
        raise HTTPException(422, '복약 날짜를 다시 확인해 주세요.')
    setting = setting_for(c, space, browser(request))
    stale = '이 알림의 복약 회차를 다시 확인해 주세요. 설정이나 날짜가 바뀌었을 수 있어요.'
    if setting is None or setting['rx_id'] != body.rxId:
        raise HTTPException(409, stale)
    now = local_now(setting['zone'])
    if body.day != now.date().isoformat():
        raise HTTPException(409, stale)
    rx = rx_for_setting(c, user['role'], setting, body.day)
    if not rx:
        raise HTTPException(409, stale)
    return user, cfg, setting, now, rx


@router.get('')
def get_settings(request: Request, response: Response):
    with transaction() as c:
        _, space, _ = reminder_access(c, request)
        return {'setting': describe(setting_for(c, space, browser(request, response)))}


@router.put('')
def put_settings(body: ReminderSetting, request: Request, response: Response):
    with transaction(True) as c:
        user, space, _ = reminder_access(c, request)
        today = setting_clock(body).date().isoformat()
        rx = eligible_rx(c, space, body.rxId, user['role'], today)
        if not rx:
            raise HTTPException(404, '오늘 알림을 설정할 수 있는 약봉투를 선택해 주세요.')
        saved = save_setting(c, space, browser(request, response), rx, body.time, body.zone)
        return {'setting': describe(saved)}


@router.delete('')
def delete_settings(request: Request):
    with transaction(True) as c:
        _, space, _ = reminder_access(c, request)
        remove_setting(c, space, browser(request))
        return {'ok': True}


@router.post('/check')
def check(request: Request):
    empty = {'notice': None, 'fresh': False}
    with transaction(True) as c:
        user, space, _ = reminder_access(c, request)
        setting = setting_for(c, space, browser(request))
        if setting is None:
            return empty
        now = local_now(setting['zone'])
        day = now.date().isoformat()
        if now.strftime('%H:%M') < setting['minute'] or not rx_for_setting(c, user['role'], setting, day):
            return empty
        existing = answer_for(c, space, setting['rx_id'], day)
        if existing and existing['value'] in ANSWERS:
            return empty
        notice, fresh = claim_notice(c, setting, day)
        return {'notice': notice, 'fresh': fresh}


@router.post('/dismiss')
def dismiss(body: Occurrence, request: Request):
    with transaction(True) as c:
        _, _, setting, _, _ = actual_occurrence(c, request, body)
        dismiss_notice(c, setting, body.day)
        return {'ok': True}


@router.post('/open')
def open_occurrence(body: Occurrence, request: Request):
    with transaction() as c:
        _, _, setting, _, rx = actual_occurrence(c, request, body)
        return {'rx': rx, 'answer': answer_for(c, setting['space'], rx['id'], body.day)}


@router.post('/answer')
def answer(body: Reply, request: Request):
    with transaction(True) as c:
        user, cfg, setting, now, rx = actual_occurrence(c, request, body)
        space = setting['space']
        saved = answer_for(c, space, rx['id'], body.day)
        if saved is not None:
            return {'answer': saved, 'already': True}
        author = cfg.get('relation') or user['name'] if user['role'] == 'demo' else user['name']
        saved = write_answer(c, space, rx, author, user['role'], now, body.value)
        return {'answer': saved, 'already': False}
