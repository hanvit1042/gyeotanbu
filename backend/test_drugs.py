import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch
from fastapi import HTTPException
try:
    from .drugs import canonical_prescription, search
    from .drug_rules import PROVIDER, QUESTION, RULE_ID, label_digest
except ImportError:
    from drugs import canonical_prescription, search
    from drug_rules import PROVIDER, QUESTION, RULE_ID, label_digest


class ProductTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'test.json'
        self.env = patch.dict(os.environ, {'MFDS_CATALOG_PATH': str(self.path)})
        self.env.start()
        self.addCleanup(self.env.stop)
        # Fictional test-only fixture, never served by the application.
        self.day = date.today().isoformat()
        self.product = dict(productId='00000', productName='가상 검증 정제', company='가상 업체',
                            strength='20 mg', dosageForm='정제', licensePurpose='테스트 문구',
                            cautions=['검증용 문구: 어지러움'], sourceUrl='https://nedrug.mfds.go.kr/')

    def store(self):
        self.path.write_text(json.dumps({'provider': PROVIDER, 'asOf': self.day,
                                         'products': [self.product]}), encoding='utf-8')

    def review(self):
        self.product['review'] = dict(ruleId=RULE_ID, question=QUESTION, drugGroup='이뇨제',
                                      reviewedBy='가상 검증자', reviewedOn=self.day,
                                      labelExcerpt='검증용 문구: 어지러움', labelSha256=label_digest(self.product))

    def test_outage_never_exposes_demo_as_official(self):
        result = search('예시', 'official')
        self.assertEqual(result['status'], 'unavailable')
        self.assertFalse(result['items'])
        examples = search('예시', 'example')['items']
        self.assertEqual(len(examples), 2)
        self.assertNotEqual(examples[0]['strength'], examples[1]['strength'])
        self.assertTrue(all(p['evidenceMode'] == 'example' for p in examples))

    def test_unreviewed_product_is_searchable_without_a_question(self):
        self.store()
        self.assertEqual(search('가상 검증', 'official')['items'][0]['ruleId'], '')
        self.assertEqual(search('가상검사', 'official')['items'], [])

    def test_invalidated_review_is_not_attached(self):
        self.review()
        self.store()
        self.assertEqual(search('00000', 'official')['items'][0]['ruleId'], RULE_ID)
        self.product['strength'] = '40 mg'
        self.store()
        self.assertEqual(search('00000', 'official')['items'][0]['ruleId'], '')

    def test_server_sets_evidence_not_client(self):
        self.store()
        selection = dict(identified='true', evidenceMode='official', source='actual', productId='00000',
                         ruleId=RULE_ID, ruleBasis='검토하지 않은 임의 문구')
        result = canonical_prescription(selection)
        self.assertEqual(result['ruleId'], '')
        self.assertEqual(result['ruleBasis'], '')
        self.assertEqual(result['drug'], self.product['productName'])
        self.path.unlink()
        self.assertEqual(canonical_prescription(result, result)['checkedAt'], result['checkedAt'])
        with self.assertRaises(HTTPException):
            canonical_prescription(selection)

    def test_example_is_never_real_and_unconfirm_removes_rule(self):
        product = search('예시', 'example')['items'][0]
        with self.assertRaises(HTTPException):
            canonical_prescription({**product, 'source': 'actual'})
        saved = canonical_prescription({**product, 'source': 'sample', 'changedOn': self.day})
        self.assertEqual(saved['source'], 'sample')
        self.assertEqual(saved['ruleId'], RULE_ID)
        reset = canonical_prescription({**saved, 'identified': 'false'})
        for key in ('ruleId', 'evidenceMode', 'productId', 'ruleBasis', 'changedOn'):
            self.assertNotIn(key, reset)


if __name__ == '__main__':
    unittest.main()
