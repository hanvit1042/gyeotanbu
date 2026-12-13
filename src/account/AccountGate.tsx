import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react'
import {accountRequest,guest,type Account} from '../lib/account'
import {setSessionTag} from '../lib/api'
import {FamilyWorkspace,type DialogMode} from './FamilyWorkspace'
import {AccountDialogs} from './AccountDialogs'
export type WorkspaceProps={account:Account;toFamily:()=>void;signOut:()=>void}
export function AccountGate({render}:{render:(props:WorkspaceProps)=>ReactNode}) {
  const [user,setUser]=useState<Account>(guest)
  const [section,setSection]=useState(()=>location.hash.slice(1)||'family')
  const [dialog,setDialog]=useState<DialogMode>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const pending=useRef('')
  const serial=useRef(0)
  const route=useCallback((p:string)=>{location.hash=p;setSection(p);window.scrollTo(0,0)},[])
  const sync=useCallback(async()=>{
    const n=++serial.current
    try {
      const next=await accountRequest<Account>('auth/me')
      if(n!==serial.current)return
      setSessionTag(next.tag||'');setUser(next);setError('')
      return next
    }catch{
      if(n===serial.current){setUser(guest);setSessionTag('');setError('계정 연결을 확인하지 못했어요. 다시 시도해 주세요.')}
    }
  },[])
  useEffect(()=>{
    void sync()
    const onHash=()=>setSection(location.hash.slice(1)||'family')
    const visible=()=>{if(!document.hidden)void sync()}
    const renew=()=>{setDialog(undefined);void sync()}
    const timer=window.setInterval(visible,15000)
    window.addEventListener('hashchange',onHash);window.addEventListener('care-access-change',renew)
    window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible)
    return ()=>{clearInterval(timer);serial.current++;window.removeEventListener('hashchange',onHash)
      window.removeEventListener('focus',visible);window.removeEventListener('care-access-change',renew)
      document.removeEventListener('visibilitychange',visible)}
  },[sync])
  async function logout(){
    if(busy)return
    setBusy(true);setError('')
    try {await accountRequest('auth/logout','POST');serial.current++;setSessionTag('');setUser(guest)
      setDialog(undefined);pending.current='';route('family')}
    catch{setError('로그아웃하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');route('family')}
    finally{setBusy(false)}
  }
  function enter(p:string,a=user){
    if(a.role==='guest'||(a.role==='demo'&&p==='invite')){pending.current=p;setDialog('login');return}
    if(p==='invite'){setDialog(a.role==='guardian'&&!a.connected?'join':'members');return}
    if(!a.connected){setDialog('join');return}
    route(p==='elder'&&a.role==='guardian'?'home':p==='home'&&a.role==='elder'?'elder':p)
  }
  async function changed(){
    setDialog(undefined)
    const a=await sync()
    if(!a)return
    const next=pending.current
    pending.current=''
    if(next&&a.role!=='guest'){enter(next,a);return}
    route('family')
  }
  async function demo(target='home'){
    if(busy)return
    setBusy(true);setError('')
    try {await accountRequest('auth/demo','POST');const a=await sync();if(a?.role==='demo')route(target)}
    catch(e){setError(e instanceof Error?e.message:'체험 공간을 열지 못했어요.')}
    finally{setBusy(false)}
  }
  const family=section==='family'||!user.connected||user.role==='guest'
  return <>{family?<FamilyWorkspace user={user} busy={busy} error={error} retry={()=>void sync()}
    demo={p=>void demo(p)} logout={()=>void logout()} open={setDialog} enter={enter}/>:
    <div key={user.tag}>{render({account:user,toFamily:()=>route('family'),signOut:()=>void logout()})}</div>}
    {dialog&&<AccountDialogs key={dialog+user.tag} mode={dialog} close={()=>{setDialog(undefined);pending.current=''}} changed={()=>void changed()}/>}
  </>
}
