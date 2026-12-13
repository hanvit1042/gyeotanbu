import { useId, useRef, useState, type FormEvent } from 'react'
import { Modal } from '../components/Modal'
import { dateLabel, draft, today, type Draft, type Entry } from '../lib/care'
import { sampleEntry, validDay, type Source } from '../records/common'
import { getBag, periods, type Bag, type RxEvent } from './medicationModel'
import { ProductLookup } from './ProductLookup'
import { PrescriptionText } from './PrescriptionText'
import { evidenceChanged, productMeta, storedProduct, withoutEvidence, type EvidenceMode, type Product } from './productModel'
import { DialogButtons, sampleMeta, type TreatmentProps } from './shared'
type Action = { type: 'add' } | { type: 'edit' | 'end'; rx: Entry }
type Fields = Bag & { start: string; changedOn: string; note: string; confirmed: boolean }
type Issue = { name: keyof Fields; text: string }
const blankBag: Bag = { title: '', period: '', detail: '', drug: '', dose: '' }
const exampleBag: Bag = { ...blankBag, title: '예시 아침 약봉투', period: '아침', detail: '가상 진료팀 (시연용)' }
const blankFields = (bag: Bag, day = today(), changedOn = ''): Fields => ({ ...bag, start: day, changedOn, note: '', confirmed: false })
export { type Action as PrescriptionAction }
export function changeDraft(rx: Entry, event: RxEvent): Draft {
  return draft('rxchange', { day: event.day, time: event.time, title: event.after?.title ?? event.before.title,
    value: `처방 ${event.action}`, detail: [event.note, event.after ? `변경 전: ${bagText(event.before)} → 변경 후: ${bagText(event.after)}` : `종료한 약봉투: ${bagText(event.before)}`].filter(Boolean).join(' · '),
    author: event.author, meta: { ...sampleMeta(sampleEntry(rx)), rx: String(rx.id), eventId: event.id, event: JSON.stringify(event), action: event.action } })
}
export const bagText = (bag: Bag) => [bag.title, bag.detail, bag.period, bag.drug, bag.dose].filter(Boolean).join(' · ')
export function PrescriptionDialog({ action, author, save, close, done }: { action: Action; author: string; save: TreatmentProps['save']; close: () => void; done: (message: string, target: 'schedule' | 'history', addedSource?: Source) => void }) {
  const rx = action.type === 'add' ? undefined : action.rx
  const ending = action.type === 'end'
  const [mode, setMode] = useState<EvidenceMode>(() => rx && sampleEntry(rx) ? 'example' : 'official')
  const [products, setProducts] = useState<Partial<Record<EvidenceMode, Product>>>(() => ({
    [mode]: rx ? storedProduct(rx.meta, mode) : undefined,
  }))
  const [forms, setForms] = useState<Record<EvidenceMode, Fields>>(() => ({
    official: blankFields(rx && mode === 'official' ? getBag(rx) : blankBag, rx?.day, products.official ? rx?.meta.changedOn : ''),
    example: blankFields(rx && mode === 'example' ? getBag(rx) : exampleBag, rx?.day, products.example ? rx?.meta.changedOn : ''),
  }))
  const fields = forms[mode]
  const [imported,setImported] = useState(false)
  const product = products[mode]
  const example = mode === 'example'
  const [error, setError] = useState('')
  const [issue, setIssue] = useState<Issue>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const errId = useId()
  const update = <K extends keyof Fields,>(name: K, value: Fields[K]) => {
    const revoke = name === 'drug' && value !== fields.drug
    setForms(prev => ({ ...prev, [mode]: { ...prev[mode], [name]: value, ...(revoke ? { changedOn: '', confirmed: false } : {}) } }))
    if (revoke) setProducts(prev => ({ ...prev, [mode]: undefined }))
    setIssue(prev => prev?.name === name || (revoke && prev?.name === 'changedOn') ? undefined : prev)
    setError('')
  }
  function match(next?: Product) {
    if (next && next.evidenceMode !== mode) return
    setProducts(prev => ({ ...prev, [mode]: next }))
    setForms(prev => ({ ...prev, [mode]: { ...prev[mode], ...(next ? { drug: next.productName } : {}), changedOn: '', confirmed: false } }))
    setIssue(undefined); setError('')
  }
  const aria = (name: keyof Fields) => ({ name, 'aria-invalid': issue?.name === name || undefined, 'aria-describedby': issue?.name === name ? errId : undefined })
  const field = (name: Exclude<keyof Fields, 'confirmed'>) => ({ ...aria(name), value: fields[name], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => update(name, event.target.value) })
  const message = (name: keyof Fields) => issue?.name === name && <small className="tr-field-error" id={errId} role="alert">{issue.text}</small>
  const cancel = () => { if (!lock.current) close() }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const bag: Bag = { title: fields.title.trim(), detail: fields.detail.trim(), period: fields.period, drug: fields.drug.trim(), dose: fields.dose.trim() }
    const problems: [keyof Fields, string][] = []
    if (!ending) {
      if (!bag.title) problems.push(['title', '약봉투에 적힌 이름이나 구분할 수 있는 이름을 입력해 주세요.'])
      if (!bag.detail) problems.push(['detail', '처방을 확인한 병원이나 진료과를 적어 주세요.'])
      if (!periods.some(period => period.name === bag.period)) problems.push(['period', '처방서에서 확인한 복용 시간을 선택해 주세요.'])
      if (!rx && (!validDay(fields.start) || fields.start > today())) problems.push(['start', '복약표에 표시할 시작일을 오늘 또는 그 이전으로 선택해 주세요.'])
      if (product && fields.changedOn && (!validDay(fields.changedOn) || fields.changedOn > today())) problems.push(['changedOn', '실제로 확인한 오늘 또는 그 이전 날짜를 선택해 주세요.'])
    }
    if (!fields.confirmed) problems.push(['confirmed', example && !ending ? '시연 예시로 저장한다는 항목을 표시해 주세요.' : '처방 문서나 진료팀 안내로 확인했는지 표시해 주세요.'])
    if (problems.length) {
      const [name, text] = problems[0]
      setIssue({ name, text })
      const control = event.currentTarget.elements.namedItem(name)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    const identification = productMeta(product, fields.changedOn)
    const revisedEvidence = !!rx && !ending && evidenceChanged(rx.meta, identification)
    const old = rx ? getBag(rx) : bag
    if (rx && !ending && (Object.keys(old) as (keyof Bag)[]).every(key => old[key] === bag[key]) && !revisedEvidence && !fields.note.trim()) {
      setError('바뀐 내용을 입력하거나 변경 메모를 남겨 주세요.'); return
    }
    lock.current = true; setBusy(true); setIssue(undefined); setError('')
    const { day, time } = draft('prescription', {})
    const note = fields.note.trim()
    const chosen = ending ? old : bag
    const evidenceNote = identification.identified === 'true' ? `품목 대조 확인: ${identification.productName}` : '품목 대조를 해제했어요. 약 확인이 필요해요.'
    const eventNote = [note, revisedEvidence ? evidenceNote : ''].filter(Boolean).join(' · ')
    const revision: RxEvent | undefined = rx ? { id: `${rx.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, day, time, action: ending ? '종료' : '변경', before: old, ...(ending ? {} : { after: bag }), author, note: eventNote } : undefined
    const row = draft('prescription', { day: rx?.day ?? fields.start, time: rx?.time ?? time, title: chosen.title, value: chosen.period, detail: chosen.detail, author: rx?.author ?? author,
      meta: { ...(ending ? rx?.meta : { ...withoutEvidence(rx?.meta), ...identification }), ...sampleMeta(example), active: ending ? 'false' : 'true', hospital: chosen.detail, drug: chosen.drug, dose: chosen.dose,
        ...(!rx && !example && imported ? {entryMethod:'reviewed_document_text'} : {}),
        confirmedBy: author, confirmedOn: day, ...(revision ? { lastEvent: JSON.stringify(revision) } : {}), ...(ending ? { endDay: day } : {}) } })
    try {
      await save(row, rx?.id)
      if (revision && rx) {
        try { await save(changeDraft(rx, revision)) }
        catch { done('처방은 저장했어요. 변경 이력에서 이력 저장을 다시 시도해 주세요.', 'history'); return }
      }
      const status = identification.identified === 'true' ? '' : ' · 약 확인 필요'
      done(ending ? '처방 종료를 기록했어요.' : rx ? `처방 변경을 기록했어요.${status}` : `${example ? '시연 예시를' : '실제 처방을'} 등록했어요.${status}`,
        !rx || revisedEvidence ? 'schedule' : 'history', rx ? undefined : example ? 'sample' : 'actual')
    } catch { setError(!ending && product ? '처방을 저장하지 못했어요. 다시 시도해 주세요. 품목 자료를 확인할 수 없다면 대조 해제 후 ‘약 확인 필요’로 저장할 수 있어요.' : '처방을 저장하지 못했어요. 입력한 내용을 유지했으니 다시 시도해 주세요.') }
    finally { lock.current = false; setBusy(false) }
  }
  return <Modal title={ending ? '처방 종료 기록' : rx ? '확인한 처방 수정' : '확인한 처방 등록'} close={cancel}>
    <p className="dialog-desc">{ending ? <><strong>{rx?.title}</strong><br/>오늘부터 시간표에서 제외하고 기존 복약 응답은 보관해요. 이 기능은 복약 중단을 권하는 안내가 아니에요.</> : rx ? '오늘 이후의 시간표에 반영해요. 이전 날짜의 처방과 이미 저장한 복약 응답은 유지돼요.' : '처방 문서나 약봉투에서 직접 확인한 내용을 옮겨 적어 주세요. 사진이나 약 이름만으로 약·질환을 판단하지 않아요.'}</p>
    <form className="modal-form tr-form" onSubmit={submit} noValidate><fieldset disabled={busy}>
      {!ending && <>
        {(!rx || example) && <div className="tr-rx-mode">
          {!rx && <div className="tr-segmented" role="group" aria-label="등록할 처방 구분">
            <button type="button" aria-pressed={!example} onClick={() => { setMode('official'); setIssue(undefined); setError('') }}>실제 처방</button>
            <button type="button" aria-pressed={example} onClick={() => { setMode('example'); setIssue(undefined); setError('') }}>시연 예시</button>
          </div>}
          {example && <p>가상 약봉투만 등록하는 모드예요. 실제 약이나 가족 정보를 입력하지 마세요.</p>}
        </div>}
        {!rx&&!example&&<PrescriptionText onUse={values=>{
          setProducts(prev=>({...prev,official:undefined}));setImported(true)
          setForms(prev=>({...prev,official:{...prev.official,...values,confirmed:false,changedOn:''}}))
          setError('');setIssue(undefined)
        }}/>}
        <label>약봉투 이름<input {...field('title')} maxLength={100} required placeholder="예: 아침 약봉투 A"/>{message('title')}</label>
        <label>병원 또는 진료과<input {...field('detail')} maxLength={120} required placeholder="처방을 받은 곳"/>{message('detail')}</label>
        <div className="tr-form-cols"><label>복용 시간<select {...field('period')} required><option value="">시간 선택</option>{periods.map(period => <option key={period.name}>{period.name}</option>)}</select>{message('period')}</label>
          {!rx && <label>복약표 시작일<input {...field('start')} type="date" max={today()} required/>{message('start')}</label>}</div>
        <div className="tr-form-cols"><label>확인한 약명 (선택)<input {...field('drug')} maxLength={140} placeholder="문서에 적힌 이름"/></label>
          <label>확인한 복용량 (선택)<input {...field('dose')} maxLength={80} placeholder="문서에 적힌 양"/></label></div>
        <ProductLookup key={mode} mode={mode} initialQuery={fields.drug} matched={product} onMatch={match}/>
        {product && <div className="tr-change-date"><label>{example ? '가상 시작·변경일 (선택)' : '약 시작·변경일 (선택)'}
          <input {...field('changedOn')} type="date" max={today()} aria-describedby={issue?.name === 'changedOn' ? errId : `${errId}-date-hint`}/>{message('changedOn')}</label>
          <small className="form-hint" id={`${errId}-date-hint`}>{example ? '가상 사례의 날짜를 지정할 수 있어요. 비워 둬도 돼요.' : '이 약을 시작했거나 바꾼 날을 아는 경우만 적어요. 모르면 비워 두세요.'}</small></div>}
      </>}
      {rx && <label>{ending ? '종료 메모 (선택)' : '변경 메모 (선택)'}<textarea {...field('note')} rows={2} maxLength={450} placeholder="누구에게, 어떤 안내를 받았는지 적어요."/></label>}
      <label className="tr-confirm"><input {...aria('confirmed')} type="checkbox" checked={fields.confirmed} required onChange={event => update('confirmed', event.target.checked)}/>
        <span>{ending ? '진료팀 안내나 처방 문서로 종료를 확인했어요.' : example ? '이 내용을 실제 처방이 아닌 시연 예시로 저장해요.' : '약봉투와 복용 시간을 처방 문서나 진료팀 안내에서 확인했어요.'}</span></label>{message('confirmed')}
    </fieldset>{error && <p className="form-error" role="alert">{error}</p>}
    <DialogButtons busy={busy} cancel={cancel} saveText={ending ? '종료 기록' : example ? '시연 예시 저장' : '처방 저장'}/></form>
  </Modal>
}
