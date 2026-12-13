import { useState } from 'react'
import { Icon } from '../components/Icon'
import { today, type CareProps } from '../lib/care'
import { RecordDetail } from '../components/RecordDetail'
import { activeSource, daysBefore, Empty, kinds, labelFor, longDay, matchesSource, measureText, Notice, PageHeading, recordOrder, SourcePicker, type Source } from './common'
const filters = [
  { key: 'all', label: '전체' }, { key: 'checkin', label: '안부' }, { key: 'measurement', label: '측정' },
  { key: 'dose', label: '복약' }, { key: 'prescription', label: '처방' }, { key: 'note', label: '가족 메모' },
  { key: 'appointment', label: '예약' }, { key: 'dailyAnswer', label: '생활 질문' }, { key: 'question', label: '진료 질문' },
]
const periods = [{ key: 'all', label: '전체 기간' }, { key: '7', label: '최근 7일' }, { key: '30', label: '최근 30일' }, { key: 'custom', label: '직접 선택' }]
export function HistoryPage({ entries, navigate, remove, notify }: CareProps) {
  const [detailId, setDetailId] = useState<number | null>(null)
  const detail = entries.find(entry => entry.id === detailId)
  const [selection, setSelection] = useState<Source | null>(null)
  const [kind, setKind] = useState('all')
  const [period, setPeriod] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const source = activeSource(entries, selection)
  const now = today()
  const fromDay = period === 'custom' ? from : period === 'all' ? '' : daysBefore(now, Number(period) - 1)
  const toDay = period === 'custom' ? to : period === 'all' ? '' : now
  const badRange = Boolean(fromDay && toDay && fromDay > toDay)
  const found = badRange ? [] : entries.filter(entry => matchesSource(entry, source) &&
    (kind === 'all' || entry.kind === kind || (kind === 'prescription' && entry.kind === 'rxchange')) &&
    (!fromDay || entry.day >= fromDay) && (!toDay || entry.day <= toDay)).sort(recordOrder)
  const groups = new Map<string, typeof entries>()
  for (const entry of found) {
    const group = groups.get(entry.day) ?? []
    group.push(entry)
    groups.set(entry.day, group)
  }
  return <section className="records-page records-history">
    <PageHeading label="건강 관리" title="건강 기록" description="안부부터 복약까지, 남겨 둔 기록을 날짜별로 확인해요."
      action={<><button type="button" className="records-button" onClick={() => navigate('summary')}><Icon name="file" size={17} /> 진료 요약</button>
        <button type="button" className="records-button is-primary" onClick={() => navigate('measure')}><Icon name="plus" size={18} /> 측정 기록 추가</button></>} />
    <div className="records-card records-filters">
      <div className="records-toolbar">
        <div><h2>기록 필터</h2><p>종류와 기간을 선택해 필요한 기록을 찾아보세요.</p></div>
        <SourcePicker entries={entries} source={source} onChange={setSelection} />
      </div>
      <div className="records-chips" role="group" aria-label="기록 종류">
        {filters.map(filter => <button key={filter.key} type="button" aria-pressed={kind === filter.key} onClick={() => setKind(filter.key)}>{filter.label}</button>)}
      </div>
      <div className="records-fields records-date-filter">
        <label className="records-field compact">기간<select value={period} onChange={event => setPeriod(event.target.value)}>{periods.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
        {period === 'custom' && <>
          <label className="records-field compact">시작일<input type="date" value={from} onChange={event => setFrom(event.target.value)} aria-invalid={badRange || undefined} aria-describedby={badRange ? 'records-history-range' : undefined} /></label>
          <label className="records-field compact">종료일<input type="date" value={to} onChange={event => setTo(event.target.value)} aria-invalid={badRange || undefined} aria-describedby={badRange ? 'records-history-range' : undefined} /></label>
        </>}
      </div>
      {badRange && <p id="records-history-range" className="records-error" role="alert">종료일은 시작일과 같거나 이후여야 해요.</p>}
    </div>
    {source === 'sample' && <Notice>시연용 가상 기록이에요. 실제 기록과 섞이지 않아요.</Notice>}
    <div className="records-section-line"><h2>기록 타임라인</h2><span className="records-count" aria-live="polite">{found.length}건</span></div>
    {!found.length && !badRange && <div className="records-card"><Empty title="조건에 맞는 기록이 없어요" description="다른 기간이나 종류를 선택해 보세요. 기록이 없는 날은 평소와 같았던 날로 표시하지 않아요." /></div>}
    {[...groups].map(([day, rows]) => <section key={day} className="records-day-group">
      <h3 className="records-day-label"><Icon name="calendar" size={16} /> {longDay(day)} {day === now && <span className="records-badge is-accent">오늘</span>}</h3>
      <ul className="records-card records-list">
        {rows.map(entry => {
          const spec = kinds[entry.kind] ?? { label: '기타', icon: 'file' as const, tone: 'blue' }
          const daily = entry.kind === 'dailyAnswer'
          const value = daily ? entry.value === '미응답' ? '미응답 · 건너뜀' : `응답: ${entry.value}` : entry.kind === 'measurement' ? measureText(entry) : entry.kind !== 'checkin' && entry.value !== entry.title ? entry.value : ''
          return <li key={entry.id} className="records-row">
            <span className={`records-icon is-${spec.tone}`}><Icon name={spec.icon} size={19} /></span>
            <div className="records-row-body"><p className="records-row-kicker">{spec.label}</p><p className="records-row-title">{labelFor(entry)}</p>
              {value && <p className="records-row-value">{value}</p>}{entry.detail && <p className="records-text">{entry.detail}</p>}
              <p className="records-row-source"><Icon name="user" size={14} /> {entry.author || '기록자 미기록'}{daily && entry.meta.input && ` · ${entry.meta.input}`}</p>
            </div>
            <div className={daily ? 'daily-record-actions' : undefined}><span className="records-time"><Icon name="clock" size={14} /> {entry.time || '시간 미기록'}</span>
              <button className="history-detail-link" type="button" aria-label={daily ? `왜 물었나요? ${entry.title}` : undefined} onClick={() => setDetailId(entry.id)}>{daily ? '왜 물었나요?' : '상세 보기'} <Icon name="chevron" size={12} /></button></div>
          </li>
        })}
      </ul>
    </section>)}
    {detail && <RecordDetail key={detail.id} row={detail} close={() => setDetailId(null)} remove={remove} notify={notify} showBasis={detail.kind === 'dailyAnswer'} />}
  </section>
}
