"""Database rules for foreground reminders; no push, subscription, or background jobs.

The caller must obtain the space with access() and keep checking and writing in a
single immediate transaction. A setting is bound to a browser digest; a daily
claim belongs to the space and survives setting replacement or deletion.
"""
import json
import re
import secrets
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

try:
    from .accounts_store import transaction
    from .access import public_record
except ImportError:
    from accounts_store import transaction
    from access import public_record

PERIODS = ('아침', '점심', '저녁', '취침 전')
ANSWERS = ('먹었어요', '안 먹었어요', '기억 안 나요')


def init_reminders():
    """Call after init_accounts(); only creates new tables."""
    with transaction(True) as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS care_reminder_settings(
            space INTEGER PRIMARY KEY REFERENCES care_spaces(id) ON DELETE CASCADE,
            device TEXT NOT NULL,
            rx_id INTEGER NOT NULL REFERENCES family_records(id) ON DELETE CASCADE,
            period TEXT NOT NULL,
            minute TEXT NOT NULL,
            zone TEXT NOT NULL,
            generation TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS care_reminder_notices(
            space INTEGER NOT NULL REFERENCES care_spaces(id) ON DELETE CASCADE,
            day TEXT NOT NULL,
            generation TEXT NOT NULL,
            dismissed INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(space,day)
        );
        ''')


def utc_now():
    return datetime.now(timezone.utc)


def local_now(zone):
    return utc_now().astimezone(ZoneInfo(zone))


def valid_day(value):
    try:
        return date.fromisoformat(value).isoformat() == value
    except (ValueError, TypeError):
        return False


def sample_record(rx):
    # Mirror the existing records view's historical example markers.
    meta = rx['meta']
    flags = {'true', '1', 'yes', 'sample', 'demo', '예시', '시연'}
    labels = {'sample', 'demo', 'example', 'seed', '예시', '시연'}
    return (any(meta.get(k, '').lower() in flags for k in ('sample', 'demo', 'isSample', 'is_sample'))
            or any(meta.get(k, '').lower() in labels for k in ('source', 'origin', 'mode'))
            or (not meta.get('source') and bool(re.match(r'^(?:예시|시연|샘플)(?:\s|$)', rx['author']))))


def eligible_rx(c, space, rx_id, role, day):
    row = c.execute("SELECT * FROM family_records WHERE space=? AND id=? AND kind='prescription'",
                    (space, rx_id)).fetchone()
    if row is None:
        return None
    rx = public_record(row)
    meta = rx['meta']
    if role == 'demo':
        if meta.get('source') != 'sample':
            return None
    elif sample_record(rx):
        return None
    end = meta.get('endDay', '')
    if (rx['value'] not in PERIODS or not valid_day(rx['day']) or rx['day'] > day
            or meta.get('active') == 'false' or (end and (not valid_day(end) or end <= day))):
        return None
    # A newer snapshot may be from a different local day; do not use it early.
    if meta.get('lastEvent'):
        try:
            event_day = json.loads(meta['lastEvent']).get('day')
        except (ValueError, AttributeError):
            return None
        if not valid_day(event_day) or event_day > day:
            return None
    return rx


def setting_for(c, space, device):
    if not device:
        return None
    return c.execute('SELECT * FROM care_reminder_settings WHERE space=? AND device=?', (space, device)).fetchone()


def describe(setting):
    if setting is None:
        return None
    return dict(rxId=setting['rx_id'], time=setting['minute'], zone=setting['zone'], enabled=True)


def save_setting(c, space, device, rx, minute, zone):
    c.execute('''INSERT INTO care_reminder_settings(space,device,rx_id,period,minute,zone,generation)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(space) DO UPDATE SET device=excluded.device,
        rx_id=excluded.rx_id,period=excluded.period,minute=excluded.minute,zone=excluded.zone,
        generation=excluded.generation
        WHERE device!=excluded.device OR rx_id!=excluded.rx_id OR period!=excluded.period
            OR minute!=excluded.minute OR zone!=excluded.zone''',
              (space, device, rx['id'], rx['value'], minute, zone, secrets.token_hex(16)))
    return setting_for(c, space, device)


def remove_setting(c, space, device):
    if device:
        c.execute('DELETE FROM care_reminder_settings WHERE space=? AND device=?', (space, device))


def rx_for_setting(c, role, setting, day):
    rx = eligible_rx(c, setting['space'], setting['rx_id'], role, day)
    # A different period is a different occurrence and must be selected again.
    return rx if rx and rx['value'] == setting['period'] else None


def answer_for(c, space, rx_id, day):
    row = c.execute('''SELECT * FROM family_records WHERE space=? AND kind='dose' AND day=?
        AND CAST(json_extract(meta,'$.rx') AS TEXT)=?
        ORDER BY (value IN (?,?,?)) DESC,time DESC,id DESC LIMIT 1''',
                    (space, day, str(rx_id), *ANSWERS)).fetchone()
    # Prefer a valid answer among any legacy duplicates, but never overwrite a row.
    return public_record(row) if row is not None else None


def write_answer(c, space, rx, author, role, now, value):
    day = now.date().isoformat()
    snapshot = rx['meta']
    detail = rx['detail'] or snapshot.get('hospital', '')[:5000]
    meta = dict(source='sample' if role == 'demo' else 'actual', input='self', rx=str(rx['id']),
                period=rx['value'], drug=snapshot.get('drug', '')[:140], dose=snapshot.get('dose', '')[:80],
                recordedDay=day)
    rid = c.execute('''INSERT INTO family_records(space,kind,day,time,title,value,detail,author,meta)
        VALUES(?,'dose',?,?,?,?,?,?,?)''',
                    (space, day, now.strftime('%H:%M'), rx['title'], value, detail, author,
                     json.dumps(meta, ensure_ascii=False))).lastrowid
    return public_record(c.execute('SELECT * FROM family_records WHERE space=? AND id=?', (space, rid)).fetchone())


def claim_notice(c, setting, day):
    space, generation = setting['space'], setting['generation']
    fresh = bool(c.execute('''INSERT INTO care_reminder_notices(space,day,generation) VALUES(?,?,?)
        ON CONFLICT(space,day) DO NOTHING''', (space, day, generation)).rowcount)
    if fresh:
        # Retain a short buffer across time-zone changes, not long-term activity logs.
        cutoff = (date.fromisoformat(day) - timedelta(days=7)).isoformat()
        c.execute('DELETE FROM care_reminder_notices WHERE space=? AND day<?', (space, cutoff))
    pending = c.execute('''SELECT 1 FROM care_reminder_notices
        WHERE space=? AND day=? AND generation=? AND dismissed=0''', (space, day, generation)).fetchone()
    return (dict(day=day, rxId=setting['rx_id']) if pending else None), fresh


def dismiss_notice(c, setting, day):
    c.execute('''UPDATE care_reminder_notices SET dismissed=1 WHERE space=? AND day=? AND generation=?''',
              (setting['space'], day, setting['generation']))
