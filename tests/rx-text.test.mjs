import {readFile} from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
const input=await readFile(new URL('../src/treatment/rxText.ts',import.meta.url),'utf8')
const {outputText}=ts.transpileModule(input,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}})
const {parseRxText}=await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
test('하나의 약에서 확인한 항목만 옮김',()=>{
  const result=parseRxText('약품명: 가상 확인 정제\n1회량: 1/2정\n복용 시간: 아침\n병원명: 가상 기관')
  assert.equal(result.error,'');assert.equal(result.data.dose,'1/2정');assert.equal(result.data.period,'아침')
})
test('여러 품목·상충 용량·횟수는 합치지 않음',()=>{
  assert.ok(parseRxText('약품명: 가상 A\n약품명: 가상 B').error)
  const {data}=parseRxText('약품명: 가상 B\n1회량: 1정\n1회량: 2정\n복용 시간: 하루 3회')
  assert.equal(data.dose,'');assert.equal(data.period,'')
})
