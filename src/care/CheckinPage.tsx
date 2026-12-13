import {useState} from 'react'
import {draft,today,latest,timeLabel,type CareProps} from '../lib/care'
import {useFamily} from '../lib/family'
import Icon from '../components/Icon'
import {sampleEntry} from '../records/common'
import {DailyQuestionCard} from './DailyQuestionPage'
import './easy.css'
const moods=[['평소와 같아요','smile','usual'],['불편해요','activity','uneasy'],['잘 모르겠어요','info','unsure']]
export function CheckinPage({entries,save,navigate,notify,elder=false}:CareProps&{elder?:boolean}) {
  const f=useFamily()
  const [stage,setStage]=useState<'mood'|'symptoms'|'done'>('mood')
  const [selected,setSelected]=useState('')
  const [symptom,setSymptom]=useState('')
  const [err,setErr]=useState('')
  const [busy,setBusy]=useState(false)
  const previous=latest(entries.filter(r=>r.kind==='checkin'&&r.day===today()&&!sampleEntry(r)))[0]
  const [extra,setExtra]=useState('')
  const [adding,setAdding]=useState(false)
  const back=()=>navigate(elder?'elder':'home')
  const author=elder?f.relation:f.caregiver
  async function record(value:string,detail='') {
    if(busy)return
    setBusy(true);setErr('')
    try{
      await save(draft('checkin',{title:'오늘의 안부',value,detail,author,
        meta:{source:'actual',input:elder?'직접 기록':'보호자 대리 기록'}}),previous?.id)
      setSelected(value);setSymptom(detail);setStage('done');setAdding(false);notify('안부 기록을 저장했어요.')
    }catch{setErr('저장하지 못했어요. 다시 눌러 주세요.')}finally{setBusy(false)}
  }
  async function choose(v:string){
    setErr('')
    if(v==='불편해요'){setSelected(v);setStage('symptoms');return}
    await record(v)
  }
  return <section className="easy-page checkin-page"><button className="return-link" onClick={back}>
    <Icon name="back" size={17}/>{elder?'어르신 홈':'보호자 홈'}</button>
    <div className="checkin-panel"><div className="checkin-top"><span className="hero-badge"><Icon name="heart" size={15}/>오늘의 안부 기록</span>
      <span className="easy-source">{elder?'어르신 직접 입력':'보호자 대리 기록'}</span></div>
      {stage==='done'?<div className="checkin-success"><span className="saved-check"><Icon name="check" size={32}/></span>
        <h1>안부를 남겼어요</h1><p>오늘의 응답은 <strong>‘{selected}’</strong>예요.</p>
        {symptom&&<div className="saved-observation">{symptom}</div>}
        <DailyQuestionCard entries={entries} save={save} notify={notify} elder={elder} inline/>
        <div className="success-actions"><button className="easy-primary" onClick={back}>홈으로 돌아가기<Icon name="arrow" size={20}/></button>
          <button className="easy-secondary" onClick={()=>setStage('mood')}>응답 수정하기</button></div>
        {!adding?<button className="return-link" onClick={()=>{setAdding(true);setExtra('')}}><Icon name="plus" size={16}/>추가 메모 남기기</button>:
          <form className="extra-form" onSubmit={e=>{e.preventDefault();if(!extra.trim())return;void record(selected,[symptom,extra.trim()].filter(Boolean).join(' · '))}}>
            <label>추가로 전하고 싶은 말<textarea autoFocus rows={3} maxLength={300} value={extra} onChange={e=>setExtra(e.target.value)} placeholder="언제, 무엇을 하다가 느끼셨나요?"/></label>
            <div><button type="button" className="secondary-btn" onClick={()=>setAdding(false)}>취소</button>
              <button className="primary-btn" disabled={busy||!extra.trim()}>메모 저장</button></div></form>}
      </div>:<><span className="step-overline">{stage==='mood'?'첫 번째 질문':'한 가지만 골라주세요'}</span>
        <h1>{stage==='mood'?'오늘 몸은 어떠세요?':'어디가 불편하세요?'}</h1>
        <p className="easy-subtitle">{stage==='mood'?'지금의 느낌과 가장 가까운 답을 눌러 주세요.':'평소와 다르게 느낀 점을 누르면 저장돼요.'}</p>
        {stage==='mood'?<div className="mood-list">{moods.map(([v,icon,cls])=><button className={'mood-choice '+cls} key={v}
          onClick={()=>void choose(v)} disabled={busy}><span><Icon name={icon} size={25}/></span>{v}<Icon name="chevron" size={19}/></button>)}</div>:
          <><div className="symptom-list">{[...f.questions,'다른 불편함','말하기 어려워요'].map(q=>
            <button key={q} disabled={busy} onClick={()=>void record('불편해요',q)}>{q}<Icon name="plus" size={17}/></button>)}</div>
            <button className="return-link" onClick={()=>setStage('mood')}><Icon name="back" size={16}/>이전 질문</button></>}
        {previous&&<div className="previous-check"><Icon name="clock" size={16}/><span>오늘 {timeLabel(previous.time)}에 ‘{previous.value}’로 기록했어요. 새 응답으로 수정해요.</span></div>}
      </>}
      {busy&&<p className="form-hint" role="status">기록을 저장하고 있어요…</p>}
      {err&&<p className="form-error" role="alert">{err}</p>}
    </div><div className="easy-urgent"><Icon name="phone" size={17}/><p>갑자기 심하게 숨이 차거나 의식이 흐려지면 <a href="tel:119">119에 전화</a>하세요.</p></div>
  </section>
}
