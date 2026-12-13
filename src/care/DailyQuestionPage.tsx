import {useEffect,useId,useRef,useState} from 'react'
import Icon from '../components/Icon'
import {draft,latest,today,dateLabel,type CareProps,type Entry} from '../lib/care'
import {chooseQuestion,type DailyQuestion} from '../lib/dailyQuestion'
import {useFamily} from '../lib/family'
import {sampleEntry} from '../records/common'
import {DailyQuestionBasis} from './DailyQuestionBasis'
import './easy.css'
const choices=[['네','check','usual'],['아니요','close','no'],['잘 모르겠어요','info','unsure']] as const
type Answer=typeof choices[number][0]|'미응답'
type CardProps=Pick<CareProps,'entries'|'save'|'notify'> & {elder?:boolean;inline?:boolean}
const inputLabel=(elder:boolean)=>elder?'직접 기록':'보호자 대리 기록'
function savedQuestion(entry:Entry):DailyQuestion {
  return {id:entry.meta.ruleId||'',text:entry.title,basis:entry.meta.basis==='drug'?'drug':'condition',
    reason:entry.meta.reason||'',source:entry.meta.sourceLabel||'',sourceUrl:entry.meta.sourceUrl||'',
    checkedAt:entry.meta.checkedAt||'',example:sampleEntry(entry)}
}
export function DailyQuestionCard({entries,save,notify,elder=false,inline=false}:CardProps) {
  const day=today()
  return <QuestionCard key={`${day}:${elder}`} day={day} entries={entries} save={save} notify={notify} elder={elder} inline={inline}/>
}
function QuestionCard({entries,save,notify,elder=false,inline=false,day}:CardProps & {day:string}) {
  const family=useFamily()
  const allowed=elder||(family.consent&&family.shared.includes('dailyAnswer'))
  const visibleEntries=elder?entries:entries.filter(entry=>family.shared.includes(entry.kind))
  const showPrescription=elder||family.shared.includes('prescription')
  const answers=latest(visibleEntries.filter(entry=>entry.kind==='dailyAnswer'&&entry.day===day))
  const actual=answers.find(entry=>!sampleEntry(entry))
  const sample=answers.find(sampleEntry)
  const picked=allowed&&!actual?chooseQuestion(visibleEntries,family,day):null
  const existing=actual||(picked&&!picked.example?undefined:sample)
  const [local,setLocal]=useState<{question:DailyQuestion;answer:Answer;author:string}|null>(null)
  const [editingId,setEditingId]=useState<number|null>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const lock=useRef(false)
  const headingId=useId()
  const heading=useRef<HTMLHeadingElement>(null)
  const editButton=useRef<HTMLButtonElement>(null)
  const pendingLocal=!picked||local?.question.example===picked.example?local:null
  const question=existing?savedQuestion(existing):pendingLocal?.question??picked
  const response=existing?.value??pendingLocal?.answer
  const editing=existing!==undefined&&editingId===existing.id
  const filled=Boolean(response)&&!editing
  const focusKey=inline&&(!allowed||!question)?'':editing?'edit':filled?'saved':'ask'
  useEffect(()=>{if(focusKey)heading.current?.focus()},[focusKey])
  async function write(answer:Answer) {
    if(!allowed||!question||lock.current||(response&&!editing))return
    if(today()!==day){setError('날짜가 바뀌었어요. 화면을 다시 열어 오늘의 질문을 확인해 주세요.');return}
    const author=elder?family.relation:family.caregiver
    lock.current=true;setBusy(true);setError('')
    try {
      const meta=existing?{...existing.meta,input:inputLabel(elder)}:{source:question.example?'sample':'actual',
        ruleId:question.id,basis:question.basis,reason:question.reason,sourceLabel:question.source,
        sourceUrl:question.sourceUrl,checkedAt:question.checkedAt,input:inputLabel(elder)}
      await save(draft('dailyAnswer',{day,title:question.text,value:answer,author,meta}),existing?.id)
      setLocal({question,answer,author});setEditingId(null)
      notify(answer==='미응답'?'미응답으로 저장했어요.':'오늘의 질문 응답을 저장했어요.')
    } catch {setError('저장하지 못했어요. 이미 남긴 응답이 있는지 확인하거나 잠시 후 다시 시도해 주세요.')}
    finally {lock.current=false;setBusy(false)}
  }
  if(inline&&(!allowed||!question))return null
  const Heading=inline?'h2':'h1'
  return <section className={'daily-question-card '+(inline?'is-inline':'checkin-panel')} aria-labelledby={headingId}>
    <div className="daily-question-meta"><span className="daily-question-label"><Icon name="clipboard" size={17}/>오늘의 질문</span>
      {question?.example&&<span className="daily-question-example">시연 예시</span>}
      <span className="daily-question-date">{dateLabel(day)}</span></div>
    {!allowed?<><Heading id={headingId} ref={heading} tabIndex={-1}>생활 질문 응답이 공유되지 않았어요</Heading><p className="daily-question-note">어르신 모드에서 기록할 수 있어요. 보호자 확인은 가족 및 공유 설정을 확인해 주세요.</p></>:
      !question?<><Heading id={headingId} ref={heading} tabIndex={-1}>오늘은 추가 질문이 없어요</Heading><p className="daily-question-note">질문을 고를 근거가 있을 때만 보여 드려요. 기록이 없는 날의 상태는 알 수 없어요.</p></>:
      <><Heading id={headingId} ref={heading} tabIndex={-1}>{question.text}</Heading>
        {question.example&&<p className="daily-question-note">가상 사례예요. 선택한 답은 시연 기록에만 저장돼요.</p>}
        {filled?<div className="daily-question-result">
          <div className="daily-question-answer"><Icon name={response==='미응답'?'clock':'check'} size={21}/><div>
            <strong>{response==='미응답'?'건너뛰었어요 · 미응답':`남긴 응답: ${response}`}</strong>
            <small>{existing?.author??pendingLocal?.author}{existing?(existing.meta.input?` · ${existing.meta.input}`:''):` · ${inputLabel(elder)}`}</small></div></div>
          {existing&&<button className="easy-secondary" type="button" ref={editButton} onClick={()=>{setEditingId(existing.id);setError('')}}><Icon name="edit" size={17}/>{response==='미응답'?'응답 남기기':'응답 수정하기'}</button>}
        </div>:<>
          <p className="daily-question-note">{elder?'가장 가까운 답을 하나 눌러 주세요.':'어르신에게 직접 들은 답만 대신 남겨 주세요.'}{editing&&` 이전 기록: ${response}.`}</p>
          <div className="mood-list daily-question-choices" role="group" aria-label="오늘의 질문 응답">
            {choices.map(([label,icon,tone])=><button key={label} type="button" className={`mood-choice ${tone}`} disabled={busy} onClick={()=>void write(label)}>
              <span><Icon name={icon} size={22}/></span>{label}<Icon name="chevron" size={18}/></button>)}
          </div>
          <div className="daily-question-actions"><button type="button" className="easy-secondary" disabled={busy} onClick={()=>void write('미응답')}>건너뛰기</button>
            {editing&&<button type="button" className="easy-secondary" disabled={busy} onClick={()=>{setEditingId(null);setError('');requestAnimationFrame(()=>editButton.current?.focus())}}>수정 취소</button>}
            {!editing&&<small>건너뛰면 ‘미응답’으로 남아요.</small>}
          </div>
        </>}
        {!elder&&<DailyQuestionBasis basis={question.basis} reason={question.reason} sourceLabel={question.source}
          sourceUrl={question.sourceUrl} checkedAt={question.checkedAt} ruleId={question.id} example={question.example} showPrescription={showPrescription}/>}
        {elder&&(!family.consent||!family.shared.includes('dailyAnswer'))&&<p className="daily-question-note">이 응답은 보호자에게 공유되지 않아요.</p>}
      </>}
    {busy&&<p className="daily-question-note" role="status">응답을 저장하고 있어요…</p>}
    {error&&<p className="form-error" role="alert">{error}</p>}
  </section>
}
export function DailyQuestionPage({navigate,elder=false,...props}:CareProps & {elder?:boolean}) {
  return <div className="easy-page checkin-page daily-question-page">
    <button className="return-link daily-home-link" type="button" onClick={()=>navigate(elder?'elder':'home')}>
      <Icon name="back" size={17}/>{elder?'어르신 홈':'보호자 홈'}</button>
    <DailyQuestionCard {...props} elder={elder}/>
    <div className="easy-urgent"><Icon name="info" size={17}/><p>일상을 기록하는 질문이에요. 약 때문인지 판단하거나 복약 변경을 권하지 않아요.</p></div>
  </div>
}
