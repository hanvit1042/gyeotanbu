export type AppointmentFields = { day: string; time: string; hospital: string; department: string }
export type AppointmentDocumentType = 'reservation_notice' | 'outpatient_guide' | 'prescription' | 'other'
export const documentTypes: Record<AppointmentDocumentType, string> = {
  reservation_notice: '진료 예약 안내문', outpatient_guide: '외래 진료 안내문', prescription: '처방전', other: '기타 병원 문서',
}
export const MAX_DOCUMENT_TEXT = 6000
export const sampleAppointmentDocument = `가상 예시 — 진료 예약 안내문
발행일: 2030년 4월 2일
병원명: 예시봄빛병원
진료과: 심장내과
예약 일시: 2030년 4월 16일 (화) 오후 2시 30분
수납일: 2030년 4월 2일`
export const emptyAppointmentFields = (): AppointmentFields => ({ day: '', time: '', hospital: '', department: '' })
export type AppointmentCandidate = { fields: AppointmentFields; excerpt: string }
export type ParsedAppointmentDocument = { candidates: AppointmentCandidate[]; documentType: AppointmentDocumentType }
type Key = 'visit' | 'day' | 'time' | 'hospital' | 'department' | 'ignore'
type Piece = { key: Key; text: string; lines: number[] }
const nextVisit = '(?:다음|차기)\\s*(?:외래(?:\\s*(?:진료|방문|내원))?|진료|방문|내원)'
const labels: [Key, string][] = [
  ['visit', `${nextVisit}\\s*(?:예약\\s*)?(?:일\\s*시|일\\s*정)|(?:외래\\s*|진료\\s*|내원\\s*|방문\\s*)?예약\\s*(?:일\\s*시|일\\s*정)`],
  ['day', `${nextVisit}\\s*(?:예약\\s*)?(?:일\\s*자|날짜|일)|(?:외래|진료|내원|방문)\\s*예약\\s*(?:일\\s*자|날짜|일)`],
  ['time', `(?:(?:(?:외래|진료|내원|방문)\\s*)?예약|${nextVisit}(?:\\s*예약)?)\\s*시\\s*간`],
  ['visit', `${nextVisit}(?:\\s*예약)?`],
  ['hospital', '병원\\s*(?:이름|명칭|명)?|의료\\s*기관\\s*(?:명칭|명)?|요양\\s*기관\\s*(?:명칭|명)?'],
  ['department', '(?:예약\\s*)?진료\\s*과(?:목|명)?|외래\\s*과|부서'],
  ['ignore', '(?:예약\\s*(?:접수|등록|신청|확정|취소)|영수증|수납|결제|청구|정산|발행|발급|작성|인쇄|출력|처방|조제|생년월|진료비|검사|채혈|촬영)\\s*(?:일\\s*시|일\\s*자|날짜|일|시\\s*간)|진료\\s*(?:일시|일자|시간)|예약\\s*(?:일\\s*자|날짜|일|번호)|환자(?:\\s*(?:성명|이름|등록번호|번호))?|성명|이름|생년월일|주민\\s*등록\\s*번호|등록\\s*번호|차트\\s*번호|전화\\s*(?:번호)?|연락처|주소|담당\\s*(?:의료진|의사)'],
]
const ignoreHeading = /^(?:[\[(]\s*)?(?:(?:진료비|검사비)\s*(?:계산서[·ㆍ ]*영수증|계산서|영수증|수납|청구|내역)|수납\s*(?:내역|확인서)|결제\s*(?:내역|확인서)|영수증|카드\s*전표|예약\s*(?:취소|대기|신청)\s*(?:안내|내역|확인서)?)(?:\s*[\])])?\s*:?$/
const inactiveSchedule = /취소|미정|미확정|확정\s*전|예약\s*(?:대기|요청|신청)|변경\s*(?:전|예정)|임시|가능\s*(?:일|시간)|예정\s*시간대/
const identityBits = /주민\s*등록|생년월일|(?:환자|차트|등록|예약|전화)\s*번호|연락처|담당\s*(?:의료진|의사)|환자\s*(?:명|이름|성명)|\d{5,}|\d{2,4}\s*[-‐–]\s*\d{3,4}|@|https?:\/\//i
export const hasPersonalDetails = (text: string) => identityBits.test(text.normalize('NFKC'))
const dateToken = /(?<!\d)(?:(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일|(\d{4})\s*([./-])\s*(\d{1,2})\s*\5\s*(\d{1,2}))(?!\d|[./-]\s*\d)/g
const timeToken = /(?<![\d:])(?:(오전|오후)\s*)?(\d{1,2})\s*(?::\s*(\d{2})(?!\d)|시(?:\s*(\d{1,2})\s*분)?)(?!\d|시)/g
const weekday = /\(\s*([월화수목금토일])\s*(?:요일)?\s*\)|([월화수목금토일])\s*요일/g
const looksScheduled = /\d{4}\s*[년./-]|\d{1,2}\s*(?:월|[./:-]\s*\d|시)|오[전후]/
const two = (part: number) => String(part).padStart(2, '0')
const startsWithTime = /^(?:\(\s*[월화수목금토일]\s*(?:요일)?\s*\)\s*)?(?:오[전후]\s*)?\d{1,2}\s*(?::|시)/
function calendarDay(y: string, m: string, d: string) {
  const [year, month, day] = [Number(y), Number(m), Number(d)]
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const last = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  return year > 0 && last && day > 0 && day <= last ? `${y}-${two(month)}-${two(day)}` : ''
}
function clock(meridiem: string | undefined, h: string, colonMinutes: string | undefined, koreanMinutes: string | undefined) {
  let hour = Number(h)
  const minute = Number(colonMinutes ?? koreanMinutes ?? '0')
  if (minute > 59 || hour > 23 || (meridiem && (hour < 1 || hour > 12))) return ''
  // Bare 1–12 시 without 오전/오후 is ambiguous; colon times are 24-hour notation.
  if (!meridiem && colonMinutes === undefined && hour >= 1 && hour <= 12) return ''
  if (meridiem) hour = hour % 12 + (meridiem === '오후' ? 12 : 0)
  return `${two(hour)}:${two(minute)}`
}
function dateAndTime(value: string): Pick<AppointmentFields, 'day' | 'time'> {
  const dates = [...value.matchAll(dateToken)]
  const rest = value.replace(dateToken, ' ')
  const times = [...rest.matchAll(timeToken)]
  const residue = rest.replace(timeToken, ' ').replace(weekday, '')
  if (/[^\s.,;|·/~–-]/.test(residue)) return { day: '', time: '' }
  const day = dates.length === 1 ? calendarDay(dates[0][1] ?? dates[0][4], dates[0][2] ?? dates[0][6], dates[0][3] ?? dates[0][7]) : ''
  const time = times.length === 1 ? clock(times[0][1], times[0][2], times[0][3], times[0][4]) : ''
  const statedWeekdays = [...rest.matchAll(weekday)].map(match => match[1] ?? match[2])
  const weekdayMatches = !day || statedWeekdays.every(value => '일월화수목금토'[new Date(`${day}T00:00:00Z`).getUTCDay()] === value)
  return { day: weekdayMatches ? day : '', time }
}
const labelScanner = new RegExp(labels.map(([key, pattern], i) =>
  `(?<${key}${i}>${pattern})(?=\\s*:|\\s|$|[\\d오\\]])`
).join('|'), 'g')
function readLine(text: string, row: number): Piece[] {
  const matches = [...text.matchAll(labelScanner)].filter(match => {
    const before = text.slice(0, match.index)
    const after = text.slice(match.index! + match[0].length)
    return /^\s*(?:(?:\d+[.)]|[·•*\-]|\[)\s*)?$/.test(before) || /[\s|;,]$/.test(before) && /^\s*:/.test(after)
  })
  return matches.map((match, i) => {
    const idx = Object.values(match.groups ?? {}).findIndex(value => value !== undefined)
    return {
      key: labels[idx][0], lines: [row],
      text: text.slice(match.index! + match[0].length, matches[i + 1]?.index ?? text.length).replace(/^\s*\]?\s*:?\s*/, '').replace(/[|;\s]+$/, '').trim(),
    }
  })
}
const uniqueValue = (values: string[]) => values.length > 0 && values.every(value => value !== '' && value === values[0]) ? values[0] : ''
function facility(text: string, key: 'hospital' | 'department') {
  const name = text.trim()
  const expected = key === 'hospital' ? /(?:병원|의원|의료원|의료센터|보건소|건강센터)$/ : /(?:과|센터|클리닉|치료실|진료실|외래)$/
  return name.length <= (key === 'hospital' ? 120 : 80) && /^[\p{L}][\p{L}\d .·()&-]*$/u.test(name) && expected.test(name) && !hasPersonalDetails(name) ? name : ''
}
function appointmentDocumentType(lines: string[]): AppointmentDocumentType {
  for (const line of lines.slice(0, 8)) {
    const heading = line.replace(/^가상\s*예시\s*[—–-]\s*/, '')
    if (/^(?:외래\s*|진료\s*)?예약\s*(?:안내문|안내서|확인서|안내|증)$/.test(heading)) return 'reservation_notice'
    if (/^외래\s*(?:진료\s*)?(?:안내문|안내서|안내)$/.test(heading)) return 'outpatient_guide'
    if (/^처방전(?:\s*\((?:환자|약국)\s*보관용\))?$/.test(heading)) return 'prescription'
  }
  return 'other'
}
export function parseAppointmentDocument(raw: string): ParsedAppointmentDocument {
  const candidates: AppointmentCandidate[] = []
  if (raw.length > MAX_DOCUMENT_TEXT) return { candidates, documentType: 'other' }
  const original = raw.split(/\r\n?|\n/)
  const lines = original.map(line => line.normalize('NFKC').trim())
  const documentType = appointmentDocumentType(lines)
  const sections: Piece[][] = [[]]
  let ignoredSection = false
  lines.forEach((line, row) => {
    const section = sections[sections.length - 1]
    if (!line) { if (section.length) sections.push([]); return }
    if (ignoreHeading.test(line)) { if (section.length) sections.push([]); ignoredSection = true; return }
    if (/^(?:다음\s*(?:방문|진료|내원)|(?:진료\s*|외래\s*)?예약)\s*(?:안내문|안내|확인서)$/.test(line)) {
      if (ignoredSection && section.length) sections.push([])
      ignoredSection = false
      return
    }
    if (ignoredSection) return
    const pieces = readLine(line, row)
    if (pieces.length) { section.push(...pieces); return }
    const prev = section[section.length - 1]
    if (prev && prev.lines[prev.lines.length - 1] === row - 1 && prev.lines.length < 3) {
      const isAppt = prev.key === 'visit' || prev.key === 'day' || prev.key === 'time'
      const parts = dateAndTime(prev.text)
      const continuesSchedule = isAppt && looksScheduled.test(line) &&
        (!prev.text ? /^[\d(오]/.test(line) : Boolean(parts.day && !parts.time && startsWithTime.test(line)))
      if (continuesSchedule ||
          (!prev.text && (prev.key === 'hospital' || prev.key === 'department') && facility(line, prev.key))) {
        prev.text = `${prev.text} ${line}`.trim(); prev.lines.push(row)
      }
    }
  })
  for (const section of sections) {
    const groups: Piece[][] = []
    for (const piece of section) {
      if (piece.key !== 'visit' && piece.key !== 'day' && piece.key !== 'time') continue
      if (piece.key !== 'time' && !looksScheduled.test(piece.text)) continue
      const current = groups[groups.length - 1]
      if (!current || ((piece.key === 'visit' || piece.key === 'day') && current.some(p => p.key === 'visit' || p.key === 'day'))) groups.push([piece])
      else current.push(piece)
    }
    for (const group of groups) {
      if (!group.some(piece => looksScheduled.test(piece.text)) || group.some(piece => inactiveSchedule.test(piece.text))) continue
      const rows = new Set(group.flatMap(piece => piece.lines))
      const terminal = Math.max(...rows) + 1
      if (/^(?:(?:예약\s*)?상태\s*:\s*)?(?:예약\s*)?(?:취소|미확정|대기|미정)(?:됨|입니다)?\s*[.!]?$/.test(lines[terminal] || '')) continue
      const metadata = section.filter(piece => (piece.key === 'hospital' || piece.key === 'department') && (groups.length === 1 || piece.lines.some(row => rows.has(row))))
      const parts = group.map(piece => ({ key: piece.key, includesTime: /오[전후]|\d\s*(?::|시)/.test(piece.text), ...dateAndTime(piece.text) }))
      const fields = {
        day: uniqueValue(parts.filter(part => part.key !== 'time').map(part => part.day)),
        time: uniqueValue(parts.filter(part => part.key === 'time' || part.includesTime).map(part => part.time)),
        hospital: uniqueValue(metadata.filter(piece => piece.key === 'hospital').map(piece => facility(piece.text, 'hospital'))),
        department: uniqueValue(metadata.filter(piece => piece.key === 'department').map(piece => facility(piece.text, 'department'))),
      }
      const excerpt = [...new Set([...group, ...metadata].flatMap(piece => piece.lines))].sort((a, b) => a - b).map(row => original[row]).join('\n')
      candidates.push({ fields, excerpt })
    }
  }
  return { candidates, documentType }
}
const comparable = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
export function sameAppointment(fields: AppointmentFields, row: { day: string; time: string; detail: string; title: string }) {
  return fields.day === row.day && (fields.time === row.time || `${fields.time}:00` === row.time) &&
    comparable(fields.hospital) === comparable(row.detail) && comparable(fields.department) === comparable(row.title)
}
