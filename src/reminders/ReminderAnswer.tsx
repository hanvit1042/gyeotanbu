import {useEffect,useState} from 'react'
import Icon from '../components/Icon'
import {dateLabel,request,type Entry} from '../lib/care'
import {trialChoices,type TrialChoice} from './ReminderTrial'
import './reminders.css'

export type Occurrence = {day:string;rxId:number}
type Opened = {rx:Entry;answer:Entry|null}

/** One real occurrence. A saved answer is shown and never overwritten here. */
export function ReminderAnswer({occurrence,onAnswered,close}:{occurrence:Occurrence;onAnswered:()=>void;close:()=>void}) {
  const {day,rxId}=occurrence
  const [data,setData]=useState<Opened>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const message=(e:unknown)=>e instanceof Error?e.message:'연결을 확인하고 다시 눌러 주세요.'
  useEffect(()=>{
    let live=true
    setData(undefined);setError('')
    request<Opened>('reminders/open','POST',{day,rxId}).then(d=>{if(live)setData(d)}).catch(e=>{if(live)setError(message(e))})
    return ()=>{live=false}
  },[day,rxId])
  async function answer(value:TrialChoice) {
    setBusy(true);setError('')
    try {
      const res=await request<{answer:Entry;already:boolean}>('reminders/answer','POST',{day,rxId,value})
      setData(d=>d&&{...d,answer:res.answer})
      onAnswered()
    } catch(e) {setError(message(e))}
    finally {setBusy(false)}
  }
  const saved=data&&trialChoices.find(c=>c.value===data.answer?.value)
  return <section className="rm-card rm-answer" aria-label="복약 확인">
    <p className="rm-overline">{dateLabel(day)}</p>
    <h2>{data?data.rx.title.startsWith(data.rx.value)?data.rx.title:`${data.rx.value} · ${data.rx.title}`:'복약 확인'}</h2>
    {!data&&!error&&<p role="status">불러오는 중…</p>}
    {data&&(saved?<p className="rm-saved" role="status"><Icon name="check" size={22}/>‘{saved.value}’로 기록돼 있어요.</p>:
      <div className="rm-choices" role="group" aria-label="복약 응답">
        {trialChoices.map(c=><button key={c.value} type="button" className={`rm-choice is-${c.tone}`} disabled={busy} onClick={()=>void answer(c.value)}>
          <span className="rm-choice-icon"><Icon name={c.icon} size={24}/></span>{c.value}</button>)}
      </div>)}
    {data&&<p className="rm-hint">{saved?'바꾸려면 복약 시간표에서 수정해 주세요.':'기록만 하는 버튼이에요. 약을 더 드시라는 뜻이 아니에요.'}</p>}
    {error&&<p className="rm-error" role="alert">{error}</p>}
    <button type="button" className="rm-secondary" onClick={close}>닫기</button>
  </section>
}
