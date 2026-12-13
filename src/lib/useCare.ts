import {useCallback,useEffect,useRef,useState} from 'react'
import {type Draft,type Entry,request} from './care'
import {type Family,defaultFamily} from './family'
const pages=['home','history','meds','appointments','notes','elder','checkin','daily','measure','summary','settings','documents','reminders']
const elderRoutes=['elder','reminders']
const route=()=>pages.includes(location.hash.slice(1))?location.hash.slice(1):'home'
export function useCare(role:'guest'|'demo'|'guardian'|'elder'='demo') {
  const safeRoute=()=>elderRoutes.includes(route())&&role==='guardian'?'home':route()
  const [page,setPage]=useState(safeRoute)
  const [entries,setEntries]=useState<Entry[]>([])
  const [family,setFamily]=useState<Family>(defaultFamily)
  const [loaded,setLoaded]=useState(false)
  const [error,setError]=useState('')
  const [synced,setSynced]=useState('')
  const [toast,setToast]=useState('')
  const timer=useRef<number>()
  const seq=useRef(0)
  const [elder,setElder]=useState(elderRoutes.includes(safeRoute())||(role==='elder'&&safeRoute()==='meds'))
  const navigate=useCallback((p:string)=>{
    if(p==='rxmanage'){p='meds';setElder(false)}
    if(!pages.includes(p))return
    if(elderRoutes.includes(p)&&role==='guardian')p='home'
    if(elderRoutes.includes(p))setElder(true)
    if(['home','settings','summary','history','notes'].includes(p))setElder(false)
    location.hash=p;setPage(p);window.scrollTo({top:0,behavior:'instant'})
  },[role])
  const notify=useCallback((message:string)=>{setToast(message);clearTimeout(timer.current)
    timer.current=window.setTimeout(()=>setToast(''),3200)},[])
  const refresh=useCallback(async()=>{
    const n=++seq.current
    try {
      const data=await request<{entries:Entry[];family:Family}>('care?view='+(elder?'elder':'guardian'))
      if(n!==seq.current)return
      setEntries(data.entries);setFamily(data.family);setLoaded(true);setError('')
      setSynced(new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}))
    }catch(e){if(n===seq.current){setEntries([]);setLoaded(false);setError(e instanceof Error?e.message:'기록을 가져오지 못했어요.')}}
  },[elder])
  useEffect(()=>{
    void refresh()
    const id=window.setInterval(()=>{if(!document.hidden)void refresh()},15000)
    const change=()=>{const p=safeRoute();setPage(p);if(p==='home')setElder(false);if(elderRoutes.includes(p))setElder(true);window.scrollTo(0,0)}
    const visible=()=>{if(!document.hidden)void refresh()}
    window.addEventListener('hashchange',change);document.addEventListener('visibilitychange',visible)
    return ()=>{clearInterval(id);clearTimeout(timer.current);window.removeEventListener('hashchange',change)
      document.removeEventListener('visibilitychange',visible)}
  },[refresh])
  const save=async(d:Draft,id?:number)=>{
    await request('care/records'+(id===undefined?'':'/'+id),id===undefined?'POST':'PUT',d);await refresh()
  }
  const remove=async(id:number)=>{await request('care/records/'+id,'DELETE');await refresh()}
  const commit=async(f:Family)=>{await request('care/settings','PUT',f);await refresh()}
  const allowed=family.consent?entries.filter(r=>family.shared.includes(r.kind)&&
    !(r.kind==='dailyAnswer'&&r.meta.basis==='drug'&&!family.shared.includes('prescription'))):[]
  return {page,navigate,owner:role==='elder',entries:elder||role==='elder'?entries:allowed,sharedEntries:allowed,family,commit,loaded,error,refresh,synced,
    toast,notify,save,remove,elder}
}
