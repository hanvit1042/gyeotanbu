"""Resolve the family and sharing scope anew, inside each record transaction."""
import json
from fastapi import HTTPException
try:
    from .accounts_store import session, space_for
    from .daily import visible_record
except ImportError:
    from accounts_store import session, space_for
    from daily import visible_record
def access(c,request):
    u=session(c,request)
    if request.headers.get('x-care-session') != u['tag']:
        raise HTTPException(401,'접속한 계정이 바뀌었어요. 화면을 다시 열어 주세요.')
    s=space_for(c,u)
    return u,s['id'],json.loads(s['config'])
def is_owner(u,view=None):
    return u['role']=='elder' or (u['role']=='demo' and view!='guardian')
def may_see(u,cfg,row,view=None):
    if is_owner(u,view):
        return True
    if row['kind'] in ('rxchange','dose') and 'prescription' not in cfg['shared']:
        return False
    return visible_record(cfg,row)
def check_scope(u,cfg,row):
    if not may_see(u,cfg,row):
        raise HTTPException(403,'공유되지 않은 기록이에요. 어르신이 선택한 범위에서만 이용할 수 있어요.')
def config_view(cfg,u):
    if u['role']!='guardian':
        return cfg
    allowed=cfg['shared'] if cfg['consent'] else []
    out={**cfg,'caregiver':u['name'],'shared':allowed,'contact':''}
    if 'checkin' not in allowed:
        out.update(diagnosis='',questions=[],heartFailureMode='off',conditionCheckedOn='')
    if 'measurement' not in allowed:
        out.update(weightDays='',weightRise='')
    return out
def get_record(c,sid,rid):
    row=c.execute('SELECT * FROM family_records WHERE space=? AND id=?',(sid,rid)).fetchone()
    if not row:
        raise HTTPException(404,'기록이 없어요.')
    return dict(row)
def public_record(row):
    out=dict(row)
    out.pop('space',None)
    out['meta']=json.loads(out['meta'])
    return out
