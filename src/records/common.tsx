import type { ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { today, type Entry } from '../lib/care'
type IconName = Parameters<typeof Icon>[0]['name']
export type Source = 'actual' | 'sample'
export const kinds: Record<string, { label: string; icon: IconName; tone: string }> = {
  checkin: { label: '오늘 안부', icon: 'heart', tone: 'violet' },
  dailyAnswer: { label: '생활 질문', icon: 'clipboard', tone: 'violet' },
  measurement: { label: '측정 기록', icon: 'activity', tone: 'teal' },
  dose: { label: '복약 확인', icon: 'pill', tone: 'blue' },
  prescription: { label: '처방', icon: 'file', tone: 'blue' },
  rxchange: { label: '처방 변경', icon: 'clipboard', tone: 'amber' },
  appointment: { label: '진료 예약', icon: 'calendar', tone: 'teal' },
  note: { label: '가족 메모', icon: 'users', tone: 'violet' },
  question: { label: '진료 질문', icon: 'file', tone: 'blue' },
}
export const metrics = [
  { title: '체중', unit: 'kg', icon: 'scale', placeholder: '예: 58.4', description: '평소와 같은 조건에서 잰 값을 적으면 비교하기 편해요.' },
  { title: '수축기 혈압', unit: 'mmHg', icon: 'activity', placeholder: '예: 120', description: '혈압계에 표시된 위쪽(수축기) 숫자를 적어 주세요.' },
  { title: '수분 섭취량', unit: 'mL', icon: 'drop', placeholder: '예: 750', description: '진료팀과 상의해 기록하기로 한 경우에만, 마신 양을 적어 주세요.' },
] as const
export function sampleEntry(entry: Entry) {
  const { sample, demo, isSample, is_sample, source, origin, mode } = entry.meta ?? {}
  return entry.id < 0 || [sample, demo, isSample, is_sample].some(value => /^(?:true|1|yes|sample|demo|예시|시연)$/i.test(value ?? '')) ||
    [source, origin, mode].some(value => /^(?:sample|demo|example|seed|예시|시연)$/i.test(value ?? '')) ||
    (!source && /^(?:예시|시연|샘플)(?:\s|$)/.test(entry.author ?? ''))
}
export function activeSource(entries: Entry[], selection: Source | null): Source {
  return selection ?? (entries.length > 0 && entries.every(sampleEntry) ? 'sample' : 'actual')
}
export function matchesSource(entry: Entry, source: Source) {
  return sampleEntry(entry) === (source === 'sample')
}
export function SourcePicker({ entries, source, onChange }: { entries: Entry[]; source: Source; onChange: (source: Source) => void }) {
  const hasExamples = entries.some(sampleEntry)
  return hasExamples || source === 'sample' ? (
    <div className="records-source" role="group" aria-label="기록 구분">
      <button type="button" aria-pressed={source === 'actual'} onClick={() => onChange('actual')}>실제 기록</button>
      {hasExamples && <button type="button" aria-pressed={source === 'sample'} onClick={() => onChange('sample')}>시연 예시</button>}
    </div>
  ) : <span className="records-badge">실제 기록</span>
}
export function recordOrder(a: Entry, b: Entry) {
  return b.day.localeCompare(a.day) || (b.time ?? '').localeCompare(a.time ?? '') || b.id - a.id
}
export function dateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function daysBefore(date: string, days: number) {
  const parsed = new Date(`${date}T12:00:00`)
  parsed.setDate(parsed.getDate() - days)
  return dateString(parsed)
}
export function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const parsed = new Date(`${day}T12:00:00`)
  return !Number.isNaN(parsed.getTime()) && dateString(parsed) === day
}
export function daySpan(start: string, end: string) {
  if (!validDay(start) || !validDay(end) || start > end) return 0
  return (Date.parse(end) - Date.parse(start)) / 86400000 + 1
}
export function shortDay(day: string) {
  return validDay(day) ? `${Number(day.slice(5, 7))}.${Number(day.slice(8, 10))}` : day || '날짜 미기록'
}
export function longDay(day: string) {
  if (!validDay(day)) return day || '날짜 미기록'
  return new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(`${day}T12:00:00`))
}
export function currentTime() {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}
export function observedDayError(day: string) {
  if (!validDay(day)) return '올바른 날짜를 선택해 주세요.'
  if (day > today()) return '오늘 또는 그 이전 날짜를 선택해 주세요.'
  return ''
}
export function measureText(entry: Entry) {
  const value = entry.value?.trim()
  const unit = entry.meta?.unit || metrics.find(metric => metric.title === entry.title)?.unit
  return value ? `${value}${unit ? ` ${unit}` : ''}` : '값 미기록'
}
export function labelFor(entry: Entry) {
  if (entry.kind === 'checkin') return entry.value || '응답 미기록'
  return entry.title || kinds[entry.kind]?.label || '기타 기록'
}
export function PageHeading({ label, title, description, action }: { label: string; title: string; description: string; action?: ReactNode }) {
  return <header className="records-heading">
    <div><p className="records-eyebrow">{label}</p><h1>{title}</h1><p className="records-subtitle">{description}</p></div>
    {action && <div className="records-heading-actions">{action}</div>}
  </header>
}
export function Empty({ icon = 'clipboard', title, description }: { icon?: IconName; title: string; description: string }) {
  return <div className="records-empty"><span className="records-icon is-violet"><Icon name={icon} size={23} /></span><h3>{title}</h3><p>{description}</p></div>
}
export function Notice({ children }: { children: ReactNode }) {
  return <div className="records-notice"><Icon name="info" size={18} /><p>{children}</p></div>
}
