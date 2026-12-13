import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'

// Compile just the pure selection function. No browser, network, or patient data.
const input = await readFile(new URL('../src/lib/dailyQuestion.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(input, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
})
const { chooseQuestion } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const day = '2026-01-15'
const noDx = { heartFailureMode: 'off', diagnosis: '심부전 의심', questions: ['숨참'] }
const hf = { ...noDx, heartFailureMode: 'confirmed', conditionCheckedOn: '2026-01-10' }
const rx = {
  kind: 'prescription', id: 1, day: '2026-01-01', meta: {
    productId: 'TEST-A', productName: '테스트 품목', identified: 'true', active: 'true',
    evidenceMode: 'official', source: 'actual', sourceLabel: '테스트 자료', sourceUrl: 'https://example.invalid/label',
    checkedAt: '2026-01-13', ruleBasis: '테스트 근거', ruleId: 'diuretic.dizziness.v1', changedOn: '2026-01-13',
  },
}
const modify = meta => ({ ...rx, meta: { ...rx.meta, ...meta } })
test('확인된 질환만 있으면 생활 질문을 고른다', () => {
  assert.equal(chooseQuestion([], hf, day).id, 'hf.breath.v1')
  assert.equal(chooseQuestion([], noDx, day), null)
  assert.equal(chooseQuestion([], { ...noDx, diagnosis: '심부전' }, day), null)
})
test('최근 질문 기록에 따라 숨참과 붓기를 번갈아 묻는다', () => {
  const history = [{ kind: 'dailyAnswer', day: '2026-01-11', meta: { source: 'actual', ruleId: 'hf.breath.v1' } }]
  assert.equal(chooseQuestion(history, hf, day).id, 'hf.shoes.v1')
})
test('질환이 없더라도 확인된 품목만으로 관찰 질문을 선택하되 질환은 만들지 않는다', () => {
  const original = JSON.stringify(noDx)
  assert.equal(chooseQuestion([rx], noDx, day).basis, 'drug')
  assert.equal(JSON.stringify(noDx), original)
})
test('적응증/약 이름의 유사성만으로 미확인 품목에 규칙을 붙이지 않는다', () => {
  for (const patch of [{ identified: 'false' }, { ruleId: '' }, { ruleBasis: '' }, { productId: '' },
    { productName: '' }, { checkedAt: '' }, { evidenceMode: 'unknown' }]) {
    assert.equal(chooseQuestion([modify(patch)], noDx, day), null)
  }
})
test('공공자료 미조회 시 약 기반만 보류한다', () => {
  const offline = modify({ sourceLabel: '', ruleId: '', identified: 'false' })
  assert.equal(chooseQuestion([offline], noDx, day), null)
  assert.equal(chooseQuestion([offline], hf, day).basis, 'condition')
})
test('시작·변경일이 최근일 때만 확인 질환보다 우선한다', () => {
  assert.equal(chooseQuestion([rx], hf, day).basis, 'drug')
  assert.equal(chooseQuestion([modify({ changedOn: '' })], hf, day).basis, 'condition')
  assert.equal(chooseQuestion([modify({ changedOn: '2026-01-08' })], hf, day).basis, 'condition')
})
test('처방 종료, 미래 시작 또는 아직 확인 전이면 약 질문을 고르지 않는다', () => {
  for (const patch of [{ active: 'false' }, { endDay: day }, { changedOn: '2026-01-16' }, { checkedAt: '2026-01-16' }]) {
    assert.equal(chooseQuestion([modify(patch)], noDx, day), null)
  }
})
test('시연 처방은 명시적 예시 질문만 만들며 실제 규칙보다 우선하지 않는다', () => {
  const example = modify({ source: 'sample', evidenceMode: 'example' })
  assert.equal(chooseQuestion([example], noDx, day).example, true)
  assert.equal(chooseQuestion([example], hf, day).basis, 'condition')
  assert.equal(chooseQuestion([modify({ source: 'sample' })], noDx, day), null)
})
test('질환·처방이 바뀌어도 오늘 저장한 응답과 질문 근거는 바뀌지 않는다', () => {
  const record = { kind: 'dailyAnswer', day, title: '기록할 때의 질문', value: '미응답',
    meta: { source: 'actual', basis: 'condition', ruleId: 'hf.shoes.v1', reason: '이전 근거', sourceLabel: '가족 설정' } }
  const picked = chooseQuestion([rx, record], noDx, day)
  assert.equal(picked.text, record.title)
  assert.equal(picked.reason, '이전 근거')
})
