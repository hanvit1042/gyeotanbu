import { useRef, useState } from 'react'
import Icon from '../components/Icon'
import { dateLabel, draft, timeLabel, today, type Entry } from '../lib/care'
import { useFamily } from '../lib/family'
import { daysBefore, matchesSource, recordOrder, sampleEntry, validDay, type Source } from '../records/common'
import { getBag, missingEvent, periods, responseForDay, responses, scheduledOn, unscheduledPeriod, versionOn, type Bag, type Response } from './medicationModel'
import { changeDraft, PrescriptionDialog, type PrescriptionAction } from './PrescriptionDialog'
import { PrescriptionEvidence } from './ProductEvidence'
import { sampleMeta, TreatmentEmpty, TreatmentIntro, validTime, type TreatmentProps } from './shared'
type DayBag = { rx: Entry; response?: Entry; bag: Bag; scheduled: boolean }
const knownPeriod = (value: string) => periods.some(period => period.name === value) ? value : unscheduledPeriod.name
const displayResponse = (response?: Entry) => responses.find(option => option.value === response?.value)
function DoseCard({ item, day, onReply, busy, error, canDose }: { item: DayBag; day: string; onReply: (value: Response) => void; busy: boolean; error?: string; canDose: boolean }) {
  const { bag, response, rx, scheduled } = item
  const saved = displayResponse(response)
  const responseDay = response?.meta.recordedDay
  const responseTime = response?.time && validTime(response.time.slice(0, 5)) ? timeLabel(response.time) : ''
  const key = `tr-rx-${rx.id}`
  return <article className="tr-bag" aria-labelledby={key}>
    <div className="tr-bag-head"><span className="tr-bag-icon"><Icon name="clipboard" size={24}/></span><div><p className="tr-overline">{bag.detail || '처방 기관 미기록'}</p><h4 id={key}>{bag.title}</h4></div>
      <span className={`tr-status is-${saved?.tone ?? 'pending'}`} role="status">{busy ? '저장 중…' : canDose ? saved?.value ?? (response ? '응답 확인 필요' : '미응답') : '응답 공유 꺼짐'}</span></div>
    {(bag.drug || bag.dose) && <p className="tr-bag-details">{bag.drug && <span>{bag.drug}</span>}{bag.dose && <span>확인한 양: {bag.dose}</span>}</p>}
    <p className="tr-dose-stamp">조제약 사진 없음 · 약국에서 받은 약봉투 이름을 확인해 주세요.</p>
    {canDose && response && <p className="tr-dose-stamp">{!scheduled && '이 날짜의 기존 응답 · '}{response.author || '기록자 미기록'}{response.meta.input === 'self' ? ' 직접 입력' : response.meta.input === 'proxy' ? ' 대리 입력' : ' 입력'}{responseDay && validDay(responseDay) && responseDay !== day ? ` · ${dateLabel(responseDay)}` : ''}{responseTime ? ` · ${responseTime}` : ''}</p>}
    {canDose && (scheduled || response) && <div className="tr-responses" role="group" aria-label={`${bag.title} 복약 응답`}>
      {responses.map(option => <button key={option.value} type="button" className={`tr-response is-${option.tone}`} disabled={busy || saved?.value === option.value} aria-pressed={saved?.value === option.value} onClick={() => onReply(option.value)}><Icon name={option.icon} size={17}/>{option.value}</button>)}
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </article>
}
export function MedicationPage({ entries, save, navigate, notify, elder,owner }: TreatmentProps) {
  const family = useFamily()
  const now = today()
  const [day, setDay] = useState(now)
  const [dateError, setDateError] = useState('')
  const [tab, setTab] = useState<'schedule' | 'history'>('schedule')
  const [source, setSource] = useState<Source>()
  const [action, setAction] = useState<PrescriptionAction>()
  const [busy, setBusy] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const locks = useRef(new Set<string>())
  const author = elder ? family.relation : family.caregiver
  const canDose = elder || owner || family.shared.includes('dose')
  const canHistory = elder || owner || family.shared.includes('rxchange')
  const allRx = entries.filter(row => row.kind === 'prescription').sort(recordOrder)
  const hasExamples = allRx.some(sampleEntry)
  const selectedSource = source ?? (hasExamples && allRx.every(sampleEntry) ? 'sample' : 'actual')
  const prescriptions = allRx.filter(row => matchesSource(row, selectedSource))
  const changes = canHistory ? entries.filter(row => row.kind === 'rxchange' && matchesSource(row, selectedSource)).sort(recordOrder) : []
  const reported = responseForDay(canDose ? entries.filter(row => row.kind === 'dose') : [], day)
  const bags: DayBag[] = prescriptions.flatMap(rx => {
    const scheduled = scheduledOn(rx, day)
    const response = reported.get(String(rx.id))
    if (!scheduled && !response) return []
    const defined = versionOn(rx, day, changes)
    const bag = response?.meta.period ? { title: response.title, detail: response.detail || defined.detail, period: response.meta.period,
      drug: response.meta.drug ?? defined.drug, dose: response.meta.dose ?? defined.dose } : defined
    return [{ rx, bag, scheduled, response }]
  })
  const managed = prescriptions.filter(rx => rx.meta.active !== 'false')
  const savedCount = bags.filter(item => displayResponse(item.response)).length
  const pendingEvents = canHistory ? prescriptions.flatMap(rx => { const event = missingEvent(rx, changes); return event ? [{ rx, event }] : [] }) : []
  const history = tab === 'history' && canHistory ? [...prescriptions, ...changes].sort(recordOrder).map(row => {
    const initial = row.kind === 'prescription' ? versionOn(row, daysBefore(row.day, 1), changes) : undefined
    return { row, label: initial?.title ?? row.title, action: initial ? '시작' : row.meta.action || row.value || '변경',
      detail: initial ? [initial.detail, initial.period, initial.drug, initial.dose].filter(Boolean).join(' · ') : row.detail }
  }) : []
  const setError = (key: string, text: string) => setErrors(prev => ({ ...prev, [key]: text }))
  function openLock(key: string) { if (locks.current.has(key)) return false; locks.current.add(key); setBusy(prev => [...prev, key]); setError(key, ''); return true }
  function clearLock(key: string) { locks.current.delete(key); setBusy(prev => prev.filter(item => item !== key)) }
  function pickDate(next: string) {
    if (!validDay(next) || next > now) { setDateError('오늘 또는 그 이전 날짜를 선택해 주세요.'); return }
    setDay(next); setDateError('')
  }
  async function reply(item: DayBag, value: Response) {
    if (!canDose || day > today() || item.response?.value === value) return
    const key = `${day}:${item.rx.id}`
    if (!openLock(key)) return
    try {
      await save(draft('dose', { title: item.bag.title, value, detail: item.bag.detail, day, author, meta: { ...item.response?.meta,
        ...sampleMeta(sampleEntry(item.rx)), rx: String(item.rx.id), period: item.bag.period, drug: item.bag.drug, dose: item.bag.dose,
        recordedDay: today(), input: elder ? 'self' : 'proxy' } }), item.response?.id)
      notify(item.response ? '복약 응답을 수정했어요.' : '복약 응답을 저장했어요.')
    } catch { setError(key, '응답을 저장하지 못했어요. 다시 눌러 주세요.') }
    finally { clearLock(key) }
  }
  async function retryEvent({ rx, event }: typeof pendingEvents[number]) {
    const key = `event:${event.id}`
    if (!openLock(key)) return
    try { await save(changeDraft(rx, event)); notify('처방 변경 이력을 저장했어요.') }
    catch { setError(key, '변경 이력을 저장하지 못했어요. 다시 시도해 주세요.') }
    finally { clearLock(key) }
  }
  return <section className={`tr-page tr-medication${elder ? ' tr-elder' : ''}`}>
    <button className="return-link" type="button" onClick={() => navigate(elder ? 'elder' : 'home')}><Icon name="back" size={16}/>{elder ? '어르신 홈' : '보호자 홈'}</button>
    <TreatmentIntro kind="meds" label="우리 가족 복약 수첩" title={elder ? '약 먹었는지 남기기' : '복약 관리'} description="같은 시간에 먹는 약도 약봉투마다 하나씩 선택해 주세요."
      action={!elder && <button className="primary-btn" type="button" onClick={() => setAction({ type: 'add' })}><Icon name="plus" size={18}/>처방 등록</button>}/>
    <div className={`tr-med-layout${elder ? ' tr-med-single' : ''}`}>
      <section className="tr-card tr-schedule" aria-labelledby="tr-schedule-title">
        <div className="tr-section-header tr-schedule-header"><div><p className="tr-overline">복용 시간별로 모아 보기</p><h2 id="tr-schedule-title">{day === now ? '오늘의 복약 시간표' : `${dateLabel(day, { month: 'long', day: 'numeric' })} 복약 시간표`}</h2></div>
          <div className="tr-date-tools"><button type="button" className="tr-quiet" onClick={() => pickDate(now)}>오늘</button><input className="tr-date-input" type="date" aria-label="복약 날짜 선택" aria-invalid={Boolean(dateError) || undefined} aria-describedby={dateError ? 'tr-dose-date-error' : undefined} max={now} value={day} onChange={event => pickDate(event.target.value)}/></div></div>
        {dateError && <p id="tr-dose-date-error" className="form-error" role="alert">{dateError}</p>}
        <div className="tr-schedule-meta"><p><Icon name="calendar" size={15}/>{dateLabel(day)} <span aria-hidden="true">·</span> {canDose ? `응답 ${savedCount} / ${bags.length}봉투` : `${bags.length}봉투`}</p>
          {(hasExamples || selectedSource === 'sample') && <div className="tr-segmented" role="group" aria-label="복약 기록 구분"><button type="button" aria-pressed={selectedSource === 'actual'} onClick={() => setSource('actual')}>실제 기록</button><button type="button" aria-pressed={selectedSource === 'sample'} onClick={() => setSource('sample')}>시연 예시</button></div>}
        </div>
        {selectedSource === 'sample' && <p className="tr-sample-note">가상 약봉투예요. 여기에 남긴 응답은 시연 예시로 저장돼요.</p>}
        {!bags.length ? <TreatmentEmpty icon="pill" title="이 날짜에 표시할 약봉투가 없어요" detail={elder ? '복약 계획은 처방 문서나 가족에게 확인해 주세요.' : '다른 날짜를 선택하거나 확인한 처방을 등록해 주세요.'}/> : <div className="tr-periods">{[...periods, unscheduledPeriod].map(period => {
          const members = bags.filter(item => knownPeriod(item.bag.period) === period.name)
          if (!members.length) return null
          return <section key={period.name} className={`tr-period is-${period.tone}`}><div className="tr-period-title"><span className="tr-icon"><Icon name={period.icon} size={19}/></span><h3>{period.name}</h3><small>{members.length}봉투</small></div>
            {members.map(item => { const key = `${day}:${item.rx.id}`; return <DoseCard key={item.rx.id} item={item} day={day} canDose={canDose} busy={busy.includes(key)} error={errors[key]} onReply={value => void reply(item, value)}/> })}</section>
        })}</div>}
      </section>
      {!elder && <aside className="tr-med-aside"><section className="tr-card tr-prescriptions" aria-labelledby="tr-rx-title">
        <div className="tr-section-header"><div><p className="tr-overline">확인한 처방만</p><h2 id="tr-rx-title">처방 관리</h2></div><span className="tr-icon"><Icon name="file" size={18}/></span></div>
        <div className="tr-segmented tr-rx-tabs" role="group" aria-label="처방 보기"><button type="button" aria-pressed={tab === 'schedule'} onClick={() => setTab('schedule')}>현재 처방</button><button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')}>변경 이력</button></div>
        {tab === 'schedule' ? (managed.length ? <ul className="tr-rx-list">{managed.map(rx => <li key={rx.id}>
          <div><h3>{rx.title}</h3><p>{rx.detail} · {rx.value}</p><small>시작 {dateLabel(rx.day)}{rx.meta.confirmedBy && ` · 확인 ${rx.meta.confirmedBy}`}</small></div>
          <PrescriptionEvidence rx={rx}/>
          <div className="tr-row-actions"><button className="tr-quiet" type="button" disabled={pendingEvents.some(item => item.rx.id === rx.id)} aria-label={`${rx.title} 처방 수정`} onClick={() => setAction({ type: 'edit', rx })}><Icon name="edit" size={15}/>수정</button><button className="tr-quiet" type="button" disabled={pendingEvents.some(item => item.rx.id === rx.id)} aria-label={`${rx.title} 처방 종료`} onClick={() => setAction({ type: 'end', rx })}>종료 기록</button></div>
        </li>)}</ul> : <TreatmentEmpty icon="file" title="현재 처방이 없어요" detail="처방서나 약봉투를 확인한 뒤 등록할 수 있어요."/>) : (canHistory ? <>
          {pendingEvents.map(item => { const key = `event:${item.event.id}`; return <div className="tr-pending-event" key={key}><p>{item.rx.title} · 변경 이력 저장이 필요해요.</p><button type="button" className="tr-quiet" disabled={busy.includes(key)} onClick={() => void retryEvent(item)}>{busy.includes(key) ? '저장 중…' : '이력 저장 다시 시도'}</button>{errors[key] && <p className="form-error" role="alert">{errors[key]}</p>}</div> })}
          {history.length ? <ol className="tr-rx-list tr-history-list">{history.map(({ row, action, label, detail }) => <li key={row.id}><span className="tr-chip">{action}</span><h3>{label}</h3>{detail && <p>{detail}</p>}<small>{dateLabel(row.day)} · 확인 {row.author || '미기록'}</small></li>)}</ol> : <TreatmentEmpty icon="clock" title="남겨진 처방 이력이 없어요" detail="확인한 시작·변경·종료 기록이 여기에 모여요."/>}
        </> : <TreatmentEmpty icon="shield" title="변경 이력이 공유되지 않았어요" detail="가족 설정에서 공유 범위를 확인할 수 있어요."/>)}
      </section>
      <div className="tr-note"><Icon name="shield" size={21}/><div><strong>약봉투와 처방서를 먼저 확인하세요</strong><p>이 화면은 복약 여부를 기록해요. 미응답은 복용 여부를 알 수 없다는 뜻이며 다시 먹으라는 안내가 아니에요. 복용 방법이 헷갈리면 처방한 병원이나 약국에 확인해 주세요.</p>
        <a href="https://nedrug.mfds.go.kr/" target="_blank" rel="noopener noreferrer">의약품안전나라 참고 <Icon name="external" size={13}/></a></div></div></aside>}
    </div>
    {elder && <div className="tr-note"><Icon name="info" size={19}/><div><strong>먹었는지 모를 때는 ‘기억 안 나요’를 눌러요.</strong><p>버튼은 기록하는 용도예요. 약을 더 먹으라는 뜻이 아니에요.</p></div></div>}
    {action && <PrescriptionDialog action={action} author={author} save={save} close={() => setAction(undefined)} done={(message, target, addedSource) => { setAction(undefined); if (addedSource) { setSource(addedSource); pickDate(today()) } setTab(target); notify(message) }}/>}
  </section>
}
