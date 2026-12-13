import os
import tempfile
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient


class SignupCodeTests(unittest.TestCase):
    def test_code_required_when_configured(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(os.environ, {'CARE_DB_PATH': folder.name + '/s.db', 'CARE_SIGNUP_CODE': 'ABCD1234'})
        env.start(); self.addCleanup(env.stop)
        from backend import main
        main.init_accounts(); main.init_reminders()
        c = TestClient(main.app, headers={'X-Care-Client': 'family-workspace'})
        self.assertTrue(c.get('/api/auth/me').json()['needsSignupCode'])
        body = dict(name='가상', login='elder_code', role='elder', password='example-only-123')
        self.assertEqual(c.post('/api/auth/register', json=body).status_code, 403)
        self.assertEqual(c.post('/api/auth/register', json=dict(body, code='wrong')).status_code, 403)
        self.assertEqual(c.post('/api/auth/register', json=dict(body, code='abcd1234')).status_code, 200)
