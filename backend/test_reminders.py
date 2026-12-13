import json
import os
import tempfile
import unittest
from datetime import datetime, timezone
from unittest.mock import patch
from fastapi.testclient import TestClient


class ReminderApiTests(unittest.TestCase):
    """Real HTTP flow on an isolated store; all data is synthetic."""
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(os.environ, {'CARE_DB_PATH': folder.name + '/r.db'})
        env.start(); self.addCleanup(env.stop)
        from backend import main
        main.init_accounts(); main.init_reminders()
        self.main = main
        self.clock = patch('backend.reminder_store.utc_now', return_value=datetime(2026, 12, 11, 0, 0, tzinfo=timezone.utc))
        self.now = self.clock.start(); self.addCleanup(self.clock.stop)

    def client(self, login, role):
        c = TestClient(self.main.app, headers={'X-Care-Client': 'family-workspace'})
        r = c.post('/api/auth/register', json=dict(name=login, login=login, role=role, password='example-only-123'))
        self.assertEqual(r.status_code, 200, r.text)
        c.headers['X-Care-Session'] = c.get('/api/auth/me').json()['tag']
        return c

    def rx(self, c):
        r = c.post('/api/care/records', json=dict(kind='prescription', day='2026-12-01', time='08:00',
                   title='가상 아침 약봉투', value='아침', meta={'source': 'actual'}))
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()['id']

    def test_once_a_day_then_answer(self):
        c = self.client('elder_r', 'elder')
        rid = self.rx(c)
        c.get('/api/reminders')
        r = c.put('/api/reminders', json=dict(rxId=rid, time='09:30', zone='Asia/Seoul'))
        self.assertEqual(r.status_code, 200, r.text)
        # 09:00 KST: not due yet
        self.assertIsNone(c.post('/api/reminders/check').json()['notice'])
        self.now.return_value = datetime(2026, 12, 11, 1, 0, tzinfo=timezone.utc)
        first = c.post('/api/reminders/check').json()
        self.assertEqual((first['fresh'], first['notice']['day']), (True, '2026-12-11'))
        self.assertFalse(c.post('/api/reminders/check').json()['fresh'])
        body = dict(first['notice'], value='기억 안 나요')
        self.assertFalse(c.post('/api/reminders/answer', json=body).json()['already'])
        again = c.post('/api/reminders/answer', json=dict(body, value='먹었어요')).json()
        self.assertEqual((again['already'], again['answer']['value']), (True, '기억 안 나요'))
        self.assertIsNone(c.post('/api/reminders/check').json()['notice'])

    def test_dismiss_and_other_phone(self):
        c = self.client('elder_s', 'elder')
        rid = self.rx(c)
        c.get('/api/reminders')
        c.put('/api/reminders', json=dict(rxId=rid, time='08:00', zone='Asia/Seoul'))
        notice = c.post('/api/reminders/check').json()['notice']
        self.assertEqual(c.post('/api/reminders/dismiss', json=notice).status_code, 200)
        self.assertIsNone(c.post('/api/reminders/check').json()['notice'])
        c.cookies.delete('gyeot_reminder_device')
        self.assertIsNone(c.get('/api/reminders').json()['setting'])

    def test_guardian_and_other_family_blocked(self):
        elder = self.client('elder_t', 'elder')
        rid = self.rx(elder)
        other = self.client('elder_u', 'elder')
        other.get('/api/reminders')
        self.assertEqual(other.put('/api/reminders', json=dict(rxId=rid, time='08:00', zone='Asia/Seoul')).status_code, 404)
        guardian = self.client('guard_t', 'guardian')
        self.assertIn(guardian.get('/api/reminders').status_code, (403,))
