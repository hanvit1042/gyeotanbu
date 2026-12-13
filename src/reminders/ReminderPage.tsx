import {useCallback,useEffect,useState} from 'react'
import Icon from '../components/Icon'
import {request,timeLabel,today,type CareProps,type Entry} from '../lib/care'
import {sampleEntry} from '../records/common'
import {periods,scheduledOn} from '../treatment/medicationModel'
import {ReminderAnswer} from './ReminderAnswer'
import {ReminderTrial} from './ReminderTrial'
import {CalendarFallback} from './CalendarFallback'
import './reminderEntry.css'
import './reminders.css'

type Setting={rxId:number;time:string;zone:string}
const defaults:Record<string,string>={'아침':'08:00','점심':'12:30','저녁':'18:30','취침 전':'21:30'}
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Seoul'
const changed=()=>window.dispatchEvent(new Event('care-reminder-change'))

export function ReminderPage({entries,navigate,notify,refresh,demo}:CareProps&{refresh:()=>Promise<void>;demo:boolean}) {
  const [saved,setSaved]=useState<Setting|null>()
  const [rxId,setRxId]=useState<number>()
  const [time,setTime]=useState('08:00')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [answering,setAnswering]=useState(false)
  const list=entries.filter(r=>r.kind==='prescription'&&(demo?r.meta.source==='sample':!sampleEntry(r))&&
    periods.some(p=>p.name===r.value)&&scheduledOn(r,today()))
  const picked=list.find(r=>r.id===rxId)
  const message=(e:unknown)=>e instanceof Error?e.message:'연결을 확인하고 다시 시도해 주세요.'
  const load=useCallback(async()=>{
    setError('')
    try {
      const {setting}=await request<{setting:Setting|null}>('reminders')
      setSaved(setting)
      if(setting){setRxId(setting.rxId);setTime(setting.time)}
    } catch(e) {setError(message(e))}
  },[])
  useEffect(()=>{void load()},[load])
  function pick(r:Entry){setRxId(r.id);setTime(defaults[r.value]||'08:00')}
  async function store(method:'PUT'|'DELETE') {
    setBusy(true);setError('')
    try {
      if(method==='PUT'){
        const res=await request<{setting:Setting}>('reminders','PUT',{rxId,time,zone})
        setSaved(res.setting);notify('복약 알림을 저장했어요.')
      }else{
        await request('reminders','DELETE');setSaved(null);notify('복약 알림을 껐어요.')
      }
      setAnswering(false);changed()
    } catch(e) {setError(message(e))}
    finally {setBusy(false)}
  }
  const active=saved&&list.find(r=>r.id===saved.rxId)
  return <div className="rm-page">
    <button type="button" className="return-link" onClick={()=>navigate('elder')}><Icon name="back" size={16}/>어르신 홈</button>
    <h1>이 휴대폰의 복약 알림</h1>
    <p className="rm-lead">약봉투 하나와 시각을 정하면, 그 시각 이후 <b>앱을 열었을 때</b> 하루 한 번 알려드려요.</p>
    <p className="rm-warn"><Icon name="info" size={18}/>앱을 닫아 두면 휴대폰이 울리지 않아요.</p>
    {saved&&<p className="rm-state" role="status"><Icon name="bell" size={20}/>
      {active?`알림 켜짐 · 매일 ${timeLabel(saved.time)} · ${active.title}`:'설정한 약봉투가 바뀌었어요. 다시 골라 주세요.'}</p>}
    {saved&&active&&!answering&&<button type="button" className="rm-secondary" onClick={()=>setAnswering(true)}>오늘 복약 지금 확인하기</button>}
    {saved&&active&&answering&&<ReminderAnswer occurrence={{day:today(),rxId:saved.rxId}} close={()=>setAnswering(false)}
      onAnswered={()=>{changed();void refresh()}}/>}
    <section className="rm-card">
      <h2>1. 약봉투 고르기</h2>
      {!list.length&&<p className="rm-hint">알림을 설정할 약봉투가 없어요. 복약 관리에서 처방을 먼저 등록해 주세요.</p>}
      <div className="rm-rx-list">{list.map(r=><button key={r.id} type="button" className="rm-rx" aria-pressed={r.id===rxId} onClick={()=>pick(r)}>
        <span><strong>{r.title.startsWith(r.value)?r.title:`${r.value} · ${r.title}`}</strong><small>{r.detail}</small></span>{r.id===rxId&&<Icon name="check" size={22}/>}</button>)}</div>
      {!list.length&&<button type="button" className="rm-secondary" onClick={()=>navigate('rxmanage')}>처방 등록하러 가기</button>}
      <h2>2. 알림 시각</h2>
      <input className="rm-time" type="time" aria-label="알림 시각" value={time} onChange={e=>setTime(e.target.value)}/>
      <button type="button" className="rm-primary" disabled={busy||saved===undefined||!picked||!time} onClick={()=>void store('PUT')}>
        {busy?'저장 중…':saved?'알림 변경 저장':'알림 켜기'}</button>
      {saved&&<button type="button" className="rm-secondary" disabled={busy} onClick={()=>void store('DELETE')}>알림 끄기</button>}
      <p className="rm-hint">알림은 가족마다 한 개예요. 다른 휴대폰에서 저장하면 그 휴대폰으로 옮겨져요.</p>
      {error&&<p className="rm-error" role="alert">{error} <button type="button" onClick={()=>void load()}>다시 불러오기</button></p>}
    </section>
    <ReminderTrial time={time||'08:00'} zone={zone} rxTitle={picked?.title||''}/>
    <CalendarFallback time={saved?.time||time||'08:00'}/>
  </div>
}
