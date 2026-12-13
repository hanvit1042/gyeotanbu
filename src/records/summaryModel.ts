import type { Entry } from '../lib/care'
import { daySpan, recordOrder } from './common'
export const sectionKinds = ['checkin', 'dailyAnswer', 'measurement', 'dose', 'rxchange', 'note']
export const dailyResponseLabels = ['네', '아니요', '잘 모르겠어요', '미응답'] as const
type DailyResponse = typeof dailyResponseLabels[number]
type DailyTotal = { text: string; counts: Record<DailyResponse, number> }

function dailySummary(rows: Entry[], span: number) {
  const byQuestion = new Map<string, DailyTotal>()
  const days = new Set<string>()
  for (const entry of rows) {
    if (entry.kind !== 'dailyAnswer' || days.has(entry.day)) continue
    const response = dailyResponseLabels.find(label => label === entry.value)
    if (!response) continue
    days.add(entry.day)
    const total = byQuestion.get(entry.title) ?? { text: entry.title, counts: { 네: 0, 아니요: 0, '잘 모르겠어요': 0, 미응답: 0 } }
    total.counts[response]++
    byQuestion.set(entry.title, total)
  }
  return { questions: [...byQuestion.values()], daysWithoutRecord: Math.max(0, span - days.size) }
}
const yes = ['먹었어요', '복용했어요', '복용 완료', 'taken']
const no = ['안 먹었어요', '복용하지 않았어요', '미복용', 'skipped', 'not_taken']
const blank = ['', '미응답', '미기록', '아직 기록 없음', 'pending', 'unanswered']
const complete = ['진료 완료', '완료', 'completed', 'done']
const cancelled = ['취소', '예약 취소', 'cancelled', 'canceled']
const states = (entry: Entry) => [entry.value, entry.meta?.status].map(value => (value ?? '').trim().toLowerCase())
const hasState = (entry: Entry, allowed: string[]) => states(entry).some(value => allowed.includes(value))
export function isCompletedAppointment(entry: Entry) {
  return entry.kind === 'appointment' && hasState(entry, complete)
}
export function nextAppointment(entries: Entry[], today: string) {
  return entries.filter(entry => entry.kind === 'appointment' && entry.day >= today &&
    !hasState(entry, [...cancelled, ...complete])).sort((a, b) => -recordOrder(a, b))[0]
}
export function summaries(entries: Entry[], start: string, end: string) {
  const rows = entries.filter(entry => entry.day >= start && entry.day <= end).sort(recordOrder)
  const span = daySpan(start, end)
  const checkins = rows.filter(entry => entry.kind === 'checkin')
  const changes = checkins.filter(entry => entry.value === '불편해요')
  const usual = checkins.filter(entry => entry.value === '평소와 같아요')
  const unclear = checkins.filter(entry => entry.value === '잘 모르겠어요')
  const noResponse = checkins.filter(entry => !['평소와 같아요', '불편해요', '잘 모르겠어요'].includes(entry.value))
  const daysWithReply = new Set([...changes, ...usual, ...unclear].map(entry => entry.day)).size
  const measurements = rows.filter(entry => entry.kind === 'measurement')
  const weights = measurements.filter(entry => entry.title === '체중' && Boolean(entry.value?.trim()) &&
    Number.isFinite(Number(entry.value)) && Number(entry.value) > 0 && (!entry.meta?.unit || entry.meta.unit === 'kg')).reverse()
  const otherMeasurements = measurements.filter(entry => !weights.includes(entry))
  const doses = rows.filter(entry => entry.kind === 'dose')
  const taken: Entry[] = [], missed: Entry[] = [], uncertain: Entry[] = [], unanswered: Entry[] = []
  for (const entry of doses) {
    const response = states(entry).find(Boolean) ?? ''
    if (yes.includes(response)) taken.push(entry)
    else if (no.includes(response)) missed.push(entry)
    else if (blank.includes(response)) unanswered.push(entry)
    else uncertain.push(entry)
  }
  const daysWithDoseReply = new Set([...taken, ...missed, ...uncertain].map(entry => entry.day)).size
  return {
    changes, usual, unclear, noResponse, daysWithoutCheck: Math.max(0, span - daysWithReply),
    weights, otherMeasurements, taken, missed, uncertain, unanswered, daysWithoutDose: Math.max(0, span - daysWithDoseReply),
    daily: dailySummary(rows, span),
    prescriptions: rows.filter(entry => entry.kind === 'rxchange' || entry.kind === 'prescription'),
    notes: rows.filter(entry => entry.kind === 'note'), questions: entries.filter(entry => entry.kind === 'question').sort(recordOrder),
  }
}
