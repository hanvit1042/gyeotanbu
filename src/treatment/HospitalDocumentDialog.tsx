import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import Icon from '../components/Icon'
import { Modal } from '../components/Modal'
import { draft, type Entry } from '../lib/care'
import { sampleEntry, validDay } from '../records/common'
import { sampleMeta, validTime, type TreatmentProps } from './shared'
import {
  documentTypes, emptyAppointmentFields, hasPersonalDetails, MAX_DOCUMENT_TEXT, parseAppointmentDocument,
  sameAppointment, sampleAppointmentDocument, type AppointmentDocumentType, type AppointmentFields,
  type ParsedAppointmentDocument,
} from './documentParser'
import './hospitalDocument.css'
type Problem = { field: keyof AppointmentFields | 'checked'; message: string }
type Props = {
  entries: Entry[]; author: string; close: () => void; manual: () => void; save: TreatmentProps['save']; done: (day: string) => void
}
const fieldInfo = {
  day: { label: '진료 날짜', type: 'date' },
  time: { label: '진료 시간', type: 'time' },
  hospital: { label: '병원 이름', type: 'text', max: 120, placeholder: '안내받은 병원 이름' },
  department: { label: '진료과', type: 'text', max: 80, placeholder: '예: 심장내과' },
} as const
const fieldKeys = Object.keys(fieldInfo) as (keyof AppointmentFields)[]
export function HospitalDocumentDialog({ entries, author, close, manual, save, done }: Props) {
  const [text, setText] = useState('')
  const [sample, setSample] = useState(false)
  const [parsed, setParsed] = useState<ParsedAppointmentDocument>()
  const [documentType, setDocumentType] = useState<AppointmentDocumentType>('other')
  const [choice, setChoice] = useState<number>()
  const [fields, setFields] = useState(emptyAppointmentFields)
  const [checked, setChecked] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const entryRef = useRef<HTMLTextAreaElement>(null)
  const reviewRef = useRef<HTMLHeadingElement>(null)
  const choicesRef = useRef<HTMLFieldSetElement>(null)
  const id = useId()
  const candidate = choice === undefined ? undefined : parsed?.candidates[choice]
  const isSample = sample || text.trim().startsWith('가상 예시 —')
  useEffect(() => {
    if (parsed?.candidates.length === 1) reviewRef.current?.focus()
    else if (parsed) choicesRef.current?.focus()
  }, [parsed])
  function choose(index: number, result = parsed) {
    const item = result?.candidates[index]
    if (!item) return
    setChoice(index)
    setFields({ ...item.fields })
    setChecked(false)
    setProblem(undefined)
    setError('')
  }
  function parse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim() || text.length > MAX_DOCUMENT_TEXT) {
      setError(!text.trim() ? '기기에서 복사한 문서 글자를 붙여넣어 주세요.' : '붙여넣은 글이 너무 길어요. 예약 안내 부분만 6,000자 이내로 붙여넣어 주세요.')
      entryRef.current?.focus()
      return
    }
    const result = parseAppointmentDocument(text)
    if (!result.candidates.length) {
      setError('‘예약 일시’ 또는 ‘다음 방문’으로 명시된 일정을 찾지 못했어요. 발행일·인쇄일·수납일·약 조제일은 예약으로 가져오지 않아요. 예약 안내 부분을 다시 붙여넣거나 직접 입력해 주세요.')
      return
    }
    setError('')
    setParsed(result)
    setDocumentType(result.documentType)
    if (result.candidates.length === 1) choose(0, result)
  }
  function updateField(key: keyof AppointmentFields, value: string) {
    setFields(prev => ({ ...prev, [key]: value }))
    setChecked(false)
    setProblem(undefined)
    setError('')
  }
  function restart() {
    setParsed(undefined); setChoice(undefined); setError(''); setProblem(undefined); setChecked(false); setFields(emptyAppointmentFields())
    requestAnimationFrame(() => entryRef.current?.focus())
  }
  const cancel = () => { if (!lock.current) close() }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current || !parsed || !candidate) return
    const cleaned = { ...fields, hospital: fields.hospital.trim(), department: fields.department.trim() }
    const invalid: Problem | undefined = !validDay(cleaned.day) ? { field: 'day', message: '문서와 대조해 올바른 진료 날짜를 입력해 주세요.' }
      : !validTime(cleaned.time) ? { field: 'time', message: '오전·오후를 확인하고 진료 시간을 입력해 주세요.' }
      : !cleaned.hospital || hasPersonalDetails(cleaned.hospital) ? { field: 'hospital', message: '이름·환자번호 같은 개인정보 없이 병원 이름만 입력해 주세요.' }
      : !cleaned.department || hasPersonalDetails(cleaned.department) ? { field: 'department', message: '이름·환자번호 같은 개인정보 없이 진료과만 입력해 주세요.' }
      : !checked ? { field: 'checked', message: '예약 내용을 원문과 대조했다면 확인란을 선택해 주세요.' } : undefined
    if (invalid) {
      setProblem(invalid); setError('')
      const control = event.currentTarget.elements.namedItem(invalid.field)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    setProblem(undefined)
    if (entries.some(entry => sampleEntry(entry) === isSample && sameAppointment(cleaned, entry))) {
      setError('날짜·시간·병원·진료과가 같은 예약이 이미 있어요. 달력에서 기존 기록을 확인해 주세요.')
      return
    }
    lock.current = true; setBusy(true); setError('')
    try {
      await save(draft('appointment', {
        day: cleaned.day, time: cleaned.time, title: cleaned.department, detail: cleaned.hospital, value: '', author,
        meta: { ...sampleMeta(isSample), entryMethod: 'document_text', documentType },
      }))
      done(cleaned.day)
    } catch {
      setError('예약을 저장하지 못했어요. 확인한 내용을 그대로 유지했으니 다시 시도해 주세요.')
    } finally {
      lock.current = false; setBusy(false)
    }
  }
  const fieldMessage = (key: keyof AppointmentFields | 'checked') => problem?.field === key
    ? <small className="tr-field-error" id={`${id}-${key}-error`} role="alert">{problem.message}</small> : null
  return <Modal title="문서에서 일정 가져오기" close={cancel}>
    <div className="hospital-document">
      {isSample && <p className="hospital-doc-example"><Icon name="spark" size={14}/>가상 예시 · 실제 예약과 따로 저장</p>}
      {!parsed ? <>
        <p className="dialog-desc">휴대폰의 사진·문서 앱에서 글자 인식(OCR)으로 복사한 예약 안내 부분을 붙여넣으세요. 여기서 사진을 올리거나 인식하지는 않아요.</p>
        <p className="hospital-private-note" id={`${id}-privacy`}><Icon name="lock" size={16}/><span>이름·생년월일·환자번호는 빼고 붙여넣어 주세요. 붙여넣은 글은 서버에 보내거나 저장하지 않아요. 확인한 일정과 문서 종류만 저장해요.</span></p>
        <form className="modal-form tr-form" noValidate onSubmit={parse}>
          <label>병원 문서에서 복사한 글자<textarea ref={entryRef} autoComplete="off" spellCheck={false} rows={5} value={text}
            aria-describedby={`${id}-privacy${error ? ` ${id}-paste-error` : ''}`} aria-invalid={Boolean(error) || undefined}
            placeholder={'병원명: …\n진료과: …\n예약 일시: 2030년 4월 16일 오후 2시 30분'}
            onChange={event => { setText(event.target.value); setError('') }}/></label>
          <div className="hospital-doc-samplebar">
            <button type="button" className="hospital-import-link" disabled={Boolean(text) && !isSample}
              onClick={() => { setSample(true); setText(sampleAppointmentDocument); setError(''); entryRef.current?.focus() }}><Icon name="spark" size={16}/>가상 예시 넣기</button>
            {text && <button type="button" className="hospital-import-link" onClick={() => { setText(''); setSample(false); setError(''); entryRef.current?.focus() }}>입력 비우기</button>}
          </div>
          {error && <p className="hospital-document-alert" id={`${id}-paste-error`} role="alert"><Icon name="info" size={17}/><span>{error}</span></p>}
          <div className="hospital-doc-step-actions"><button type="button" className="secondary-btn" onClick={cancel}>취소</button>
            <button type="button" className="secondary-btn" onClick={manual}>직접 입력</button>
            <button type="submit" className="primary-btn"><Icon name="calendar" size={17}/>예약 일시 찾기</button></div>
        </form>
      </> : <form className="modal-form tr-form" onSubmit={submit} noValidate>
        <p className="dialog-desc">날짜·시간·병원·진료과를 안내문과 대조하세요. 빠지거나 애매한 값은 비워 두었어요. 이 기록은 병원에 예약을 신청하지 않아요.</p>
        <fieldset disabled={busy}>
          {parsed.candidates.length > 1 && <fieldset className="hospital-doc-choices" tabIndex={-1} ref={choicesRef}>
            <legend>여러 예약 문구 중 한 건만 선택해 주세요</legend>
            {parsed.candidates.map((item, index) => <label key={index} className="hospital-doc-option">
              <input type="radio" name="appointment-candidate" checked={choice === index} onChange={() => choose(index)}/>
              <span><strong>예약 후보 {index + 1}</strong><small>{item.excerpt}</small></span>
            </label>)}
          </fieldset>}
          {candidate && <>
            <div className="hospital-doc-review">
              <section className="hospital-doc-excerpt" aria-labelledby={`${id}-excerpt`}>
                <h3 id={`${id}-excerpt`}>붙여넣은 글에서 발췌</h3>
                <pre tabIndex={0} aria-label="예약 일시 원문 발췌">{candidate.excerpt}</pre>
                <p>이 글은 저장하지 않아요. 날짜의 연도와 시간의 오전·오후도 확인해 주세요.</p>
              </section>
              <div><h3 tabIndex={-1} ref={reviewRef}>저장할 예약 내용</h3>
                <div className="tr-form-cols">{fieldKeys.map(key => {
                  const info = fieldInfo[key]
                  return <label className="hospital-doc-field" key={key}>{info.label}
                    <input name={key} type={info.type} required value={fields[key]} maxLength={'max' in info ? info.max : undefined}
                      placeholder={'placeholder' in info ? info.placeholder : undefined} autoComplete="off"
                      aria-invalid={problem?.field === key || undefined}
                      aria-describedby={problem?.field === key ? `${id}-${key}-error` : !candidate.fields[key] ? `${id}-${key}-hint` : undefined}
                      onChange={event => updateField(key, event.target.value)}/>
                    {fieldMessage(key) || (!candidate.fields[key] && <small id={`${id}-${key}-hint`}>원문 확인 후 직접 입력</small>)}
                  </label>
                })}</div>
                <label className="hospital-doc-field">문서 종류
                  <select value={documentType} onChange={event => { setDocumentType(event.target.value as AppointmentDocumentType); setChecked(false); setProblem(undefined); setError('') }}>
                    {Object.entries(documentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>
            </div>
            <label className="tr-confirm"><input type="checkbox" name="checked" checked={checked}
              aria-invalid={problem?.field === 'checked' || undefined} aria-describedby={problem?.field === 'checked' ? `${id}-checked-error` : undefined}
              onChange={event => { setChecked(event.target.checked); setProblem(undefined); setError('') }}/>
              문서와 대조해 확정된 예약임을 확인했고, 이름·환자번호 같은 개인정보는 넣지 않았어요.</label>
            {fieldMessage('checked')}
          </>}
        </fieldset>
        {error && <p className="hospital-document-alert" role="alert"><Icon name="info" size={17}/><span>{error}</span></p>}
        <div className="hospital-doc-step-actions"><button type="button" className="secondary-btn" disabled={busy} onClick={cancel}>취소</button>
          <button type="button" className="secondary-btn" disabled={busy} onClick={restart}>붙여넣기 다시 하기</button>
          {candidate && <button type="submit" className="primary-btn" disabled={busy}><Icon name="check" size={17}/>{busy ? '저장하고 있어요…' : '확인한 예약 저장'}</button>}
        </div>
      </form>}
    </div>
  </Modal>
}
