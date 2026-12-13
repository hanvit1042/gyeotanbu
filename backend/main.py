import json
import sqlite3
from pathlib import Path
from datetime import date, time as daytime
from typing import Literal
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
try:
    from .accounts_store import init_accounts, transaction
    from .auth import router as auth_router
    from .access import access, check_scope, config_view, get_record, may_see, public_record
    from .daily import validate_answer
    from .reminders import router as reminder_router
    from .reminder_store import init_reminders
    from .drugs import router as drug_router, canonical_prescription
except ImportError:
    from accounts_store import init_accounts, transaction
    from auth import router as auth_router
    from access import access, check_scope, config_view, get_record, may_see, public_record
    from daily import validate_answer
    from reminders import router as reminder_router
    from reminder_store import init_reminders
    from drugs import router as drug_router, canonical_prescription
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
init_accounts()
init_reminders()
app.include_router(auth_router)
app.include_router(drug_router)
app.include_router(reminder_router)
KINDS = {'checkin','dailyAnswer','measurement','dose','prescription','rxchange','appointment','note','question'}
@app.middleware('http')
async def private_api(request:Request, call_next):
    if request.method not in ('GET','HEAD','OPTIONS') and request.headers.get('x-care-client')!='family-workspace':
        return JSONResponse({'detail':'앱 화면에서 다시 요청해 주세요.'}, status_code=403)
    response=await call_next(request)
    response.headers['Cache-Control']='private, no-store'
    response.headers['X-Content-Type-Options']='nosniff'
    return response
@app.get('/api/health')
def health():
    return {'ok':True}
class CareRecord(BaseModel):
    kind: str = Field(max_length=24)
    day: str = Field(max_length=10)
    time: str = Field(max_length=8)
    title: str = Field(min_length=1,max_length=300)
    value: str = Field(default='',max_length=1500)
    detail: str = Field(default='',max_length=5000)
    author: str = Field(default='보호자',max_length=40)
    meta: dict[str,str] = Field(default_factory=dict)
class FamilyConfig(BaseModel):
    name: str = Field(min_length=1,max_length=30)
    relation: str = Field(min_length=1,max_length=15)
    caregiver: str = Field(min_length=1,max_length=30)
    consent: bool
    questions: list[str]
    remind: bool
    shared: list[str]
    contact: str = Field(default='',max_length=20)
    diagnosis: str = Field(default='',max_length=120)
    weightDays: str = Field(default='',max_length=2)
    weightRise: str = Field(default='',max_length=8)
    heartFailureMode: Literal['off','example','confirmed'] = 'off'
    conditionCheckedOn: str = Field(default='',max_length=10)
def valid_fields(row,previous=None):
    try:
        date.fromisoformat(row.day)
        daytime.fromisoformat(row.time)
    except ValueError:
        raise HTTPException(422,'날짜와 시간을 확인해 주세요.')
    if row.kind not in KINDS or not row.title.strip():
        raise HTTPException(422,'기록 이름과 종류를 확인해 주세요.')
    if row.kind == 'dailyAnswer':
        validate_answer(row)
    if row.kind == 'prescription':
        row.meta=canonical_prescription(row.meta,previous)
    if row.kind == 'measurement':
        try:
            num=float(row.value)
            bounds={'체중':(0,600),'수축기 혈압':(0,400),'수분 섭취량':(-1,15000)}
            lo,hi=bounds.get(row.title,(0,100000))
            if not lo < num <= hi: raise ValueError()
        except ValueError:
            raise HTTPException(422,'측정값과 단위를 확인해 주세요.')
    if len(json.dumps(row.meta,ensure_ascii=False))>16000:
        raise HTTPException(422,'메모를 줄여 주세요.')
    return (row.kind,row.day,row.time,row.title.strip(),row.value.strip(),row.detail.strip(),row.author,
            json.dumps(row.meta,ensure_ascii=False))
@app.get('/api/care')
def care_state(request:Request,view:Literal['guardian','elder']='guardian'):
    with transaction() as c:
        user,sid,cfg=access(c,request)
        records=c.execute('SELECT * FROM family_records WHERE space=? ORDER BY day DESC,time DESC,id DESC',(sid,))
        return {'entries':[public_record(r) for r in records if may_see(user,cfg,r,view)],'family':config_view(cfg,user)}

def attribute(row,user):
    if user['role']=='demo':
        return
    row.author=user['name']
    own=user['role']=='elder'
    if row.kind in ('dailyAnswer','checkin','measurement'):
        row.meta['input']='직접 기록' if own else '보호자 대리 기록'
    if row.kind=='dose':
        row.meta['input']='self' if own else 'proxy'
@app.post('/api/care/records')
def add_record(row:CareRecord,request:Request):
    with transaction(True) as c:
        user,sid,cfg=access(c,request)
        check_scope(user,cfg,{'kind':row.kind,'meta':row.meta})
        attribute(row,user)
        try:
            cur=c.execute('''INSERT INTO family_records(space,kind,day,time,title,value,detail,author,meta)
                VALUES(?,?,?,?,?,?,?,?,?)''',(sid,)+valid_fields(row))
        except sqlite3.IntegrityError:
            raise HTTPException(409,'이미 기록한 응답이에요. 다시 불러온 뒤 수정해 주세요.')
        return {'id':cur.lastrowid}
@app.put('/api/care/records/{rid}')
def edit_record(rid:int,row:CareRecord,request:Request):
    with transaction(True) as c:
        user,sid,cfg=access(c,request)
        prev=get_record(c,sid,rid)
        check_scope(user,cfg,prev)
        check_scope(user,cfg,{'kind':row.kind,'meta':row.meta})
        if prev['kind']!=row.kind:
            raise HTTPException(422,'기록의 종류는 변경하지 않아요.')
        old=json.loads(prev['meta'])
        if row.kind=='dailyAnswer' and (prev['day']!=row.day or prev['title']!=row.title or any(
            old.get(k)!=row.meta.get(k) for k in ('basis','ruleId','source','reason','sourceLabel','checkedAt','sourceUrl'))):
            raise HTTPException(422,'처음 표시한 질문과 근거는 변경하지 않아요.')
        attribute(row,user)
        c.execute('INSERT INTO family_revisions(space,record_id,previous) VALUES(?,?,?)',(sid,rid,json.dumps(prev)))
        c.execute('UPDATE family_records SET kind=?,day=?,time=?,title=?,value=?,detail=?,author=?,meta=? WHERE space=? AND id=?',
                  valid_fields(row,old)+(sid,rid))
        return {'id':rid}
@app.delete('/api/care/records/{rid}')
def remove_record(rid:int,request:Request):
    with transaction(True) as c:
        user,sid,cfg=access(c,request)
        check_scope(user,cfg,get_record(c,sid,rid))
        c.execute('DELETE FROM family_records WHERE space=? AND id=?',(sid,rid))
        c.execute('DELETE FROM family_revisions WHERE space=? AND record_id=?',(sid,rid))
    return {'ok':True}
@app.put('/api/care/settings')
def set_settings(cfg:FamilyConfig,request:Request):
    with transaction(True) as c:
        user,sid,_=access(c,request)
        if user['role']=='guardian':
            raise HTTPException(403,'어르신 계정에서만 공유 설정을 변경할 수 있어요.')
        if cfg.weightDays or cfg.weightRise:
            try:
                if not 1<=int(cfg.weightDays)<=30 or not 0<float(cfg.weightRise)<=50:
                    raise ValueError()
            except ValueError:
                raise HTTPException(422,'진료팀이 알려준 기간과 변화량을 확인해 주세요.')
        if not set(cfg.shared).issubset(KINDS) or len(cfg.questions)>20:
            raise HTTPException(422,'공유 항목을 확인해 주세요.')
        c.execute('UPDATE care_spaces SET config=? WHERE id=?',(cfg.json(),sid))
    return {'ok':True}
@app.get('/api/care/records/{rid}/history')
def record_history(rid:int,request:Request,view:Literal['guardian','elder']='guardian'):
    with transaction() as c:
        u,sid,cfg=access(c,request)
        if not may_see(u,cfg,get_record(c,sid,rid),view):
            raise HTTPException(403,'공유하지 않은 항목이에요.')
        out=[]
        for r in c.execute('SELECT previous,changed_at FROM family_revisions WHERE space=? AND record_id=? ORDER BY id DESC',
                           (sid,rid)):
            old=json.loads(r['previous'])
            if may_see(u,cfg,old,view):
                out.append({'entry':public_record(old),'changedAt':r['changed_at']})
        return out

# Serve the built screen from the same address, so one program is enough to run the app.
DIST=Path(__file__).resolve().parent.parent/'dist'
if DIST.is_dir():
    app.mount('/',StaticFiles(directory=DIST,html=True),name='screen')
