import { useId, useRef, useState, type FormEvent } from 'react'
import Icon from '../components/Icon'
import { Modal } from '../components/Modal'
import { dateLabel, draft, timeLabel, today, type Draft, type Entry } from '../lib/care'
import { useFamily } from '../lib/family'
import { dateString, longDay, sampleEntry, validDay } from '../records/common'
import { DialogButtons, sampleMeta, TreatmentEmpty, TreatmentIntro, validTime, type TreatmentProps } from './shared'
import { HospitalDocumentDialog } from './HospitalDocumentDialog'
import { documentTypes, type AppointmentDocumentType } from './documentParser'
const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const monthLabel = (month: string) => `${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월`
const byDate = (a: Entry, b: Entry) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time) || a.id - b.id
const timeText = (time: string) => validTime(time.slice(0, 5)) ? timeLabel(time) : '시간 미기록'
const isScheduled = (item: Entry) => ![item.meta.status, item.value].some(value => /^(?:완료|진료 완료|취소|예약 취소|completed|done|cancelled|canceled)$/i.test(value?.trim() || ''))
function monthDays(month: string) {
  const first = new Date(`${month}-01T12:00:00`)
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const left = first.getDay()
  return Array.from({ length: Math.ceil((count + left) / 7) * 7 }, (_, i) => i < left || i >= left + count ? '' : `${month}-${String(i - left + 1).padStart(2, '0')}`)
}
function relativeDay(day: string, now: string) {
  const distance = Math.round((Date.parse(day) - Date.parse(now)) / 86400000)
  return distance === 0 ? '오늘 진료' : `D-${distance}`
}
type ReservationForm = { day: string; time: string; title: string; hospital: string; memo: string }
function AppointmentForm({ item, initialDay, author, save, done, close, importDocument }: { item?: Entry; initialDay: string; author: string; save: TreatmentProps['save']; done: (day: string) => void; close: () => void; importDocument: () => void }) {
  const [fields, setFields] = useState<ReservationForm>(() => ({ day: item?.day ?? initialDay, time: item?.time?.slice(0, 5) ?? '', title: item?.title ?? '', hospital: item?.detail ?? '', memo: item?.value ?? '' }))
  const [fieldError, setFieldError] = useState<{ key: keyof ReservationForm; text: string }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const errId = useId()
  const change = (key: keyof ReservationForm, value: string) => { setFields(prev => ({ ...prev, [key]: value })); setFieldError(prev => prev?.key === key ? undefined : prev); setError('') }
  const input = (key: keyof ReservationForm) => ({ name: key, value: fields[key], 'aria-invalid': fieldError?.key === key || undefined, 'aria-describedby': fieldError?.key === key ? errId : undefined })
  const message = (key: keyof ReservationForm) => fieldError?.key === key && <small id={errId} className="tr-field-error" role="alert">{fieldError.text}</small>
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const { day, time, title, hospital, memo } = fields
    const invalid: [keyof ReservationForm, string] | undefined = !validDay(day) ? ['day', '올바른 진료 날짜를 선택해 주세요.'] : !validTime(time) ? ['time', '진료 시간을 입력해 주세요.'] : !title.trim() ? ['title', '진료과를 입력해 주세요.'] : !hospital.trim() ? ['hospital', '병원 이름을 입력해 주세요.'] : undefined
    if (invalid) {
      setFieldError({ key: invalid[0], text: invalid[1] })
      const field = event.currentTarget.elements.namedItem(invalid[0])
      if (field instanceof HTMLElement) field.focus()
      return
    }
    setFieldError(undefined); setError(''); lock.current = true; setBusy(true)
    const row: Draft = draft('appointment', { day, time, title: title.trim(), detail: hospital.trim(), value: memo.trim(), author,
      meta: { ...item?.meta, ...sampleMeta(Boolean(item && sampleEntry(item))) } })
    try { await save(row, item?.id); done(day) }
    catch { setError('예약을 저장하지 못했어요. 입력한 내용을 유지했으니 다시 시도해 주세요.') }
    finally { lock.current = false; setBusy(false) }
  }
  const cancel = () => { if (!lock.current) close() }
  return <Modal title={item ? '진료 예약 수정' : '진료 예약 추가'} close={cancel}>
    <p className="dialog-desc">병원에서 안내받은 일정만 기록해 주세요. 병원에 직접 예약되지는 않아요.</p>
    {!item && <button type="button" className="hospital-import-link" disabled={busy || Boolean(fields.time || fields.hospital || fields.title || fields.memo) || fields.day !== initialDay}
      onClick={importDocument}><Icon name="file" size={17}/>안내문 글자로 가져오기</button>}
    <form className="modal-form tr-form" onSubmit={submit} noValidate><fieldset disabled={busy}>
      <div className="tr-form-cols"><label>진료 날짜<input {...input('day')} type="date" required onChange={event => change('day', event.target.value)}/>{message('day')}</label>
        <label>진료 시간<input {...input('time')} type="time" required onChange={event => change('time', event.target.value)}/>{message('time')}</label></div>
      <label>병원 이름<input {...input('hospital')} required maxLength={120} placeholder="안내받은 병원 이름" onChange={event => change('hospital', event.target.value)}/>{message('hospital')}</label>
      <label>진료과<input {...input('title')} required maxLength={80} placeholder="예: 심장내과" onChange={event => change('title', event.target.value)}/>{message('title')}</label>
      <label>준비물이나 메모 (선택)<textarea name="memo" value={fields.memo} maxLength={1000} rows={3} placeholder="챙길 기록이나 물어볼 내용을 적어요." onChange={event => change('memo', event.target.value)}/></label>
    </fieldset>{error && <p className="form-error" role="alert">{error}</p>}
    <DialogButtons cancel={cancel} busy={busy} saveText="예약 저장"/></form>
  </Modal>
}
function RemoveReservation({ item, remove, close, done }: { item: Entry; remove: TreatmentProps['remove']; close: () => void; done: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const cancel = () => { if (!lock.current) close() }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true; setBusy(true); setError('')
    try { await remove(item.id); done() }
    catch { setError('기록을 삭제하지 못했어요. 다시 시도해 주세요.') }
    finally { lock.current = false; setBusy(false) }
  }
  return <Modal title="진료 예약 기록 삭제" close={cancel}>
    <p className="dialog-desc"><strong>{dateLabel(item.day)} {timeText(item.time)} · {item.title}</strong><br/>가족 달력에서 삭제하며 되돌릴 수 없어요. 병원 예약 자체는 취소되지 않아요.</p>
    <form onSubmit={submit}>{error && <p role="alert" className="form-error">{error}</p>}<DialogButtons busy={busy} cancel={cancel} saveText="기록 삭제" danger/></form>
  </Modal>
}
export function AppointmentPage({ entries, save, remove, navigate, notify, elder }: TreatmentProps) {
  const family = useFamily()
  const now = today()
  const [month, setMonth] = useState(() => now.slice(0, 7))
  const [selected, setSelected] = useState(now)
  const [form, setForm] = useState<{ item?: Entry; day: string }>()
  const [importing, setImporting] = useState(false)
  const [deleting, setDeleting] = useState<Entry>()
  const author = elder ? family.relation : family.caregiver
  const appointments = entries.filter(row => row.kind === 'appointment' && validDay(row.day)).sort(byDate)
  const upcoming = appointments.filter(row => row.day >= now && isScheduled(row))
  const next = upcoming.find(row => !sampleEntry(row)) ?? upcoming[0]
  const chosen = appointments.filter(row => row.day === selected)
  const counts = new Map<string, Entry[]>()
  for (const row of appointments) {
    if (row.day.startsWith(month)) counts.set(row.day, [...(counts.get(row.day) ?? []), row])
  }
  function select(day: string) { setSelected(day); setMonth(day.slice(0, 7)) }
  function move(offset: number) {
    const date = new Date(`${month}-01T12:00:00`)
    date.setMonth(date.getMonth() + offset)
    const first = dateString(date)
    if (validDay(first)) select(first.slice(0, 7) === now.slice(0, 7) ? now : first)
  }
  return <section className={`tr-page tr-appointments${elder ? ' tr-elder' : ''}`}>
    <button className="return-link" type="button" onClick={() => navigate(elder ? 'elder' : 'home')}><Icon name="back" size={16}/>{elder ? '어르신 홈' : '보호자 홈'}</button>
    <TreatmentIntro kind="appointment" label="우리 가족 진료 수첩" title="진료 일정" description="여러 병원의 예약을 한 달력에 모으고, 진료 전에 챙길 내용을 준비해요."
      action={<div className="hospital-visit-actions">
        <button className="primary-btn" type="button" onClick={() => setForm({ day: selected })}><Icon name="plus" size={18}/>예약 추가</button>
        <button className="hospital-import-link" type="button" onClick={() => setImporting(true)}><Icon name="file" size={17}/>문서에서 일정 가져오기</button>
      </div>}/>
    <div className="tr-visit-layout">
      <section className="tr-card tr-calendar" aria-labelledby="tr-month-title">
        <div className="tr-calendar-header"><div><p className="tr-overline">가족 진료 달력</p><h2 id="tr-month-title" aria-live="polite">{monthLabel(month)}</h2></div>
          <div className="tr-calendar-nav"><button type="button" className="tr-icon-button tr-previous" aria-label="이전 달" onClick={() => move(-1)}><Icon name="chevron" size={18}/></button>
            <button type="button" className="tr-quiet" onClick={() => select(now)}>오늘</button><button type="button" className="tr-icon-button" aria-label="다음 달" onClick={() => move(1)}><Icon name="chevron" size={18}/></button></div></div>
        <div className="tr-weekdays" aria-hidden="true">{weekdays.map((day, i) => <span key={day} className={i === 0 ? 'is-sunday' : i === 6 ? 'is-saturday' : ''}>{day}</span>)}</div>
        <div className="tr-month-grid" role="group" aria-label={`${monthLabel(month)} 날짜 선택`}>{monthDays(month).map((day, i) => {
          if (!day) return <span className="tr-day tr-day-blank" key={`blank-${i}`} aria-hidden="true"/>
          const items = counts.get(day) ?? []
          return <button key={day} type="button" className={`tr-day${i % 7 === 0 ? ' is-sunday' : i % 7 === 6 ? ' is-saturday' : ''}`} aria-current={day === now ? 'date' : undefined} aria-pressed={day === selected} aria-label={`${longDay(day)} · 일정 ${items.length}건`} onClick={() => select(day)}>
            <span className="tr-day-number">{Number(day.slice(8))}</span>{items.length > 0 && <><span className="tr-calendar-entry">{sampleEntry(items[0]) ? '예시 · ' : ''}{items[0].title}</span><span className="tr-calendar-count">{items.length}{items.length > 1 && <span>건</span>}</span></>}
          </button>
        })}</div>
        <p className="tr-calendar-hint"><i aria-hidden="true"/>일정이 있는 날에는 표시가 나타나요. 날짜를 선택하면 일정을 볼 수 있어요.</p>
      </section>
      <div className="tr-visit-aside">
        <section className="tr-next" aria-labelledby="tr-next-title"><p className="tr-overline"><Icon name="calendar" size={16}/> 가장 가까운 예약</p>
          <h2 id="tr-next-title">{next?.title ?? '예정된 진료가 없어요'}</h2>
          {next && <><p>{next.detail} <span className="tr-chip">{relativeDay(next.day, now)}</span>{sampleEntry(next) && <span className="tr-chip">시연 예시</span>}</p><p>{dateLabel(next.day)} · {timeText(next.time)}</p></>}
          {!next && <p>예약이 정해지면 달력에 남겨 주세요.</p>}
          <button type="button" className="tr-text-button" onClick={() => navigate('summary')}><Icon name="print" size={16}/>진료 요약 · 인쇄 준비<Icon name="arrow" size={15}/></button>
        </section>
        <section className="tr-card tr-selected" aria-labelledby="tr-selected-title"><div className="tr-section-header"><div><p className="tr-overline">선택한 날짜</p><h2 id="tr-selected-title" aria-live="polite">{dateLabel(selected)}</h2></div><span className="tr-chip">{chosen.length}건</span></div>
          {chosen.length ? <ul className="tr-selected-list">{chosen.map(item => <li key={item.id}>
            <time dateTime={`${item.day}T${item.time}`}>{timeText(item.time)}</time><h3>{item.title}</h3><p>{item.detail}</p>{sampleEntry(item) && <span className="tr-chip">시연 예시</span>}
            {item.meta.entryMethod === 'document_text' && <span className="tr-chip">{Object.prototype.hasOwnProperty.call(documentTypes, item.meta.documentType) ? documentTypes[item.meta.documentType as AppointmentDocumentType] : '병원 문서'}에서 가져옴</span>}
            {item.value && <p className="tr-visit-memo">{item.value}</p>}
            <div className="tr-row-actions"><button className="tr-quiet" type="button" aria-label={`${item.title} ${timeText(item.time)} 예약 수정`} onClick={() => setForm({ day: item.day, item })}><Icon name="edit" size={15}/>수정</button>
              <button className="tr-quiet" type="button" aria-label={`${item.title} ${timeText(item.time)} 예약 삭제`} onClick={() => setDeleting(item)}><Icon name="trash" size={15}/>삭제</button></div>
          </li>)}</ul> : <TreatmentEmpty icon="calendar" title="등록된 일정이 없어요" detail="확정된 예약을 추가할 수 있어요."/>}
        </section>
      </div>
    </div>
    <section className="tr-card tr-upcoming" aria-labelledby="tr-upcoming-title"><div className="tr-section-header"><div><p className="tr-overline">예정된 방문</p><h2 id="tr-upcoming-title">다가오는 진료</h2></div><span className="tr-chip">총 {upcoming.length}건</span></div>
      {upcoming.length ? <ul className="tr-upcoming-list">{upcoming.map(item => <li key={item.id}><button type="button" onClick={() => { select(item.day); document.getElementById('tr-selected-title')?.scrollIntoView({ block: 'nearest' }) }}>
        <span className="tr-upcoming-day"><small>{Number(item.day.slice(5, 7))}월</small><strong>{Number(item.day.slice(8))}</strong></span><span className="tr-upcoming-copy"><strong>{item.title}{sampleEntry(item) && <small className="tr-chip">시연 예시</small>}</strong><small>{item.detail} · {dateLabel(item.day, { weekday: 'short' })} {timeText(item.time)}</small></span><Icon name="chevron" size={16}/></button></li>)}</ul> : <TreatmentEmpty icon="calendar" title="다가오는 일정이 없어요" detail="날짜가 지난 기록은 달력에서 다시 볼 수 있어요."/>}
    </section>
    {form && <AppointmentForm item={form.item} initialDay={form.day} author={author} save={save} close={() => setForm(undefined)}
      importDocument={() => { setForm(undefined); setImporting(true) }}
      done={day => { select(day); setForm(undefined); notify(form.item ? '예약을 수정했어요.' : '예약을 추가했어요.') }}/>}
    {importing && <HospitalDocumentDialog entries={appointments} author={author} save={save}
      close={() => setImporting(false)} manual={() => { setImporting(false); setForm({ day: selected }) }}
      done={day => { select(day); setImporting(false); notify('문서에서 확인한 예약을 저장했어요.') }}/>}
    {deleting && <RemoveReservation item={deleting} remove={remove} close={() => setDeleting(undefined)} done={() => { setDeleting(undefined); notify('예약 기록을 삭제했어요.') }}/>}
  </section>
}
