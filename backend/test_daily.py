import json
import sqlite3
import unittest
from types import SimpleNamespace
from fastapi import HTTPException
try:
    from .daily import insert_record, migrate_questions, visible_record, validate_answer
except ImportError:
    from daily import insert_record, migrate_questions, visible_record, validate_answer


class DailyStorageTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('CREATE TABLE care_config(key TEXT PRIMARY KEY,value TEXT)')
        self.db.execute('CREATE TABLE care_records(kind,day,time,title,value,detail,author,meta)')
        cfg = {'consent': True, 'shared': ['checkin'], 'diagnosis': '심부전 확인 중'}
        self.db.execute('INSERT INTO care_config VALUES(?,?)', ('family', json.dumps(cfg)))
        migrate_questions(self.db)
        self.meta = {'source': 'sample', 'basis': 'drug', 'ruleId': 'diuretic.dizziness.v1',
                     'reason': '시연 근거', 'sourceLabel': '시연 자료'}
        self.record = ('dailyAnswer', '2026-01-15', '08:11', '가상 질문', '미응답', '', '가족', json.dumps(self.meta))

    def test_unique_day_and_cohort(self):
        insert_record(self.db, self.record)
        with self.assertRaises(HTTPException) as conflict:
            insert_record(self.db, self.record)
        self.assertEqual(conflict.exception.status_code, 409)
        actual = self.record[:-1] + (json.dumps({**self.meta, 'source': 'actual'}),)
        insert_record(self.db, actual)
        self.assertEqual(self.db.execute('SELECT count(*) FROM care_records').fetchone()[0], 2)

    def test_no_diagnosis_or_permission_inference(self):
        migrate_questions(self.db)
        cfg = json.loads(self.db.execute('SELECT value FROM care_config').fetchone()[0])
        self.assertEqual(cfg['heartFailureMode'], 'off')
        self.assertEqual(cfg['shared'].count('dailyAnswer'), 1)
        row = {'kind': 'dailyAnswer', 'meta': self.meta}
        self.assertFalse(visible_record(cfg, row))
        cfg['shared'].append('prescription')
        self.assertTrue(visible_record(cfg, row))
        cfg['consent'] = False
        self.assertFalse(visible_record(cfg, row))

    def test_explicit_skip_and_unknown_are_separate(self):
        for v in ['네', '아니요', '잘 모르겠어요', '미응답']:
            validate_answer(SimpleNamespace(value=v, meta=self.meta))
        with self.assertRaises(HTTPException):
            validate_answer(SimpleNamespace(value='', meta=self.meta))


if __name__ == '__main__':
    unittest.main()
