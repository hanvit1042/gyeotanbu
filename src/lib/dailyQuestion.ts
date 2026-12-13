import type { Entry } from './care'
import type { Family } from './family'
export type DailyQuestion = {
  id: string
  text: string
  basis: 'drug' | 'condition'
  reason: string
  source: string
  sourceUrl: string
  checkedAt: string
  example: boolean
}
const symptomQuestions = [
  { id: 'hf.breath.v1', text: '평소처럼 걸을 때, 오늘은 숨이 더 찼나요?' },
  { id: 'hf.shoes.v1', text: '오늘은 평소 신던 신발이 더 꽉 끼나요?' },
]
const drugRule = 'diuretic.dizziness.v1'
const dayNumber = (day: string) => Date.parse(day + 'T00:00:00Z') / 86400000
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(dayNumber(v))
  && new Date(v + 'T00:00:00Z').toISOString().startsWith(v + 'T')
const isSample = (entry: Entry) => entry.meta.source === 'sample'
function drugCandidate(rx: Entry, day: string) {
  const m = rx.meta
  if (rx.kind !== 'prescription' || rx.day > day || m.active === 'false' || (m.endDay && m.endDay <= day)) return null
  if (m.identified !== 'true' || !m.productId || !m.productName || !m.ruleBasis || m.ruleId !== drugRule) return null
  if (!m.sourceLabel || !validDate(m.checkedAt || '') || m.checkedAt > day) return null
  const example = m.evidenceMode === 'example'
  if (!example && (m.evidenceMode !== 'official' || isSample(rx) || !/^https:\/\//.test(m.sourceUrl || ''))) return null
  const age = validDate(m.changedOn || '') ? dayNumber(day) - dayNumber(m.changedOn) : Infinity
  if (age < 0) return null
  const recent = age < 7
  const q: DailyQuestion = {
    id: drugRule, text: '오늘 앉았다 일어설 때 어지러웠나요?', basis: 'drug', example,
    reason: `${m.productName} · ${m.ruleBasis}${recent ? ` 시작·변경일(${m.changedOn})이 최근이라 먼저 물어요.` : ''}`,
    source: m.sourceLabel, sourceUrl: m.sourceUrl || '', checkedAt: m.checkedAt,
  }
  return { q, age, recent, rowId: rx.id }
}
function conditionQuestion(entries: Entry[], family: Family, day: string): DailyQuestion | null {
  const mode = family.heartFailureMode
  if (mode !== 'confirmed' && mode !== 'example') return null
  const example = mode === 'example'
  const history = entries.filter(r => r.kind === 'dailyAnswer' && r.day < day && isSample(r) === example)
  // Least recently asked, not calendar parity: missed days don't prevent rotation.
  const lastAsked = (id: string) => history.filter(r => r.meta.ruleId === id).map(r => r.day).sort().pop() || ''
  const item = [...symptomQuestions].sort((a, b) => lastAsked(a.id).localeCompare(lastAsked(b.id)))[0]
  return {
    ...item, basis: 'condition', example,
    reason: example ? '체험 가족에 설정된 심부전 예시로, 숨참과 발목 붓기 질문을 번갈아 골라요.'
      : '가족이 진료팀에서 확인한 심부전을 등록했어요. 최근 질문 기록에 따라 숨참과 발목 붓기를 번갈아 물어요.',
    source: example ? '곁안부 체험 가족 · 심부전 생활 관찰 예시' : '가족 설정 · 진료팀 확인 질환 / 심부전 생활 관찰 규칙',
    sourceUrl: '', checkedAt: family.conditionCheckedOn || '',
  }
}
export function fromAnswer(row: Entry): DailyQuestion {
  return {
    id: row.meta.ruleId, text: row.title, basis: row.meta.basis === 'drug' ? 'drug' : 'condition',
    reason: row.meta.reason, source: row.meta.sourceLabel, sourceUrl: row.meta.sourceUrl || '',
    checkedAt: row.meta.checkedAt || '', example: isSample(row),
  }
}
export function chooseQuestion(entries: Entry[], family: Family, day: string): DailyQuestion | null {
  if (!validDate(day)) return null
  const conditions = conditionQuestion(entries, family, day)
  const meds = entries.map(row => drugCandidate(row, day)).filter(
    (c): c is NonNullable<typeof c> => c !== null,
  ).sort((a, b) => a.age - b.age || a.rowId - b.rowId)
  const answered = entries.filter(r => r.kind === 'dailyAnswer' && r.day === day)
  // Actual and demonstration cohorts never share answers or clinical evidence.
  for (const example of [false, true]) {
    const existing = answered.find(row => isSample(row) === example)
    if (existing) return fromAnswer(existing)
    const eligible = meds.filter(m => m.q.example === example)
    const candidate = eligible.find(m => m.recent)?.q
      || (conditions?.example === example ? conditions : null)
      || eligible[0]?.q
    if (candidate) return candidate
  }
  return null
}
