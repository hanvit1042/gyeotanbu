import os
import tempfile
import unittest
from http.cookies import SimpleCookie
from unittest.mock import patch
from fastapi import Request, Response, HTTPException
from backend import auth
from backend.accounts_store import COOKIE, init_accounts, transaction

def req(cookie='',tag=''):
    return Request({'type':'http','method':'GET','path':'/api','scheme':'http','server':('localhost',80),
                    'client':('test',1),'query_string':b'', 'headers':[(b'cookie',f'{COOKIE}={cookie}'.encode()),
                    (b'x-care-session',tag.encode())]})

def identity(response):
    cookies=SimpleCookie()
    cookies.load(response.headers['set-cookie'])
    token=cookies[COOKIE].value
    return req(token,auth.me(req(token))['tag'])

def demo_user():
    res=Response()
    auth.demo(req(),res)
    return identity(res)

class FamilyPermissionTests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env=patch.dict(os.environ,{'CARE_DB_PATH':folder.name+'/families.db'})
        env.start(); self.addCleanup(env.stop)
        init_accounts()
        from backend import main
        self.api=main
    def account(self,login,role):
        res=Response()
        auth.register(auth.Registration(name=login,login=login,role=role,password='example-only-123'),req(),res)
        return identity(res)
    def pair(self,label):
        elder=self.account('elder_'+label,'elder')
        carer=self.account('guardian_'+label,'guardian')
        code=auth.invite(auth.Invitation(target='guardian_'+label),elder)['code']
        auth.join(auth.Acceptance(code=code),carer)
        return elder,carer
    def denied(self,status,fn,*args):
        with self.assertRaises(HTTPException) as cm:
            fn(*args)
        self.assertEqual(cm.exception.status_code,status)
    def record(self):
        return self.api.CareRecord(kind='note',day='2026-01-15',time='10:30',title='가상 확인 메모')
    def test_separation_scope_history_and_revocation(self):
        a,ca=self.pair('a'); b,cb=self.pair('b')
        record=self.record()
        self.assertEqual(self.api.care_state(a)['entries'],[])
        rid=self.api.add_record(record,a)['id']
        record.value='두 번째 메모'
        self.api.edit_record(rid,record,a)
        self.assertEqual(self.api.care_state(b)['entries'],[])
        self.assertEqual(self.api.care_state(ca,'elder')['entries'],[])
        self.denied(403,self.api.add_record,record,ca)
        cfg=self.api.FamilyConfig(**self.api.care_state(a)['family'])
        cfg.consent=True; cfg.shared=['note']; cfg.diagnosis='가상 비공유 질환'
        self.denied(403,self.api.set_settings,cfg,ca)
        self.api.set_settings(cfg,a)
        self.assertEqual(self.api.care_state(ca)['entries'][0]['id'],rid)
        self.assertEqual(self.api.care_state(ca)['family']['diagnosis'],'')
        self.assertEqual(len(self.api.record_history(rid,ca)),1)
        for other in (b,cb):
            self.assertFalse(self.api.care_state(other)['entries'])
            self.denied(404,self.api.edit_record,rid,record,other)
            self.denied(404,self.api.remove_record,rid,other)
            self.denied(404,self.api.record_history,rid,other)
        cfg.consent=False
        self.api.set_settings(cfg,a)
        self.denied(403,self.api.record_history,rid,ca,'elder')
        self.denied(403,self.api.edit_record,rid,record,ca)
        self.denied(403,self.api.remove_record,rid,ca)
        member=auth.me(a)['members'][0]['id']
        self.denied(404,auth.unlink,member,b)
        auth.unlink(member,a)
        self.assertFalse(auth.me(ca)['connected'])
        self.denied(403,self.api.care_state,ca)
        self.denied(403,self.api.record_history,rid,ca)
        self.assertEqual(self.api.care_state(b)['family']['consent'],False)
    def test_target_expiry_withdrawal_and_single_use(self):
        elder=self.account('elder_a','elder'); guardian=self.account('guardian_a','guardian')
        other=self.account('guardian_b','guardian')
        def invite():
            return auth.Acceptance(code=auth.invite(auth.Invitation(target='guardian_a'),elder)['code'])
        code=invite(); self.denied(422,auth.join,code,other)
        with transaction(True) as c:
            c.execute('UPDATE care_invites SET expires=0')
        self.denied(422,auth.join,code,guardian)
        code=invite(); iid=auth.me(elder)['invites'][0]['id']; auth.cancel(iid,elder)
        self.denied(422,auth.join,code,guardian)
        code=invite(); auth.join(code,guardian); self.denied(422,auth.join,code,guardian)
    def test_demo_and_session_separation(self):
        self.denied(401,self.api.care_state,req())
        demo=demo_user(); a=self.account('elder_example','elder')
        self.assertGreater(len(self.api.care_state(demo)['entries']),0)
        self.assertEqual(self.api.care_state(a)['entries'],[])
        record=self.record(); rid=self.api.add_record(record,demo)['id']
        self.denied(404,self.api.record_history,rid,a)
        self.denied(401,self.api.care_state,req(a.cookies[COOKIE],auth.me(demo)['tag']))
        auth.logout(a,Response()); self.denied(401,self.api.care_state,a)
