import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
// Run the pure parser without a browser, network, or patient documents.
const source = await readFile(new URL('../src/treatment/documentParser.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
})
const { parseAppointmentDocument, sameAppointment, sampleAppointmentDocument, MAX_DOCUMENT_TEXT, hasPersonalDetails } =
  await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const parse = text => parseAppointmentDocument(text)
const fields = text => parse(text).candidates[0]?.fields
test('가상 안내문에서 진료 일시, 병원, 진료과만 찾고 원문 발췌를 유지한다', () => {
  const result = parse(sampleAppointmentDocument)
  assert.equal(result.documentType, 'reservation_notice')
  assert.equal(result.candidates.length, 1)
  assert.deepEqual(result.candidates[0].fields, {
    day: '2030-04-16', time: '14:30', hospital: '예시봄빛병원', department: '심장내과',
  })
  assert.match(result.candidates[0].excerpt, /예약 일시: 2030년 4월 16일 \(화\) 오후 2시 30분/)
  assert.doesNotMatch(result.candidates[0].excerpt, /발행일|수납일/)
})
test('예약 라벨 없는 진료일·수납일·인쇄일·처방일은 가져오지 않는다', () => {
  const text = '처방전 (환자보관용)\n진료일자: 2030-04-02\n인쇄 일시: 2030.04.02 10:00\n조제일: 2030년 4월 3일\n수납 일시: 2030/4/3 12:00\n예약 등록일: 2030-04-02\n예약 일자: 2030-04-02'
  assert.deepEqual(parse(text), { documentType: 'prescription', candidates: [] })
  assert.equal(parse('진료비 계산서·영수증\n예약일시: 2030-04-02 10:00').candidates.length, 0)
})
test('분리된 라벨과 OCR 줄바꿈, 전각 숫자와 콜론을 읽는다', () => {
  const text = '외래 진료 안내문\n의료기관명: 예시별빛의원\n진료과목: 내과\n다음 방문 날짜：\n２０３２．２．２９\n다음 방문 시간: 오전 12:30'
  const result = parse(text)
  assert.equal(result.documentType, 'outpatient_guide')
  assert.deepEqual(result.candidates[0].fields, {
    day: '2032-02-29', time: '00:30', hospital: '예시별빛의원', department: '내과',
  })
  assert.match(result.candidates[0].excerpt, /２０３２．２．２９/)
  assert.equal(fields('예약일시 2030/4/16\n오후 12시').time, '12:00')
  assert.equal(fields('다음 외래 예약일: 2030-04-16\n다음 외래 예약 시간: 오후 2시').time, '14:00')
})
test('같은 줄에 나란히 붙은 라벨을 읽되 개인정보 라벨은 필드에 넣지 않는다', () => {
  const text = '예약일시: 2030/4/16 16:10 | 병원명: 예시봄빛병원 | 진료과: 순환기내과 | 환자번호: 987654321'
  assert.deepEqual(fields(text), { day: '2030-04-16', time: '16:10', hospital: '예시봄빛병원', department: '순환기내과' })
  assert.equal(fields('진료과: 심장내과 환자번호 987654321\n예약일시: 2030-04-16 10:00').department, '')
  assert.equal(hasPersonalDetails('예시병원 010-1234-5678'), true)
})
test('숫자를 추정하지 않고 잘못되거나 암묵적인 날짜와 시간은 비운다', () => {
  assert.equal(fields('예약일시: 2030년 2월 29일 14:20').day, '')
  assert.equal(fields('예약일시: 2030-04-31 14:20').day, '')
  assert.equal(fields('예약일시: 4월 16일 14:20').day, '')
  assert.equal(fields('예약일시: 2030-04-16 오후 13:20').time, '')
  assert.equal(fields('예약일시: 2030-04-16 14:95').time, '')
  assert.equal(fields('예약일시: 2030-04-16 3시').time, '')
  assert.equal(fields('예약일시: 2030-04-16 오후 3:2').time, '')
  assert.equal(fields('예약일시: 2030-04-16 08:20\n예약 시간: 12:90').time, '')
  assert.equal(fields('예약일시: 2030-04-16 08:20\n예약 시간: 흐릿함').time, '')
  assert.equal(fields('예약일시: 2030-04-16 (월) 14:20').day, '')
})
test('두 예약은 섞지 않고 후보로 보여주며 같은 항목의 충돌은 비운다', () => {
  const result = parse('병원명: 예시봄빛병원\n예약일시: 2030-04-16 09:20\n예약일시: 2030-04-17 10:40')
  assert.deepEqual(result.candidates.map(row => row.fields.day), ['2030-04-16', '2030-04-17'])
  assert.deepEqual(result.candidates.map(row => row.fields.hospital), ['', ''])
  assert.equal(fields('예약일시: 2030-04-16 09:20 / 10:40').time, '')
  assert.equal(fields('예약일시: 2030-04-16 09:20\n병원명: 예시봄빛병원\n병원명: 예시달빛병원').hospital, '')
  assert.equal(fields('예약일시: 2030-04-16 또는 2030-04-17').day, '')
  assert.deepEqual(parse('예약일시: 2030-04-16 09:20\n\n예약일시: 2030-04-17 10:40').candidates.map(row => row.fields.time), ['09:20', '10:40'])
})
test('취소나 미정 일정을 가져오지 않는다', () => {
  assert.equal(parse('예약 일시: 2030-04-16 10:00 (취소)').candidates.length, 0)
  assert.equal(parse('예약 일시: 2030-04-16 10:00\n예약 상태: 취소').candidates.length, 0)
  assert.equal(parse('예약 대기 안내\n예약 일시: 2030-04-16 10:00').candidates.length, 0)
})
test('길이 제한으로 잘라서 불완전한 내용을 인식하지 않는다', () => {
  assert.equal(parse(sampleAppointmentDocument + ' '.repeat(MAX_DOCUMENT_TEXT)).candidates.length, 0)
})
test('날짜·시간·병원·진료과가 전부 같은 일정만 중복으로 판단한다', () => {
  const selected = fields(sampleAppointmentDocument)
  const row = { day: '2030-04-16', time: '14:30:00', detail: ' 예시봄빛병원 ', title: '심장내과' }
  assert.equal(sameAppointment(selected, row), true)
  assert.equal(sameAppointment(selected, { ...row, title: '내과' }), false)
  assert.equal(sameAppointment(selected, { ...row, time: '14:30:30' }), false)
})
