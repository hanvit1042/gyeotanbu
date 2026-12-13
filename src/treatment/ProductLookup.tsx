import { useEffect, useId, useRef, useState } from 'react'
import Icon from '../components/Icon'
import { canMatch, searchProducts, type EvidenceMode, type Product } from './productModel'
import { ProductEvidence, ProductIdentity } from './ProductEvidence'
type LookupState = { state: 'idle' | 'loading' | 'unavailable' | 'error' | 'ready'; message?: string; items?: Product[] }
export function ProductLookup({ mode, matched, onMatch, initialQuery = '' }: {
  mode: EvidenceMode; matched?: Product; onMatch: (product?: Product) => void; initialQuery?: string
}) {
  const example = mode === 'example'
  const [query, setQuery] = useState(example ? '예시' : initialQuery)
  const [lookup, setLookup] = useState<LookupState>({ state: 'idle' })
  const [candidate, setCandidate] = useState<Product>()
  const [inputError, setInputError] = useState(false)
  const request = useRef<AbortController>()
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const selection = useRef<HTMLHeadingElement>(null)
  const id = useId()
  useEffect(() => {
    clearLookup()
    setQuery(example ? '예시' : initialQuery)
    setInputError(false)
    return () => {
      const previous = request.current
      request.current = undefined
      previous?.abort()
    }
  }, [example, initialQuery])
  function clearLookup() {
    const previous = request.current
    request.current = undefined
    previous?.abort()
    setCandidate(undefined)
    setLookup({ state: 'idle' })
  }
  async function find() {
    const name = example ? '예시' : query.trim()
    clearLookup()
    if (!name) { setInputError(true); input.current?.focus(); return }
    setInputError(false)
    const controller = new AbortController()
    request.current = controller
    setLookup({ state: 'loading' })
    const timeout = window.setTimeout(() => controller.abort(), 10000)
    try {
      const result = await searchProducts(name, mode, controller.signal)
      if (request.current === controller) setLookup({ state: result.status, message: result.message, items: result.items })
    } catch {
      if (request.current === controller) setLookup({ state: 'error' })
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) request.current = undefined
    }
  }
  function choose(product: Product) {
    setCandidate(product)
    requestAnimationFrame(() => selection.current?.focus())
  }
  function finish(product?: Product) {
    clearLookup()
    onMatch(product)
    requestAnimationFrame(() => heading.current?.focus())
  }
  const status = lookup.state === 'loading' ? '품목을 조회하고 있어요…'
    : lookup.state === 'error' ? '품목 조회에 연결하지 못했어요. 다시 시도하거나 대조 없이 저장할 수 있어요.'
    : lookup.state === 'unavailable' ? (lookup.message || (example ? '시연 품목 조회를 이용할 수 없어요.' : '지금 사용할 수 있는 공식 품목 자료가 없어요. 약 기반 질문은 보류해요.'))
    : lookup.state === 'ready' ? (lookup.items?.length ? `검색 결과 ${lookup.items.length}건 · 자동으로 고르지 않아요.` : '검색 결과가 없어요. 제품명을 다시 확인하거나 대조 없이 저장할 수 있어요.') : ''
  return <section className="tr-product-lookup" aria-labelledby={`${id}-title`}>
    <div className="tr-product-heading">
      <span className="tr-icon"><Icon name="pill" size={18}/></span>
      <div><h3 id={`${id}-title`} ref={heading} tabIndex={-1}>{example ? '가상 품목 대조 체험' : '공식 품목 검색·대조'}</h3>
        <p>{example ? '실제 약이나 허가자료가 아닌 가상 품목이에요.' : '제품명·함량·제형·제조사를 처방 문서와 비교해 주세요.'}</p></div>
    </div>
    {matched ? <div className="tr-product-selection">
      <span className="tr-product-state" role="status"><Icon name="check" size={14}/>{example ? '예시 품목 대조 완료' : '공식 품목 대조 완료'}</span>
      <ProductIdentity product={matched}/>
      <details className="tr-product-details"><summary>사용 목적·주의사항·질문 근거</summary><ProductEvidence product={matched}/></details>
      <button type="button" className="tr-quiet" onClick={() => finish()}>대조 해제</button>
    </div> : <>
      <div className="tr-product-search">
        {!example && <label>검색할 제품명
          <input ref={input} type="search" placeholder="제품명만 입력" maxLength={140} value={query} aria-invalid={inputError || undefined}
            aria-describedby={inputError ? `${id}-query-error` : `${id}-hint`}
            onChange={e => { clearLookup(); setQuery(e.target.value); setInputError(false) }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); if (lookup.state !== 'loading') void find() } }}/>
        </label>}
        <button type="button" className="tr-quiet" disabled={lookup.state === 'loading'} onClick={() => void find()}>{example ? '예시 품목 검색' : '품목 검색'}</button>
      </div>
      {inputError && <p className="tr-field-error" id={`${id}-query-error`} role="alert">제품명을 입력해 주세요.</p>}
      {!example && <p className="tr-product-note" id={`${id}-hint`}>검색창에는 제품명만 적어 주세요. 이름이나 생년월일 등 개인정보는 넣지 마세요.</p>}
      <div className="tr-product-status" role="status">{status}{!example && lookup.state === 'ready' && lookup.message && <small>{lookup.message}</small>}</div>
      {lookup.items && lookup.items.length > 0 && <ul className="tr-product-results" aria-label="검색된 품목">
        {lookup.items.map(product => <li key={product.productId}>
          <ProductIdentity product={product}/>
          {canMatch(product) ? <button type="button" className="tr-quiet" aria-label={`${product.productName} ${product.strength} 대조하기`}
            aria-pressed={candidate?.productId === product.productId} onClick={() => choose(product)}>이 품목 대조하기</button> : <p>대조에 필요한 자료가 부족해 선택할 수 없어요.</p>}
        </li>)}
      </ul>}
      {candidate && <div className="tr-product-selection">
        <h4 ref={selection} tabIndex={-1}>선택한 품목을 확인해 주세요</h4>
        <ProductIdentity product={candidate}/>
        <details className="tr-product-details"><summary>사용 목적·주의사항·질문 근거</summary><ProductEvidence product={candidate}/></details>
        <label className="tr-confirm"><input type="checkbox" checked={false} onChange={e => { if (e.target.checked) finish(candidate) }}/>
          <span>{example ? '가상 품목의 제품명·함량·제형·제조사를 확인했어요.' : '제품명·함량·제형·제조사가 처방 문서와 모두 일치해요.'}</span></label>
      </div>}
      <p className="tr-product-note"><strong>대조하지 않으면 ‘약 확인 필요’</strong>로 저장돼요. 복약 응답은 계속 남길 수 있어요.</p>
    </>}
  </section>
}
