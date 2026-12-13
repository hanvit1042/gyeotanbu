import { useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../components/Icon'
import { draft, today, type CareProps, type Entry } from '../lib/care'
import { activeSource, daySpan, daysBefore, Empty, longDay, matchesSource, measureText, Notice, PageHeading, recordOrder, shortDay, SourcePicker, validDay, type Source } from './common'
import { dailyResponseLabels, isCompletedAppointment, nextAppointment, sectionKinds, summaries } from './summaryModel'
import { useFamily } from '../lib/family'
type SummaryData = ReturnType<typeof summaries>
const printLimits = { weights: 5, changes: 3, dose: 3, prescriptions: 3, notes: 2, questions: 3, daily: 4 }
const stamp = (entry: Entry) => `${shortDay(entry.day)}${entry.time ? ` ${entry.time}` : ''} · ${entry.author || '기록자 미기록'}`
const appointmentTitle = (entry: Entry) => entry.title || entry.meta?.department || '진료 예약'
const doseUnit = (entry: Entry) => entry.title || entry.meta?.label || '약봉투 미기록'
function Block({ icon, title, children, className = '' }: { icon: string; title: string; children: ReactNode; className?: string }) {
  return <section className={`records-card records-summary-block ${className}`}><h3><span className="records-icon is-violet"><Icon name={icon} size={19} /></span>{title}</h3>{children}</section>
}
function Tallies({ items }: { items: { title: string; value: number; unit?: string }[] }) {
  return <dl className="records-tallies">{items.map(item => <div key={item.title}><dt>{item.title}</dt><dd>{item.value}<small>{item.unit ?? '건'}</small></dd></div>)}</dl>
}
function Evidence({ rows, children, empty }: { rows: Entry[]; children: (entry: Entry) => ReactNode; empty: string }) {
  return rows.length ? <ul className="records-evidence">{rows.map(entry => <li key={entry.id}><div>{children(entry)}</div><small>{stamp(entry)}</small></li>)}</ul> : <p className="records-static-empty">{empty}</p>
}
function WeightReadings({ data }: { data: SummaryData }) {
  if (!data.weights.length) return <p className="records-static-empty">체중 측정 기록이 없어요.</p>
  const delta = weightDifference(data.weights)
  return <><p className="records-form-hint">실제로 잰 값만 날짜 순으로 표시해요. 측정하지 않은 날의 값은 채우지 않아요.</p>
    {delta && <p className="records-form-hint">기간 내 첫 측정 대비 마지막 측정: <strong>{delta}</strong></p>}
    <ol className="records-readings" aria-label="날짜별 체중 측정값">
      {data.weights.map(entry => <li key={entry.id}><span>{shortDay(entry.day)}{entry.time && ` ${entry.time}`}</span><strong>{measureText(entry)}</strong><small>{entry.author || '기록자 미기록'}</small>{entry.detail && <small>{entry.detail}</small>}</li>)}
    </ol></>
}
function weightDifference(rows: Entry[]) {
  if (rows.length < 2) return ''
  const difference = Number((Number(rows[rows.length - 1].value) - Number(rows[0].value)).toFixed(2))
  return `${difference > 0 ? '+' : ''}${difference.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} kg`
}
function clip(text: string, length = 80) {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim()
  return clean.length <= length ? clean : `${clean.slice(0, length - 1)}…`
}
function printRows(rows: Entry[], max: number, content: (entry: Entry) => string, empty: string) {
  if (!rows.length) return <p>{empty}</p>
  return <><ul>{rows.slice(0, max).map(entry => <li key={entry.id}>{clip(content(entry))} <small>({shortDay(entry.day)}{entry.time ? ` ${entry.time}` : ''} · {clip(entry.author || '기록자 미기록', 18)})</small></li>)}</ul>{rows.length > max && <p className="records-print-extra">외 {rows.length - max}건 · 전체 기록은 앱에서 확인</p>}</>
}
function DailySummaryBlock({ data, shared }: { data: SummaryData['daily']; shared: boolean }) {
  return <Block icon="clipboard" title="생활 질문 응답">
    {!shared ? <p className="records-static-empty">생활 질문 응답 공유가 꺼져 있어요.</p> : <>
      {data.questions.length ? <ul className="records-evidence records-daily-list">{data.questions.map(({ text, counts }) =>
        <li key={text}><strong>{text}</strong><Tallies items={dailyResponseLabels.map(title => ({ title, value: counts[title], unit: '회' }))} /></li>)}</ul>
        : <p className="records-static-empty">이 기간에는 저장된 생활 질문 응답이 없어요.</p>}
      <p className="records-form-hint">생활 질문 기록이 없는 날은 {data.daysWithoutRecord}일이에요. ‘미응답’은 건너뛰기를 저장한 경우만 세며, 질문 기록 자체가 없는 날은 횟수에 넣지 않아요.</p>
    </>}
  </Block>
}
function PrintSheet({ data, start, end, sample, next }: { data: SummaryData; start: string; end: string; sample: boolean; next?: Entry }) {
  const family = useFamily()
  if (typeof document === 'undefined') return null
  const doseFlags = [...data.missed, ...data.uncertain, ...data.unanswered].sort(recordOrder)
  const selectedWeights = data.weights.length > printLimits.weights ? [data.weights[0], ...data.weights.slice(-(printLimits.weights - 1))] : data.weights
  const dailyShared = family.consent && family.shared.includes('dailyAnswer')
  return createPortal(<article className="records-print-root" aria-hidden="true">
    <header><p>곁안부 · {sample ? '시연 예시 (가상 기록)' : '실제 기록'}</p><h1>진료용 한 장 요약</h1><p>기록 기간: {start} ~ {end} · 총 {daySpan(start, end)}일</p>
      <p>기록 대상: {family.name} · 가족 입력 질환: {family.diagnosis || '미등록'}</p>
      {next && <p>다음 예약: {next.day}{next.time ? ` ${next.time}` : ''} · {clip(appointmentTitle(next), 45)}</p>}</header>
    <section><h2>1. 안부와 증상</h2><p>평소와 같음 {data.usual.length}건 · 불편 {data.changes.length}건 · 잘 모르겠음 {data.unclear.length}건 · 안부 응답 없는 날 {data.daysWithoutCheck}일</p>
      {printRows(data.changes, printLimits.changes, entry => entry.detail || '불편하다고 응답 · 세부 증상 미기록', '불편하다고 응답한 기록 없음')}</section>
    <section><h2>2. 체중 및 선택 측정</h2><p>{selectedWeights.length ? selectedWeights.map(entry => `${shortDay(entry.day)} ${clip(measureText(entry), 18)}`).join(' / ') : '체중 측정 기록 없음'}{data.weights.length > selectedWeights.length && ` · 전체 ${data.weights.length}건 중 처음과 최근 ${selectedWeights.length - 1}건 표시`}</p>
      {data.weights.length > 1 && <p>첫 측정 대비 마지막 측정: {weightDifference(data.weights)}</p>}
      {data.otherMeasurements.length > 0 && printRows(data.otherMeasurements, 2, entry => `${entry.title}: ${measureText(entry)}`, '')}</section>
    <section><h2>3. 복약 확인</h2><p>먹었음 {data.taken.length}건 · 안 먹었음 {data.missed.length}건 · 불확실 {data.uncertain.length}건 · 저장된 미응답 {data.unanswered.length}건</p>
      <p>복약 응답 없는 날 {data.daysWithoutDose}일 (복용 여부 알 수 없음)</p>
      {printRows(doseFlags, printLimits.dose, entry => `${doseUnit(entry)}: ${entry.value || entry.meta?.status || '미응답'}`, '별도로 표시할 복약 응답 없음')}</section>
    <section><h2>4. 처방과 가족 확인</h2>
      {printRows(data.prescriptions, printLimits.prescriptions, entry => [entry.title || '처방', entry.value && entry.value !== entry.title ? entry.value : '', entry.detail].filter(Boolean).join(' · '), '기간 내 처방 등록·변경 기록 없음')}
      {data.notes.length > 0 && printRows(data.notes, printLimits.notes, entry => `${entry.title} · ${entry.detail}`, '')}</section>
    <section><h2>5. 생활 질문 응답</h2>{dailyShared ? <>
      {data.daily.questions.length ? <ul className="records-print-daily">{data.daily.questions.slice(0, printLimits.daily).map(({ text, counts }) => <li key={text}><strong>{text}</strong><p>{dailyResponseLabels.map(label => `${label} ${counts[label]}회`).join(' · ')}</p></li>)}</ul> : <p>저장된 생활 질문 응답 없음</p>}
      {data.daily.questions.length > printLimits.daily && <p className="records-print-extra">외 {data.daily.questions.length - printLimits.daily}개 질문 · 앱에서 전체 집계 확인</p>}
      <p>생활 질문 기록이 없는 날 {data.daily.daysWithoutRecord}일 (건너뛰어 저장한 ‘미응답’과 별개)</p>
    </> : <p>생활 질문 응답 공유 꺼짐</p>}</section>
    <section><h2>6. 진료 때 물어볼 질문</h2>{printRows(data.questions, printLimits.questions, entry => entry.title, '아직 적어 둔 질문 없음')}</section>
    <footer>기록된 응답과 측정값의 요약이며 진단이 아닙니다. 기록이 없는 날의 상태나 복약 여부는 알 수 없습니다. 분량상 일부 항목만 표시하며 전체 내용과 기록자는 앱에서 확인할 수 있습니다.</footer>
  </article>, document.body)
}
export function SummaryPage({ entries, save, navigate, notify }: CareProps) {
  const family = useFamily()
  const [selection, setSelection] = useState<Source | null>(null)
  const [ranges, setRanges] = useState<Partial<Record<Source, { start?: string; end?: string }>>>({})
  const [question, setQuestion] = useState('')
  const [questionError, setQuestionError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const source = activeSource(entries, selection)
  const selected = entries.filter(entry => matchesSource(entry, source)).sort(recordOrder)
  const current = today()
  const lastSampleDay = source === 'sample' ? selected.find(entry => sectionKinds.includes(entry.kind) && validDay(entry.day))?.day : undefined
  const endDefault = lastSampleDay || current
  const completed = selected.find(entry => isCompletedAppointment(entry) && validDay(entry.day) && entry.day <= endDefault)
  const start = ranges[source]?.start ?? (completed?.day ?? daysBefore(endDefault, 13))
  const end = ranges[source]?.end ?? endDefault
  const rangeError = !validDay(start) || !validDay(end) ? '시작일과 종료일을 모두 선택해 주세요.' : start > end ? '종료일은 시작일보다 빠를 수 없어요.' : source === 'actual' && end > current ? '종료일은 오늘 또는 그 이전으로 선택해 주세요.' : ''
  const data = rangeError ? null : summaries(selected, start, end)
  const next = nextAppointment(selected, source === 'sample' ? endDefault : current)
  const questions = selected.filter(entry => entry.kind === 'question')
  function setRange(field: 'start' | 'end', value: string) {
    setRanges(previous => ({ ...previous, [source]: { ...previous[source], [field]: value } }))
  }
  async function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const body = question.trim()
    const input = event.currentTarget.elements.namedItem('question') as HTMLInputElement | null
    if (!body || body.length > 150) {
      setQuestionError(!body ? '진료 때 물어볼 질문을 입력해 주세요.' : '질문은 150자 이내로 적어 주세요.')
      input?.focus()
      return
    }
    setQuestionError('')
    setSaveError('')
    setSaving(true)
    try {
      await save(draft('question', { title: body, author: family.caregiver, meta: { source: 'actual' } }))
      setSelection('actual')
      setQuestion('')
      notify('진료 때 물어볼 질문을 저장했어요.')
    } catch { setSaveError('질문을 저장하지 못했어요. 입력을 유지했으니 다시 시도해 주세요.') }
    finally { setSaving(false) }
  }
  return <section className="records-page records-summary">
    <PageHeading label="병원 방문 준비" title="진료 요약" description="지난 진료 이후의 변화를 한 장으로 모아 진료실에서 보여 주세요."
      action={<button className="records-button is-primary" disabled={!data} type="button" onClick={() => window.print()}><Icon name="print" size={18} /> 인쇄 · PDF 저장</button>} />
    <div className="records-card records-filters records-summary-range">
      <div className="records-toolbar"><div><h2>요약할 기간</h2><p>{completed ? '완료로 기록한 가장 최근 진료일부터 표시해요.' : '기본 최근 14일을 표시해요. 지난 진료일에 맞게 바꿀 수 있어요.'}</p></div>
        <SourcePicker entries={entries} source={source} onChange={setSelection} /></div>
      <div className="records-fields records-date-filter">
        <label className="records-field compact">시작일<input type="date" value={start} max={source === 'actual' ? current : undefined} onChange={event => setRange('start', event.target.value)} aria-invalid={Boolean(rangeError) || undefined} aria-describedby={rangeError ? 'records-summary-range-error' : undefined} /></label>
        <label className="records-field compact">종료일<input type="date" value={end} max={source === 'actual' ? current : undefined} onChange={event => setRange('end', event.target.value)} aria-invalid={Boolean(rangeError) || undefined} aria-describedby={rangeError ? 'records-summary-range-error' : undefined} /></label>
        {data && <span className="records-badge is-accent">총 {daySpan(start, end)}일</span>}
      </div>
      {rangeError && <p id="records-summary-range-error" className="records-error" role="alert">{rangeError}</p>}
    </div>
    <Notice>{source === 'sample' ? '가상 사례를 보여 주고 있어요. 인쇄물에도 시연 예시로 표시돼요.' : '기록된 내용만 정리해요. 기록하지 않은 날은 정상이나 미복용으로 판단하지 않아요.'} 인쇄 창에서 ‘PDF로 저장’을 선택할 수 있어요.</Notice>
    {next && <div className="records-card records-note-overview"><span className="records-icon is-teal"><Icon name="calendar" size={22} /></span>
      <div><p className="records-row-kicker">다음 예약</p><h2>{appointmentTitle(next)}</h2><p className="records-text">{longDay(next.day)}{next.time && ` ${next.time}`}{next.detail && ` · ${next.detail}`}</p></div>
      <button className="records-link" type="button" onClick={() => navigate('appointments')}>예약 보기 <Icon name="arrow" size={15} /></button></div>}
    {data && <>
      <div className="records-section-line"><h2>기간 내 기록</h2><button type="button" className="records-link" onClick={() => navigate('history')}>전체 기록 보기 <Icon name="arrow" size={16} /></button></div>
      <div className="records-summary-grid">
        <Block icon="heart" title="안부와 증상"><Tallies items={[{ title: '평소와 같음', value: data.usual.length }, { title: '불편해요', value: data.changes.length }, { title: '잘 모르겠어요', value: data.unclear.length }, { title: '응답 없는 날', value: data.daysWithoutCheck, unit: '일' }]} />
          <Evidence rows={data.changes} empty="불편하다고 응답한 기록이 없어요.">{entry => entry.detail || '불편해요 · 세부 증상 미기록'}</Evidence>
          {data.unclear.length > 0 && <details className="records-expanded"><summary>잘 모르겠다고 응답한 기록 {data.unclear.length}건</summary><Evidence rows={data.unclear} empty="">{entry => entry.detail || '잘 모르겠어요'}</Evidence></details>}
          {data.noResponse.length > 0 && <p className="records-form-hint">응답이 확인되지 않은 안부 항목 {data.noResponse.length}건은 안부 응답 건수에 포함하지 않았어요.</p>}
        </Block>
        <Block icon="scale" title="체중과 측정값"><WeightReadings data={data} />
          {data.otherMeasurements.length > 0 && <details className="records-expanded"><summary>그 외 측정 {data.otherMeasurements.length}건</summary><Evidence rows={data.otherMeasurements} empty="">{entry => `${entry.title} · ${measureText(entry)}`}</Evidence></details>}
        </Block>
        <Block icon="pill" title="복약 확인"><Tallies items={[{ title: '먹었어요', value: data.taken.length }, { title: '안 먹었어요', value: data.missed.length }, { title: '불확실', value: data.uncertain.length }, { title: '저장된 미응답', value: data.unanswered.length }]} />
          <p className="records-form-hint">복약 응답이 없는 날은 {data.daysWithoutDose}일이에요. 그날의 복용 여부는 알 수 없어요.</p>
          <Evidence rows={[...data.missed, ...data.uncertain, ...data.unanswered].sort(recordOrder)} empty="따로 확인할 복약 응답이 없어요.">{entry => `${doseUnit(entry)} · ${entry.value || entry.meta?.status || '미응답'}`}</Evidence>
        </Block>
        <Block icon="clipboard" title="처방과 가족 확인">
          <p className="records-row-kicker">처방 등록·변경</p><Evidence rows={data.prescriptions} empty="기간 내 처방 등록·변경 기록이 없어요.">{entry => [entry.title || '처방', entry.value && entry.value !== entry.title ? entry.value : '', entry.detail].filter(Boolean).join(' · ')}</Evidence>
          <p className="records-row-kicker">가족 메모</p><Evidence rows={data.notes} empty="기간 내 가족 메모가 없어요.">{entry => [entry.title, entry.detail].filter(Boolean).join(' · ')}</Evidence>
        </Block>
      </div>
      <DailySummaryBlock data={data.daily} shared={family.consent && family.shared.includes('dailyAnswer')} />
      <PrintSheet data={data} start={start} end={end} sample={source === 'sample'} next={next} />
    </>}
    <Block icon="file" title="진료 때 물어볼 질문" className="records-questions">
      <p className="records-form-hint">질문 목록은 요약 기간과 별도로 모아 보여 줘요. {source === 'sample' && '추가한 질문은 실제 기록에 저장돼요.'}</p>
      <form className="records-question-form" onSubmit={addQuestion} noValidate>
        <label className="records-field">질문 입력 <span className="records-required">필수</span><input name="question" value={question} maxLength={150} placeholder="예: 최근의 숨참과 관련해 무엇을 기록하면 좋을까요?" onChange={event => setQuestion(event.target.value)} required disabled={saving} aria-invalid={Boolean(questionError) || undefined} aria-describedby={questionError ? 'records-question-error' : undefined} />{questionError && <span className="records-error" id="records-question-error">{questionError}</span>}</label>
        <button type="submit" className="records-button is-primary" disabled={saving}><Icon name="plus" size={17} /> {saving ? '저장 중…' : '질문 추가'}</button>
      </form>
      {saveError && <p className="records-error is-box" role="alert">{saveError}</p>}
      {questions.length ? <Evidence rows={questions} empty="">{entry => <><strong>{entry.title}</strong>{entry.detail && <p className="records-text">{entry.detail}</p>}</>}</Evidence> : <Empty icon="file" title="아직 적어 둔 질문이 없어요" description="진료실에서 잊지 않도록 미리 한 줄만 적어 보세요." />}
    </Block>
  </section>
}
