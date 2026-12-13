import { type Entry } from '../lib/care'
import { recordOrder, validDay } from '../records/common'

export const periods = [
  { name: '아침', icon: 'sun', tone: 'morning' },
  { name: '점심', icon: 'coffee', tone: 'noon' },
  { name: '저녁', icon: 'sun', tone: 'evening' },
  { name: '취침 전', icon: 'moon', tone: 'night' },
] as const
export const unscheduledPeriod = { name: '시간 미지정', icon: 'clock', tone: 'unknown' } as const
export const responses = [
  { value: '먹었어요', icon: 'check', tone: 'taken' },
  { value: '안 먹었어요', icon: 'close', tone: 'missed' },
  { value: '기억 안 나요', icon: 'info', tone: 'uncertain' },
] as const
export type Response = typeof responses[number]['value']
export type Bag = { title: string; detail: string; period: string; drug: string; dose: string }
export type RxEvent = { id: string; day: string; time: string; action: '변경' | '종료'; before: Bag; after?: Bag; author: string; note: string }
export const getBag = (rx: Entry): Bag => ({ title: rx.title, detail: rx.detail || rx.meta.hospital || '', period: rx.value, drug: rx.meta.drug || '', dose: rx.meta.dose || '' })

function readEvent(serialized?: string): RxEvent | undefined {
  if (!serialized) return
  try {
    const event = JSON.parse(serialized) as RxEvent
    if (event.id && validDay(event.day) && typeof event.before?.title === 'string') return event
  } catch { /* Legacy records may not contain a revision snapshot. */ }
}
export function missingEvent(rx: Entry, changes: Entry[]) {
  const event = readEvent(rx.meta.lastEvent)
  return event && !changes.some(row => row.meta.eventId === event.id) ? event : undefined
}
export function versionOn(rx: Entry, day: string, changes: Entry[]): Bag {
  const previous = changes.filter(row => row.meta.rx === String(rx.id))
    .sort(recordOrder).map(row => readEvent(row.meta.event)).filter((event): event is RxEvent => Boolean(event))
  const unfiled = missingEvent(rx, changes)
  if (unfiled) previous.unshift(unfiled)
  return previous.reduce((bag, event) => day < event.day ? event.before : bag, getBag(rx))
}
export function scheduledOn(rx: Entry, day: string) {
  if (rx.day > day) return false
  const end = rx.meta.endDay
  return end && validDay(end) ? day < end : rx.meta.active !== 'false'
}
export function responseForDay(doses: Entry[], day: string) {
  const byRx = new Map<string, Entry>()
  for (const dose of doses.filter(row => row.day === day).sort(recordOrder)) {
    if (dose.meta.rx && !byRx.has(dose.meta.rx)) byRx.set(dose.meta.rx, dose)
  }
  return byRx
}
