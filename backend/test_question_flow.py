"""A full fictitious prescription-to-answer flow using an isolated SQLite family."""
import importlib
import os
import tempfile
import unittest
from datetime import date
from unittest.mock import patch
from fastapi import HTTPException
from backend.test_family_permissions import demo_user
from backend.accounts_store import init_accounts
class QuestionFlowTest(unittest.TestCase):
    def test_prescription_answer_snapshot_and_sharing(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, {'CARE_DB_PATH': folder + '/demo.db'}):
            api = importlib.import_module('backend.main')
            init_accounts()
            request = demo_user()
            self.assertEqual(api.health(), {'ok': True})
            day = date.today().isoformat()
            rx = api.CareRecord(kind='prescription', day=day, time='07:00', title='테스트 약봉투',
                                author='시연 보호자', meta={'source': 'sample', 'identified': 'true',
                                'productId': 'demo-diuretic-20mg', 'evidenceMode': 'example', 'changedOn': day})
            rid = api.add_record(rx, request)['id']
            saved = next(r for r in api.care_state(request)['entries'] if r['id'] == rid)
            self.assertEqual(saved['meta']['ruleId'], 'diuretic.dizziness.v1')
            answer = api.CareRecord(kind='dailyAnswer', day=day, time='08:11', title='오늘 앉았다 일어설 때 어지러웠나요?',
                                    value='잘 모르겠어요', author='어머니', meta={'source': 'sample', 'basis': 'drug',
                                    'ruleId': saved['meta']['ruleId'], 'reason': saved['meta']['ruleBasis'],
                                    'sourceLabel': saved['meta']['sourceLabel'], 'checkedAt': saved['meta']['checkedAt'],
                                    'sourceUrl': '', 'input': '직접 기록'})
            aid = api.add_record(answer, request)['id']
            with self.assertRaises(HTTPException) as duplicate:
                api.add_record(answer, request)
            self.assertEqual(duplicate.exception.status_code, 409)
            answer.value = '네'
            api.edit_record(aid, answer, request)
            self.assertEqual(api.record_history(aid, request)[0]['entry']['value'], '잘 모르겠어요')
            rx.meta['active'] = 'false'
            api.edit_record(rid, rx, request)
            stored = next(r for r in api.care_state(request)['entries'] if r['id'] == aid)
            self.assertEqual(stored['title'], answer.title)
            self.assertEqual(stored['meta'], answer.meta)
            settings = api.FamilyConfig(**api.care_state(request)['family'])
            settings.shared.remove('prescription')
            api.set_settings(settings, request)
            self.assertFalse(any(r['id'] == aid for r in api.care_state(request)['entries']))
            self.assertTrue(any(r['id'] == aid for r in api.care_state(request, 'elder')['entries']))
            with self.assertRaises(HTTPException) as private:
                api.record_history(aid, request)
            self.assertEqual(private.exception.status_code, 403)
if __name__ == '__main__':
    unittest.main()
