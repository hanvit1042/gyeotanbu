import os
from typing import Literal
from fastapi import APIRouter, HTTPException, Query
try:
    from .drug_rules import catalog_from_file, example_catalog, EVIDENCE_KEYS, valid_day
except ImportError:
    from drug_rules import catalog_from_file, example_catalog, EVIDENCE_KEYS, valid_day

router = APIRouter(prefix='/api/drugs')


def load(mode):
    if mode == 'example':
        return example_catalog(), '실제 처방과 구분되는 시연용 품목이에요.'
    path = os.getenv('MFDS_CATALOG_PATH', '').strip()
    if not path:
        return None, '식약처 품목 자료가 아직 연결되지 않았어요. 약 확인 필요로 저장하거나 예시 품목을 체험할 수 있어요.'
    try:
        return catalog_from_file(path), '식약처 허가정보의 연결된 자료에서 검색해요. 실시간 전체 품목 조회는 아니에요.'
    except (OSError, ValueError, UnicodeError, AttributeError, TypeError):
        return None, '공식 품목 자료를 확인할 수 없어요. 약 기반 질문 연결을 보류해요.'


@router.get('/search')
def search(q: str = Query('', max_length=180), mode: Literal['official', 'example'] = 'official'):
    catalog, message = load(mode)
    if catalog is None:
        return {'status': 'unavailable', 'message': message, 'items': []}
    term = ''.join(q.casefold().split())
    def norm(row):
        return ''.join(row['productName'].casefold().split())
    items = [p for p in catalog.values() if term and (term in norm(p) or term == p['productId'].casefold())]
    items.sort(key=lambda p: (norm(p) != term, norm(p), p['productId']))
    return {'status': 'ready', 'message': message, 'items': items[:30]}


def canonical_prescription(meta, previous=None):
    """Store server-owned label evidence. A changed product cannot inherit the old rule."""
    out = {k: v for k, v in meta.items() if k not in EVIDENCE_KEYS and k != 'changedOn'}
    if meta.get('identified') != 'true':
        return {**out, 'identified': 'false'}
    mode = meta.get('evidenceMode')
    if mode not in ('official', 'example') or not meta.get('productId'):
        raise HTTPException(422, '품목을 다시 대조해 주세요.')
    if mode == 'example' and (out.get('source') != 'sample' or (previous and previous.get('source') != 'sample')):
        raise HTTPException(422, '예시 품목은 실제 처방에 연결할 수 없어요.')
    catalog, _ = load(mode)
    product = catalog.get(meta['productId']) if catalog is not None else None
    unchanged = (previous and previous.get('identified') == 'true' and previous.get('evidenceMode') == mode
                 and previous.get('productId') == meta['productId'] and previous.get('drug') == meta.get('drug'))
    if product is None and catalog is None and unchanged:
        # Previously verified on this server; a temporary outage does not erase the snapshot.
        out.update({k: previous[k] for k in EVIDENCE_KEYS if k in previous})
    elif product is None:
        raise HTTPException(422, '해당 품목을 확인할 수 없어요. 확인 필요로 남겨 주세요.')
    else:
        for key in EVIDENCE_KEYS:
            value = product.get(key, '')
            out[key] = '\n'.join(value) if isinstance(value, list) else value
        # Preserve display clarity and avoid storing an entire multi-page label in a bag.
        for k in ('licensePurpose', 'cautions'):
            if len(out[k]) > 1600:
                out[k] = out[k][:1590] + '… (원문 참고)'
    out['drug'] = out['productName']
    changed = meta.get('changedOn', '')
    if changed and not valid_day(changed):
        raise HTTPException(422, '실제로 확인한 시작·변경일을 입력해 주세요.')
    out['changedOn'] = changed
    return out
