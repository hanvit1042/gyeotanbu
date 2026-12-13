import {useState} from 'react'
import Icon from '../components/Icon'
import {Modal} from '../components/Modal'
import {Brand} from '../components/Header'
import {FamilyLinkArt} from './FamilyLinkArt'
import {ReminderEntry} from '../reminders/ReminderEntry'
import {ReminderInbox} from '../reminders/ReminderInbox'
import type {Account} from '../lib/account'
import './workspace.css'
export type DialogMode='login'|'register'|'join'|'members'
type Props={user:Account;open:(mode:DialogMode)=>void;enter:(page:string)=>void;
  demo:(target?:string)=>void;logout:()=>void;busy:boolean;error:string;retry:()=>void}
const routes=[['home','grid','돌봄 대시보드'],['history','activity','건강 기록'],['meds','pill','복약 관리'],
  ['appointments','calendar','진료 일정'],['documents','file','병원 문서 정리'],['notes','note','가족 메모']]
const steps=[['user','계정 만들기','어르신과 보호자가 각자의 계정을 만들어요.'],
  ['link','가족 연결하기','초대 코드를 주고받아 가족을 연결해요.'],
  ['shield','공유 범위 정하기','함께 볼 기록은 어르신이 직접 선택해요.']]
export function FamilyWorkspace({user,open,enter,demo,logout,busy,error,retry}:Props){
  const [help,setHelp]=useState<'guide'|'privacy'|null>(null)
  const [menu,setMenu]=useState(false)
  const visitor=user.role==='guest'||user.role==='demo'
  const elder=user.role==='elder'
  const active=!visitor&&user.connected
  const start=()=>visitor?open('register'):elder?open('members'):active?enter('home'):open('join')
  const second=()=>visitor?open('login'):elder?enter('settings'):active?enter('settings'):open('join')
  const go=(p:string)=>{setMenu(false);enter(p)}
  const sideGo=(action:()=>void)=>{setMenu(false);action()}
  return <div className="fw-shell">
    <a className="skip-link" href="#workspace-main" onClick={e=>{e.preventDefault();document.getElementById('workspace-main')?.focus()}}>본문 바로가기</a>
    {menu&&<button className="fw-scrim" aria-label="메뉴 닫기" onClick={()=>setMenu(false)}/>}
    <aside className={'fw-side'+(menu?' is-open':'')} id="family-nav" onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
      <div className="fw-brand"><Brand onClick={()=>{setMenu(false);window.scrollTo(0,0)}}/><span>FAMILY CARE</span></div>
      <nav aria-label="가족 돌봄 메뉴"><div className="fw-nav-group">워크스페이스</div>
        <button className="fw-nav-active" aria-current="page" onClick={()=>sideGo(()=>window.scrollTo(0,0))}><Icon name="users"/>가족 연결<span className="fw-nav-dot"/></button>
        <button onClick={()=>sideGo(()=>setHelp('privacy'))}><Icon name="shield"/>공유 및 권한</button>
        <div className="fw-nav-rule"/><div className="fw-nav-group">돌봄 관리</div>
        {routes.map(([id,icon,label])=><button key={id} onClick={()=>go(id)}><Icon name={icon}/>{label}</button>)}
      </nav>
      <div className="fw-side-bottom"><div className="fw-demo-box"><span className="fw-demo-symbol"><Icon name="book" size={20}/></span>
        <strong>{visitor?'곁안부 미리보기':'나의 돌봄 수첩'}</strong><p>{visitor?'가상 가족의 기록으로 돌봄 기능을 먼저 둘러보세요.':'오늘의 안부와 복약 기록을 한눈에 확인하세요.'}</p>
        <button disabled={busy} onClick={()=>sideGo(visitor?demo:()=>enter(elder?'elder':'home'))}>{visitor?'체험 공간 열기':'돌봄 공간 열기'}<Icon name="arrow" size={14}/></button></div>
        <button className="fw-help" onClick={()=>sideGo(()=>setHelp('guide'))}><Icon name="help" size={17}/>이용 안내<Icon name="chevron" size={14}/></button></div>
    </aside>
    <div className="fw-body"><header className="fw-top"><button className="fw-hamburger" aria-label="메뉴 열기" aria-expanded={menu} aria-controls="family-nav" onClick={()=>setMenu(!menu)}><Icon name="menu"/></button>
      <div className="fw-breadcrumb"><Icon name="home" size={16}/><span>워크스페이스</span><Icon name="chevron" size={12}/><b>가족 연결</b></div>
      <div className="fw-top-actions"><button className="fw-guide" onClick={()=>setHelp('guide')}><Icon name="help" size={16}/>이용 안내</button><i/>
        <button className="fw-account" disabled={busy} onClick={()=>visitor?open('login'):logout()}><Icon name={visitor?'login':'user'} size={16}/>{visitor?'로그인':`${user.name} · 로그아웃`}</button></div>
    </header>
    <main id="workspace-main" className="fw-main" tabIndex={-1}>
      <div className="fw-page-heading"><div><div className="fw-eyebrow"><span/>FAMILY WORKSPACE</div>
        <h1>가족 연결</h1><p>소중한 가족을 연결하고, 함께 볼 돌봄 기록을 관리해요.</p></div>
        <span className="fw-private"><Icon name="lock" size={13}/>비공개 가족 공간</span></div>
      {error&&<div className="load-error" role="alert">{error}<button onClick={retry}>다시 확인</button></div>}
      <section className="fw-hero"><div className="fw-hero-grid"/><div className="fw-hero-copy">
        <span className="fw-hero-badge"><Icon name="link" size={13}/>우리 가족 돌봄</span>
        <h2>떨어져 있어도,<br/><em>안부는 가까이.</em></h2>
        <p>어르신과 보호자를 하나의 공간으로 연결해요.<br/>가족에게 허락한 기록만 함께 볼 수 있어요.</p>
      </div><div className="fw-hero-art"><FamilyLinkArt/></div></section>
      {elder&&active&&<ReminderInbox onAnswered={()=>{}}/>}
      {(visitor||elder)&&<ReminderEntry preview={visitor} busy={busy}
        open={()=>user.role==='guest'?demo('reminders'):enter('reminders')}/>}
      <section className="fw-actions-section" aria-labelledby="fw-action-heading"><div className="fw-section-head"><h2 id="fw-action-heading">{visitor?'가족 연결 시작하기':'우리 가족 관리'}</h2><span className="fw-meta"><i/>{visitor?'시작 전':active?'계정 연결됨':'초대 수락 대기'}</span></div>
      <div className="fw-action-grid"><article className="fw-action-card fw-violet"><div className="fw-card-top"><span className="fw-card-icon"><Icon name={visitor?'users':elder?'mail':'grid'} size={24}/></span>
        <span className="fw-card-badge">{visitor?'처음 이용해요':elder?'어르신 계정':'보호자 계정'}</span></div>
        <h3>{visitor?'내 계정 만들기':elder?'보호자 초대하기':active?'가족의 돌봄 기록':'초대 코드 입력'}</h3>
        <p>{visitor?'나만의 계정으로 우리 가족의 돌봄을 시작해요.':elder?'보호자 아이디로 초대하고 연결된 가족을 관리해요.':active?'어르신이 공유한 오늘의 기록을 확인해요.':'어르신에게 받은 코드를 입력해 가족과 연결해요.'}</p>
        <button className="fw-solid" onClick={start} disabled={busy}>{visitor?'계정 만들기':elder?'초대 및 구성원 관리':active?'돌봄 대시보드 열기':'초대 수락하기'}<Icon name="arrow" size={16}/></button>
      </article><article className="fw-action-card fw-green"><div className="fw-card-top"><span className="fw-card-icon"><Icon name={visitor?'mail':'shield'} size={24}/></span>
        <span className="fw-card-badge">{visitor?'초대받았어요':'공유 관리'}</span></div>
        <h3>{visitor?'가족 초대 수락하기':active?'기록 공유 범위':'가족 연결 안내'}</h3>
        <p>{visitor?'보호자 계정으로 로그인하고 초대 코드를 입력해요.':active?'함께 볼 수 있는 돌봄 기록의 범위를 확인해요.':'가족 연결 방법과 공유 원칙을 살펴보세요.'}</p>
        <button className="fw-outline" disabled={busy} onClick={visitor?()=>enter('invite'):active?second:()=>setHelp('guide')}>{visitor?'초대 코드로 연결':active?'공유 범위 보기':'연결 방법 보기'}<Icon name="arrow" size={16}/></button>
      </article></div></section>
      <section className="fw-guide-panel" aria-labelledby="fw-steps"><div className="fw-section-head"><h2 id="fw-steps"><Icon name="book" size={18}/>가족 연결 이용 순서</h2>
        <button onClick={()=>setHelp('guide')}>자세히 보기<Icon name="chevron" size={12}/></button></div>
        <ol>{steps.map(([icon,label,desc],i)=><li key={label}><span className={'fw-step-icon step-'+i}><Icon name={icon} size={18}/></span><div><small>STEP 0{i+1}</small><h3>{label}</h3><p>{desc}</p></div></li>)}</ol></section>
      <footer className="fw-foot"><span><Icon name="shield" size={14}/>가족의 동의로 연결되는 돌봄 공간</span><b>곁안부 <i>FAMILY CARE</i></b></footer>
    </main></div>
    {help&&<Modal title={help==='guide'?'곁안부 이용 안내':'공유 및 권한'} close={()=>setHelp(null)}><div className="help-content">
      {help==='guide'?<><h3>1. 각자의 계정 만들기</h3><p>어머니는 ‘어르신’, 가족은 ‘보호자’로 가입해요. 처음에는 아무 기록도 공유하지 않아요.</p>
        <h3>2. 초대 코드를 주고받기</h3><p>어르신이 보호자 아이디로 초대 코드를 만들어요. 보호자는 자기 계정으로 로그인해 24시간 안에 수락해요.</p>
        <h3>3. 공유 범위 선택하기</h3><p>어르신이 공유할 기록을 선택하고 설정을 저장하면 보호자의 돌봄 공간에 표시돼요.</p>
        <h3>병원에서 받은 문서</h3><p>‘병원 문서 정리’에서 휴대폰이 인식한 글자를 이용해 예약이나 처방 초안을 확인하고 필요한 안내만 가족 메모에 남겨요. 사진 인식과 공식 약 사진은 아직 제공하지 않아요.</p></>:
        <><h3>기록의 주인은 어르신이에요</h3><p>가족 초대 수락만으로 건강 기록이 공개되지 않아요. 어르신이 동의하고 선택한 항목만 보호자가 확인하고 기록할 수 있어요.</p>
        <h3>언제든 연결을 해제할 수 있어요</h3><p>어르신의 ‘초대 및 구성원 관리’에서 연결을 해제하면 해당 보호자는 더 이상 가족 기록을 불러올 수 없어요. 이미 인쇄한 자료는 회수되지 않아요.</p></>}
      </div><div className="dialog-actions">{help==='privacy'&&active&&<button className="secondary-btn" onClick={()=>{setHelp(null);enter('settings')}}>내 공유 범위 보기</button>}
        <button className="primary-btn" onClick={()=>setHelp(null)}>확인</button></div></Modal>}
  </div>
}
