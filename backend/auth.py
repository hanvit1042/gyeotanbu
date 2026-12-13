import hmac
import os
import re
import secrets
import sqlite3
import time
from typing import Literal
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
try:
    from .accounts_store import COOKIE, digest, issue, new_space, password_key, session, space_for, throttle, transaction
except ImportError:
    from accounts_store import COOKIE, digest, issue, new_space, password_key, session, space_for, throttle, transaction

router = APIRouter(prefix='/api/auth')

class Credentials(BaseModel):
    login: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=128)

class Registration(Credentials):
    name: str = Field(min_length=1, max_length=30)
    role: Literal['elder', 'guardian']
    code: str = Field(default='', max_length=64)

class Invitation(BaseModel):
    target: str = Field(min_length=4, max_length=32)

class Acceptance(BaseModel):
    code: str = Field(min_length=1, max_length=32)

def owner(c, request):
    u = session(c, request)
    if u['role'] != 'elder':
        raise HTTPException(403, '어르신 계정에서만 가족 연결을 관리해요.')
    return space_for(c, u)['id']

@router.get('/me')
def me(request: Request):
    with transaction() as c:
        u = session(c, request, False)
        result = dict(role='guest', name='', login='', connected=False, members=[], invites=[],
                      needsSignupCode=bool(os.environ.get('CARE_SIGNUP_CODE')))
        if not u:
            return result
        s = space_for(c,u,False)
        result.update(role=u['role'], name=u['name'], login='' if u['role']=='demo' else u['login'],
                      connected=bool(s), tag=u['tag'])
        if u['role']=='elder':
            result['members'] = [dict(r) for r in c.execute('''SELECT u.id,u.login,u.name FROM care_users u
                JOIN care_links l ON l.user_id=u.id WHERE l.space=?''', (s['id'],))]
            result['invites'] = [dict(r) for r in c.execute('''SELECT i.id,u.login AS target,i.expires
                FROM care_invites i JOIN care_users u ON u.id=i.target WHERE i.space=? AND i.expires>?''',
                (s['id'], int(time.time())))]
        return result

@router.post('/register')
def register(body: Registration, request:Request, response:Response):
    name, login = body.name.strip(), body.login.strip().lower()
    if not re.fullmatch('[a-z0-9_]{4,32}',login) or len(body.password)<10 or not name:
        raise HTTPException(422,'아이디는 영문·숫자·밑줄 4~32자, 비밀번호는 10자 이상으로 입력해 주세요.')
    throttle(request, 'register', 30)
    # A server reachable from the internet only accepts accounts from people who were given this code.
    required = os.environ.get('CARE_SIGNUP_CODE', '')
    if required and not hmac.compare_digest(body.code.strip().upper().encode(), required.upper().encode()):
        raise HTTPException(403, '가입코드를 확인해 주세요. 가족 대표에게 받을 수 있어요.')
    salt = secrets.token_hex(16)
    key = password_key(body.password, salt)
    with transaction(True) as c:
        try:
            uid = c.execute('INSERT INTO care_users(login,name,role,salt,secret) VALUES(?,?,?,?,?)',
                            (login,name,body.role,salt,key)).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409, '사용 중인 아이디예요. 다른 아이디로 시작해 주세요.')
        if body.role=='elder':
            new_space(c,uid,name)
        issue(c,request,response,uid)
    return {'ok': True}

@router.post('/login')
def login(body:Credentials, request:Request, response:Response):
    throttle(request,'login',60)
    with transaction(True) as c:
        u=c.execute("SELECT * FROM care_users WHERE login=? AND role!='demo'",(body.login.lower().strip(),)).fetchone()
        actual=password_key(body.password, u['salt'] if u else '00'*16)
        if not u or not hmac.compare_digest(actual,u['secret']):
            raise HTTPException(401,'아이디 또는 비밀번호를 확인해 주세요.')
        issue(c, request, response, u['id'])
    return {'ok':True}

@router.post('/demo')
def demo(request:Request, response:Response):
    throttle(request, 'demo', 40)
    with transaction(True) as c:
        u=session(c,request,False)
        if u and u['role']!='demo':
            raise HTTPException(409,'체험 공간은 로그아웃 후 이용해 주세요.')
        if not u:
            uid=c.execute('INSERT INTO care_users(login,name,role,salt,secret) VALUES(?,?,?,?,?)',
                          ('demo:'+secrets.token_hex(18),'체험 가족','demo','','')).lastrowid
            new_space(c,uid,'체험 가족',True)
            issue(c,request,response,uid)
    return {'ok':True}

@router.post('/logout')
def logout(request:Request,response:Response):
    with transaction(True) as c:
        c.execute('DELETE FROM care_sessions WHERE token=?',(digest(request.cookies.get(COOKIE,'')),))
    response.delete_cookie(COOKIE,path='/')
    return {'ok':True}

@router.post('/invites')
def invite(body:Invitation,request:Request):
    throttle(request,'invite',40)
    with transaction(True) as c:
        sid=owner(c,request)
        u=c.execute("SELECT id FROM care_users WHERE login=? AND role='guardian'",(body.target.lower().strip(),)).fetchone()
        if not u:
            raise HTTPException(422,'보호자 계정을 먼저 만들고 아이디를 확인해 주세요.')
        if c.execute('SELECT 1 FROM care_links WHERE user_id=?',(u['id'],)).fetchone():
            raise HTTPException(409,'이미 가족에 연결된 보호자예요.')
        code=secrets.token_hex(6).upper()
        expires=int(time.time())+86400
        c.execute('DELETE FROM care_invites WHERE space=? AND target=?',(sid,u['id']))
        c.execute('INSERT INTO care_invites(space,target,digest,expires) VALUES(?,?,?,?)',
                  (sid,u['id'],digest(code),expires))
    return {'code':code,'expires':expires}

@router.post('/join')
def join(body:Acceptance,request:Request):
    throttle(request,'join',40)
    with transaction(True) as c:
        u=session(c,request)
        if u['role']!='guardian':
            raise HTTPException(403,'보호자 계정으로 초대를 수락해 주세요.')
        item=c.execute('SELECT * FROM care_invites WHERE digest=? AND target=? AND expires>?',
                       (digest(body.code.strip().upper()),u['id'],int(time.time()))).fetchone()
        if not item:
            raise HTTPException(422,'이 계정에 발급된 유효한 초대 코드인지 확인해 주세요.')
        if space_for(c,u,False):
            raise HTTPException(409,'이미 가족에 연결되어 있어요.')
        c.execute('INSERT INTO care_links VALUES(?,?)',(u['id'],item['space']))
        c.execute('DELETE FROM care_invites WHERE target=?',(u['id'],))
    return {'ok':True}

@router.delete('/invites/{iid}')
def cancel(iid:int,request:Request):
    with transaction(True) as c:
        if not c.execute('DELETE FROM care_invites WHERE space=? AND id=?',(owner(c,request),iid)).rowcount:
            raise HTTPException(404,'초대가 없어요.')
    return {'ok':True}

@router.delete('/members/{uid}')
def unlink(uid:int,request:Request):
    with transaction(True) as c:
        sid=owner(c,request)
        if not c.execute('DELETE FROM care_links WHERE space=? AND user_id=?',(sid,uid)).rowcount:
            raise HTTPException(404,'연결된 보호자가 아니에요.')
        c.execute('DELETE FROM care_invites WHERE target=? AND space=?',(uid,sid))
    return {'ok':True}
