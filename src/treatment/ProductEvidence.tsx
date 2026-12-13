import Icon from '../components/Icon'
import { longDay, sampleEntry } from '../records/common'
import type { Entry } from '../lib/care'
import { evidenceLink, storedProduct, type Product } from './productModel'
export function ProductIdentity({ product }: { product: Product }) {
  return <dl className="tr-product-identity">
    <div><dt>제품명</dt><dd>{product.productName}</dd></div>
    <div><dt>함량</dt><dd>{product.strength || '자료 없음'}</dd></div>
    <div><dt>제형</dt><dd>{product.dosageForm || '자료 없음'}</dd></div>
    <div><dt>제조사</dt><dd>{product.company || '자료 없음'}</dd></div>
  </dl>
}
export function ProductEvidence({ product, changedOn }: { product: Product; changedOn?: string }) {
  const example = product.evidenceMode === 'example'
  const source = example ? '' : evidenceLink(product.sourceUrl)
  return <div className="tr-product-evidence">
    <dl>
      <div><dt>{example ? '사용 목적 예시' : '허가된 사용 목적'}</dt><dd>{product.licensePurpose || '자료 없음'}</dd></div>
      <div><dt>{example ? '주의사항 예시' : '주의사항'}</dt><dd>{product.cautions.length ? <ul>{product.cautions.map((item, i) => <li key={i}>{item}</li>)}</ul> : '이 화면에 표시할 자료가 없어요. 주의사항이 없다는 뜻은 아니에요.'}</dd></div>
      <div><dt>{example ? '시연 질문 근거' : '생활 질문 근거'}</dt><dd>{product.ruleId && product.ruleBasis ? <>{product.ruleQuestion && <strong>{product.ruleQuestion}<br/></strong>}{product.ruleBasis}<span className="tr-product-rule">규칙 ID: {product.ruleId}{!example && product.reviewedOn ? ` · 검토일 ${longDay(product.reviewedOn)}` : ''}</span></> : '연결된 규칙이 없어 이 품목으로 질문을 만들지 않아요.'}</dd></div>
      <div><dt>출처</dt><dd>{source ? <a href={source} target="_blank" rel="noopener noreferrer">{product.sourceLabel || '허가자료'} <Icon name="external" size={13}/> (새 창)</a> : product.sourceLabel || '자료 없음'}</dd></div>
      <div><dt>{example ? '예시 조회일' : '자료 조회 기준일'}</dt><dd>{longDay(product.checkedAt)}</dd></div>
      {changedOn !== undefined && <div><dt>확인한 시작·변경일</dt><dd>{longDay(changedOn)}</dd></div>}
    </dl>
    <p className="tr-product-note">{example ? '가상 품목의 시연 자료이며 실제 약이나 공식 허가사항이 아니에요.' : '허가된 사용 목적은 가족의 진단을 뜻하지 않아요. 이 자료로 증상의 원인을 판단하거나 복약 변경을 권하지 않아요.'}</p>
  </div>
}
export function PrescriptionEvidence({ rx }: { rx: Entry }) {
  const product = storedProduct(rx.meta, sampleEntry(rx) ? 'example' : 'official')
  if (!product) return <div className="tr-rx-evidence">
    <span className="tr-product-state is-unmatched"><Icon name="info" size={14}/>약 확인 필요</span>
    <p>복약은 기록할 수 있지만 아직 약을 근거로 질문하지 않아요.</p>
  </div>
  const example = product.evidenceMode === 'example'
  const hasRule = Boolean(product.ruleId && product.ruleBasis)
  return <div className="tr-rx-evidence">
    <span className="tr-product-state"><Icon name="check" size={14}/>{example ? '예시 품목 대조 완료' : '공식 품목 대조 완료'}</span>
    <p><strong>{product.productName}</strong> · {hasRule ? '생활 질문 근거 있음' : '연결된 질문 규칙 없음'}</p>
    <details className="tr-product-details">
      <summary>대조 근거와 품목 정보</summary>
      <ProductIdentity product={product}/>
      <ProductEvidence product={product} changedOn={rx.meta.changedOn ?? ''}/>
    </details>
  </div>
}
