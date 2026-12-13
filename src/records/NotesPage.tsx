import { useRef, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { draft, type CareProps, type Entry } from '../lib/care'
import { useFamily } from '../lib/family'
import { activeSource, currentTime, Empty, longDay, matchesSource, Notice, PageHeading, recordOrder, SourcePicker, type Source } from './common'
const statuses = [
  { label: '내가 전화할게요', icon: 'phone', tone: 'blue' },
  { label: '통화했어요', icon: 'check', tone: 'teal' },
  { label: '병원에 문의했어요', icon: 'calendar', tone: 'violet' },
] as const
const memoStatus = { label: '기타 메모', icon: 'file', tone: 'violet' } as const
const options = [...statuses, memoStatus]
export function NotesPage({ entries, save, notify, navigate }: CareProps) {
  const family = useFamily()
  const [selection, setSelection] = useState<Source | null>(null)
  const [filter, setFilter] = useState('all')
  const [mode, setMode] = useState<'closed' | 'new' | 'edit'>('closed')
  const [status, setStatus] = useState<string>(statuses[0].label)
  const [author, setAuthor] = useState(family.caregiver)
  const [detail, setDetail] = useState('')
  const [editing, setEditing] = useState<Entry | null>(null)
  const [fieldError, setFieldError] = useState<{ author?: string; detail?: string }>({})
  const [failure, setFailure] = useState('')
  const [saving, setSaving] = useState(false)
  const openButton = useRef<HTMLButtonElement | null>(null)
  const source = activeSource(entries, selection)
  const notes = entries.filter(entry => entry.kind === 'note' && matchesSource(entry, source)).sort(recordOrder)
  const shown = notes.filter(entry => filter === 'all' || (filter === memoStatus.label ? !statuses.some(status => status.label === entry.title) : entry.title === filter))
  const latestStatus = notes.find(entry => statuses.some(status => status.label === entry.title))
  const latestStyle = statuses.find(status => status.label === latestStatus?.title)
  const statusOptions = options.some(option => option.label === status) ? options : [...options, { ...memoStatus, label: status }]
  function open(note?: Entry, trigger?: HTMLButtonElement) {
    if (saving) return
    openButton.current = trigger ?? null
    setEditing(note ?? null)
    setStatus(note?.title || statuses[0].label)
    setAuthor(note?.author || family.caregiver)
    setDetail(note?.detail ?? '')
    setFieldError({})
    setFailure('')
    setMode(note ? 'edit' : 'new')
    requestAnimationFrame(() => document.getElementById('records-note-status')?.focus())
  }
  function close() {
    setMode('closed')
    setEditing(null)
    requestAnimationFrame(() => {
      if (openButton.current?.isConnected) openButton.current.focus()
      else document.getElementById('records-new-note')?.focus()
    })
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const name = author.trim()
    const body = detail.trim()
    const errors: typeof fieldError = {}
    if (!name) errors.author = '기록한 사람의 이름이나 호칭을 적어 주세요.'
    else if (name.length > 40) errors.author = '이름이나 호칭은 40자 이내로 적어 주세요.'
    if (!body && status === memoStatus.label) errors.detail = '가족에게 남길 내용을 한 줄 이상 적어 주세요.'
    else if (body.length > 400) errors.detail = '메모는 400자 이내로 적어 주세요.'
    setFieldError(errors)
    setFailure('')
    const first = Object.keys(errors)[0]
    if (first) { (event.currentTarget.elements.namedItem(first) as HTMLElement | null)?.focus(); return }
    setSaving(true)
    try {
      const base = editing ? { day: editing.day, time: editing.time, value: editing.value } : { time: currentTime() }
      await save(draft('note', { ...base, title: status, detail: body, author: name, meta: { ...editing?.meta, source: 'actual' } }), editing?.id)
      setSelection('actual')
      setFilter('all')
      notify(editing ? '가족 메모를 수정했어요.' : '가족 메모를 저장했어요.')
      close()
    } catch {
      setFailure('가족 메모를 저장하지 못했어요. 입력을 유지했으니 다시 시도해 주세요.')
    } finally { setSaving(false) }
  }
  return <section className="records-page records-notes">
    <PageHeading label="가족 돌봄" title="가족 메모" description="누가 안부를 확인했고, 어떤 이야기를 나눴는지 가족과 공유해요."
      action={<button id="records-new-note" type="button" className="records-button is-primary" disabled={saving} onClick={event => open(undefined, event.currentTarget)}><Icon name="plus" size={18} /> 가족 메모 추가</button>} />
    {mode !== 'closed' && <form className="records-card records-form" noValidate onSubmit={submit} aria-labelledby="records-note-form-title" key={editing?.id ?? 'new'}>
      <div className="records-toolbar"><div><h2 id="records-note-form-title">{editing ? '가족 메모 수정' : '새 가족 메모'}</h2><p>실제 기록으로 저장돼요. 관찰하거나 나눈 이야기만 남겨 주세요.</p></div><button type="button" className="records-icon-button" disabled={saving} aria-label="메모 작성 닫기" onClick={close}><Icon name="close" size={19} /></button></div>
      <fieldset disabled={saving} className="records-fields">
        <label className="records-field">확인 상태<select id="records-note-status" value={status} onChange={event => setStatus(event.target.value)}>{statusOptions.map(option => <option key={option.label}>{option.label}</option>)}</select></label>
        <label className="records-field">기록한 사람 <span className="records-required">필수</span><input name="author" value={author} maxLength={40} onChange={event => setAuthor(event.target.value)} required aria-invalid={Boolean(fieldError.author) || undefined} aria-describedby={fieldError.author ? 'records-note-author-error' : undefined} />
          {fieldError.author && <span className="records-error" id="records-note-author-error">{fieldError.author}</span>}
        </label>
        <label className="records-field records-wide">메모 내용 <span className={status === memoStatus.label ? 'records-required' : 'records-optional'}>{status === memoStatus.label ? '필수' : '선택'}</span><textarea name="detail" value={detail} maxLength={400} rows={3} onChange={event => setDetail(event.target.value)} placeholder="예: 오후에 통화했어요. 아침에 발목이 불편했다고 하셨어요." required={status === memoStatus.label} aria-invalid={Boolean(fieldError.detail) || undefined} aria-describedby={fieldError.detail ? 'records-note-detail-error' : undefined} />
          {fieldError.detail && <span className="records-error" id="records-note-detail-error">{fieldError.detail}</span>}
        </label>
      </fieldset>
      {failure && <p role="alert" className="records-error is-box">{failure}</p>}
      <div className="records-form-actions"><button disabled={saving} type="button" className="records-button" onClick={close}>취소</button><button disabled={saving} type="submit" className="records-button is-primary"><Icon name="save" size={17} /> {saving ? '저장 중…' : editing ? '수정 내용 저장' : '가족 메모 저장'}</button></div>
    </form>}
    <div className="records-card records-note-overview">
      <span className={`records-icon is-${latestStyle?.tone ?? 'violet'}`}><Icon name={latestStyle?.icon ?? 'users'} size={23} /></span>
      <div><p className="records-row-kicker">최근 가족 확인</p><h2>{latestStatus?.title || '아직 확인 기록이 없어요'}</h2>
        <p className="records-text">{latestStatus ? `${longDay(latestStatus.day)}${latestStatus.time ? ` ${latestStatus.time}` : ''} · ${latestStatus.author || '기록자 미기록'}` : '통화 예정, 통화 완료 또는 병원 문의를 기록해 주세요.'}</p>
      </div>
      <SourcePicker entries={entries} source={source} onChange={setSelection} />
    </div>
    {source === 'sample' && <Notice>시연용 가상 메모이며 수정할 수 없어요. 새로 작성한 메모는 실제 기록으로 저장돼요.</Notice>}
    <div className="records-toolbar records-section-line"><h2>메모 모아보기 <span className="records-count" aria-live="polite">{shown.length}건</span></h2>
      <label className="records-field compact">상태 필터<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">모든 상태</option>{options.map(option => <option key={option.label}>{option.label}</option>)}</select></label>
    </div>
    {!shown.length ? <div className="records-card"><Empty icon="users" title="표시할 메모가 없어요" description="다른 상태를 선택하거나 새 가족 메모를 남겨 보세요." /></div> :
      <ul className="records-card records-list">{shown.map(note => {
        const appearance = options.find(option => option.label === note.title) ?? memoStatus
        return <li key={note.id} className="records-row">
          <span className={`records-icon is-${appearance.tone}`}><Icon name={appearance.icon} size={18} /></span>
          <div className="records-row-body"><p className="records-row-title">{note.title || '가족 메모'}</p><p className="records-text">{note.detail || '메모 내용 없음'}</p>
            <p className="records-row-source"><Icon name="user" size={14} /> {note.author || '기록자 미기록'} <span aria-hidden="true">·</span> {longDay(note.day)}{note.time && ` ${note.time}`}</p>
          </div>
          {source === 'actual' && <button className="records-icon-button" type="button" disabled={saving} onClick={event => open(note, event.currentTarget)} aria-label={`${note.title || '가족 메모'} 수정`}><Icon name="edit" size={17} /></button>}
        </li>
      })}</ul>}
    <button type="button" className="records-link" onClick={() => navigate('history')}>건강 기록 함께 보기 <Icon name="arrow" size={16} /></button>
  </section>
}
