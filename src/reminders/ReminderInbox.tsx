import {useCallback,useEffect,useState} from 'react'
import Icon from '../components/Icon'
import {request} from '../lib/care'
import {ReminderAnswer,type Occurrence} from './ReminderAnswer'
import './reminders.css'

/** Foreground only: asks the server while the app is visible. */
export function ReminderInbox({onAnswered}:{onAnswered:()=>void}) {
  const [notice,setNotice]=useState<Occurrence|null>(null)
  const [open,setOpen]=useState<Occurrence>()
  const [error,setError]=useState('')
  const check=useCallback(async()=>{
    if(document.hidden)return
    try {setNotice((await request<{notice:Occurrence|null}>('reminders/check','POST')).notice)}
    catch {/* The next check retries; the care screen shows connection errors. */}
  },[])
  useEffect(()=>{
    void check()
    const id=window.setInterval(()=>void check(),30000)
    const visible=()=>void check()
    document.addEventListener('visibilitychange',visible)
    window.addEventListener('care-reminder-change',visible)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',visible)
      window.removeEventListener('care-reminder-change',visible)}
  },[check])
  async function dismiss(item:Occurrence) {
    setError('')
    try {await request('reminders/dismiss','POST',item);setNotice(null)}
    catch(e) {setError(e instanceof Error?e.message:'다시 눌러 주세요.')}
  }
  if(open)return <ReminderAnswer occurrence={open} onAnswered={()=>{setNotice(null);onAnswered()}}
    close={()=>{setOpen(undefined);void check()}}/>
  if(!notice)return null
  return <section className="rm-banner" role="alert">
    <span className="rm-banner-icon"><Icon name="bell" size={24}/></span>
    <strong>복약 기록을 확인해 주세요</strong>
    <div><button type="button" className="rm-primary" onClick={()=>setOpen(notice)}>지금 답하기</button>
      <button type="button" className="rm-secondary" onClick={()=>void dismiss(notice)}>오늘은 닫기</button></div>
    {error&&<p className="rm-error">{error}</p>}
  </section>
}
