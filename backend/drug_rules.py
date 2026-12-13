"""Local, operator-provisioned MFDS product/label snapshots. No medical inference."""
import hashlib
import json
from datetime import date
from urllib.parse import urlsplit
from pathlib import Path

RULE_ID = 'diuretic.dizziness.v1'
QUESTION = '오늘 앉았다 일어설 때 어지러웠나요?'
PROVIDER = '식약처 의약품 제품 허가정보'
IDENTITY = ('productId', 'productName', 'strength', 'company', 'dosageForm')
EVIDENCE_KEYS = (*IDENTITY, 'licensePurpose', 'cautions', 'identified', 'evidenceMode',
                 'sourceLabel', 'sourceUrl', 'checkedAt', 'reviewedOn', 'ruleId', 'ruleBasis')


def valid_day(value):
    try:
        return isinstance(value, str) and len(value) == 10 and date.fromisoformat(value) <= date.today()
    except ValueError:
        return False


def label_digest(row):
    """Bind a review to this exact identity, effectiveness text and precautions."""
    fields = [row.get(key) for key in (*IDENTITY, 'licensePurpose', 'cautions')]
    blob = json.dumps(fields, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(blob).hexdigest()


def official_url(value):
    parsed = urlsplit(value)
    host = parsed.hostname or ''
    return parsed.scheme == 'https' and not parsed.username and not parsed.password and any(
        host == domain or host.endswith('.' + domain) for domain in ('mfds.go.kr', 'data.go.kr'))


def catalog_from_file(path):
    doc = json.loads(Path(path).read_text(encoding='utf-8-sig'))
    if not isinstance(doc, dict) or doc.get('provider') != PROVIDER or not valid_day(doc.get('asOf')):
        raise ValueError('공식 자료의 출처나 기준일을 확인해 주세요.')
    if not isinstance(doc.get('products'), list):
        raise ValueError('품목 목록이 없어요.')
    out = {}
    for raw in doc['products']:
        if not isinstance(raw, dict) or not all(
                isinstance(raw.get(k), str) and raw[k].strip() for k in (*IDENTITY, 'licensePurpose', 'sourceUrl')):
            raise ValueError('제품명과 함량·제형·제조사 또는 허가자료가 없어요.')
        if raw['productId'] in out or not raw['productId'].isdigit() or not official_url(raw['sourceUrl']):
            raise ValueError('품목 식별자 또는 공식 출처 주소를 확인해 주세요.')
        if not isinstance(raw.get('cautions'), list) or not all(isinstance(v, str) for v in raw['cautions']):
            raise ValueError('주의사항 원문 형식을 확인해 주세요.')
        product = {k: raw[k] for k in (*IDENTITY, 'licensePurpose', 'cautions', 'sourceUrl')}
        product.update(identified='true', evidenceMode='official', sourceLabel=PROVIDER,
                       checkedAt=doc['asOf'], ruleId='', ruleBasis='', reviewedOn='')
        review = raw.get('review')
        # Having a searchable product never implies that a reviewed rule exists.
        if isinstance(review, dict):
            quote = review.get('labelExcerpt', '')
            allowed = (review.get('ruleId') == RULE_ID and review.get('question') == QUESTION
                       and review.get('drugGroup') == '이뇨제' and bool(review.get('reviewedBy', '').strip())
                       and valid_day(review.get('reviewedOn')) and review['reviewedOn'] >= doc['asOf']
                       and review.get('labelSha256') == label_digest(raw) and isinstance(quote, str)
                       and 0 < len(quote) <= 600 and quote in '\n'.join(raw['cautions'])
                       and any(s in quote for s in ('어지러', '어지럼', '현기증')))
            if allowed:
                product.update(ruleId=RULE_ID, reviewedOn=review['reviewedOn'],
                               ruleBasis=f"허가사항 발췌: “{quote}” · 규칙 검토일 {review['reviewedOn']}")
        out[product['productId']] = product
    return out


def example_catalog():
    items = {}
    for strength in ('20mg', '40mg'):
        key = 'demo-diuretic-' + strength
        items[key] = {
            'productId': key, 'productName': '예시 이뇨제정 ' + strength, 'strength': strength,
            'company': '체험용 가상 제약사', 'dosageForm': '정제', 'identified': 'true', 'evidenceMode': 'example',
            'licensePurpose': '예시 용도: 부종 완화. 실제 품목의 허가사항이 아니에요.',
            'cautions': ['시연 예시: 일어설 때 어지러웠는지를 관찰해요. 실제 허가사항이 아니에요.'],
            'sourceUrl': '', 'sourceLabel': '곁안부 시연용 자료 · 실제 허가정보 아님',
            'checkedAt': date.today().isoformat(), 'reviewedOn': '', 'ruleId': RULE_ID,
            'ruleBasis': '시연용 이뇨제와 어지러움 관찰 질문을 연결한 예시예요. 실제 품목 검토 기록이 아니에요.',
        }
    return items
