import {useEffect,useRef,useState} from 'react'
import Icon from './Icon'
import {today,dateLabel,latest,type Entry} from '../lib/care'
import {useFamily} from '../lib/family'
import {overviewRecords,weightReview} from '../lib/observations'
export function Brand({onClick}:{onClick:()=>void}) {
  return <button className="brand" onClick={onClick} aria-label="곁안부 홈으로">
    <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
      <defs><linearGradient id="brandfill" x2="1" y2="1"><stop stopColor="#b29af8"/>
        <stop offset="1" stopColor="#7d5dd5"/></linearGradient></defs>
      <rect width="36" height="36" rx="12" fill="url(#brandfill)"/>
      <path d="M9 13c3-4 7-2 9 1 2-3 6-5 9-1 4 5-4 12-9 15-5-4-13-11-9-15z" fill="white"/>
      <path d="M8 17h5l2-4 3 9 3-6 2 2h6" stroke="#9a7bdd" strokeWidth="1.8" fill="none"
        strokeLinecap="round" strokeLinejoin="round"/>
    </svg><span>곁안부</span>
  </button>
}
const navItems=[['home','보호자 홈'],['history','건강 기록'],['meds','복약 관리'],['appointments','진료 일정'],['notes','가족 메모']]
export function Header({page,navigate,entries:allEntries,demo=true,toFamily,signOut,canElder=true}:{page:string;navigate:(page:string)=>void;entries:Entry[];demo?:boolean;toFamily:()=>void;signOut:()=>void;canElder?:boolean}) {
  const family=useFamily()
  const entries=overviewRecords(allEntries)
  const review=weightReview(entries,family)
  const [menu,setMenu]=useState('')
  const box=useRef<HTMLDivElement>(null)
  useEffect(()=>{setMenu('')},[page])
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node))setMenu('')}
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu('')}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)}
  },[])
  const go=(p:string)=>{setMenu('');navigate(p)}
  const next=entries.filter(r=>r.kind==='appointment'&&r.day>=today()).sort((a,b)=>a.day.localeCompare(b.day))[0]
  const checkin=entries.find(r=>r.kind==='checkin'&&r.day===today())
  const changed=latest(entries.filter(r=>r.kind==='checkin'&&r.value==='불편해요'&&
    Date.parse(today())-Date.parse(r.day)>=0&&Date.parse(today())-Date.parse(r.day)<7*86400000))[0]
  const remaining=entries.filter(r=>r.kind==='prescription'&&r.meta.active!=='false'&&
    !entries.some(d=>d.kind==='dose'&&d.day===today()&&d.meta.rx===String(r.id)))
  const alerts=family.remind&&family.consent
  const enabled=(c:string)=>family.shared.includes(c)
  return <header className="topbar"><div className="nav-wrap"><Brand onClick={()=>go('home')}/>
    <nav className="main-nav" aria-label="주 메뉴">{navItems.map(([p,label])=><button key={p}
      className={(page===p||(page==='measure'&&p==='history')?'active':'')}
      aria-current={page===p?'page':undefined} onClick={()=>go(p)}>{label}</button>)}</nav>
    <div className="nav-right" ref={box}>
      <button className={'bell-button '+(menu==='notifications'?'selected':'')} aria-label="돌봄 알림 보기"
        aria-expanded={menu==='notifications'} onClick={()=>setMenu(menu==='notifications'?'':'notifications')}>
        <Icon name="bell" size={21}/>{alerts&&(next||review||changed||remaining.length>0)&&<i/>}</button>
      <span className="nav-divider"/>
      <button className="profile-button" onClick={()=>setMenu(menu==='profile'?'':'profile')}
        aria-expanded={menu==='profile'}><span className="avatar lavender">{family.caregiver.slice(-2,-1)||'나'}</span>
        <strong>{family.caregiver}</strong><span className="profile-role">보호자</span><Icon name="down" size={13}/></button>
      {menu&&<div className="nav-popover"><div className="popover-title">
        <strong>{menu==='profile'?'우리 가족 공간':'돌봄 알림'}</strong><span className="mini-chip">{menu==='profile'?(demo?'체험 가족':'개인 계정'):'앱 내 알림'}</span>
      </div>{menu==='profile'?<><p>{family.name} {family.relation}의 가족 돌봄 공간</p>
        <button onClick={()=>go('settings')}><Icon name="settings"/>가족 및 공유 설정<Icon name="chevron" size={15}/></button>
        <button onClick={()=>go('summary')}><Icon name="file"/>진료용 한 장 요약<Icon name="chevron" size={15}/></button>
        {canElder&&<button onClick={()=>go('elder')}><Icon name="smile"/>어르신 모드로 전환<Icon name="chevron" size={15}/></button>}
        <button onClick={toFamily}><Icon name="link"/>가족 연결 관리<Icon name="chevron" size={15}/></button>
        <button onClick={()=>go('documents')}><Icon name="file"/>병원 문서 정리<Icon name="chevron" size={15}/></button>
        <button onClick={signOut}><Icon name="login"/>{demo?'체험 종료':'로그아웃'}</button>
      </>:!alerts?<p>돌봄 알림이 꺼져 있어요. 가족 설정에서 변경할 수 있어요.</p>:<>
        {enabled('checkin')&&<button onClick={()=>go('history')}><Icon name="heart"/>
          <span>{!checkin?'오늘 안부가 아직 없어요':`오늘의 안부 · ${checkin.value}`}<small>안부 기록에서 응답을 확인하세요.</small></span>
        </button>}
        {review&&<button onClick={()=>go('history')}><Icon name="scale"/>
          <span>등록한 체중 확인 기준에 해당해요
            <small>{review.days}일 전 {review.before.value}kg → 오늘 {review.after.value}kg</small>
            <small>진료팀과 정한 연락 방법을 확인해 주세요.</small>
          </span></button>}
        {changed&&<button onClick={()=>go('history')}><Icon name="activity"/>
          <span>최근 불편 응답 · {changed.detail||'자세한 증상 미기록'}
            <small>{dateLabel(changed.day)} · {changed.author} 기록</small></span></button>}
        {remaining.length>0&&<button onClick={()=>go('meds')}><Icon name="pill"/>
          <span>복약 응답을 기다리고 있어요<small>{remaining.map(r=>r.title).join(', ')}</small></span></button>}
        {next&&<button onClick={()=>go('appointments')}><Icon name="calendar"/><span>{next.title} 진료 예정
          <small>{dateLabel(next.day)} · {next.time}</small></span></button>}
        {!enabled('checkin')&&!next&&!remaining.length&&<p>공유된 새 알림이 없어요.</p>}
      </>}</div>}
    </div></div></header>
}
