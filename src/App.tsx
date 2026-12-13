import {useEffect,useState} from 'react'
import {Header,Brand} from './components/Header'
import {Dashboard} from './components/Dashboard'
import {FamilySettings} from './components/FamilySettings'
import {Modal} from './components/Modal'
import Icon from './components/Icon'
import {FamilyContext} from './lib/family'
import {useCare} from './lib/useCare'
import {ElderHome,CheckinPage,MedicationPage,AppointmentPage} from './care'
import {DailyQuestionPage} from './care/DailyQuestionPage'
import {DocumentDesk} from './treatment/DocumentDesk'
import {HistoryPage,MeasurePage,NotesPage,SummaryPage} from './records'
import {ReminderEntry} from './reminders/ReminderEntry'
import {ReminderPage} from './reminders/ReminderPage'
import {ReminderInbox} from './reminders/ReminderInbox'
import './index.css'
import './styles/dashboard.css'
import './styles/forms.css'
import './styles/responsive.css'
const screens={elder:ElderHome,checkin:CheckinPage,meds:MedicationPage,appointments:AppointmentPage,
  history:HistoryPage,measure:MeasurePage,notes:NotesPage,summary:SummaryPage,daily:DailyQuestionPage,documents:DocumentDesk}
import {AccountGate,type WorkspaceProps} from './account/AccountGate'
export default function App(){return <AccountGate render={props=><CareSpace {...props}/>}/>}
function CareSpace({account,toFamily,signOut}:WorkspaceProps) {
  const c=useCare(account.role)
  const demo=account.role==='demo'
  const [help,setHelp]=useState(false)
  const Screen=screens[c.page as keyof typeof screens]
  useEffect(()=>{document.title='곁안부 · 우리 가족 돌봄 공간'},[])
  const allowedKind:Record<string,string>={checkin:'checkin',meds:'prescription',appointments:'appointment',
    measure:'measurement',notes:'note',daily:'dailyAnswer'}
  const restricted=account.role!=='elder'&&!c.elder&&c.page!=='settings'&&c.page!=='home'&&
    (!c.family.consent||(allowedKind[c.page]&&!c.family.shared.includes(allowedKind[c.page])))
  return <FamilyContext.Provider value={c.family}><div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus()}}>본문으로 바로가기</a>
    {c.elder?<header className="elder-topbar"><div className="nav-wrap"><Brand onClick={()=>c.navigate('elder')}/>
      <span className="elder-label">어르신 모드</span><button className="elder-switch" onClick={demo?()=>c.navigate('home'):toFamily}>
        <Icon name={demo?'monitor':'users'} size={16}/>{demo?'보호자 홈으로':'가족 연결 관리'}</button></div></header>:
      <Header page={c.page} navigate={c.navigate} entries={c.sharedEntries} demo={demo} toFamily={toFamily}
        signOut={signOut} canElder={account.role!=='guardian'}/>}
    <main className={'main-container '+(c.page==='home'?'home-main':'inner-main')} id="main-content" tabIndex={-1}>
      {c.error&&<div className="load-error" role="alert"><Icon name="info"/><span>{c.error}</span>
        <button onClick={()=>void c.refresh()}>다시 불러오기</button></div>}
      {!c.loaded?<div className="load-state" role="status"><span className="loading-orb"/>
        {c.error?'가족 기록의 연결을 기다리고 있어요.':'우리 가족 기록을 불러오고 있어요…'}</div>:
        <>{c.elder&&c.page!=='reminders'&&account.role!=='guardian'&&<ReminderInbox onAnswered={()=>void c.refresh()}/>}
        {c.page==='reminders'&&account.role!=='guardian'?<ReminderPage {...c} demo={demo}/>:
        restricted?<div className="restricted"><Icon name="shield" size={38}/><h1>이 기록은 공유되지 않았어요</h1>
          <p>어르신 모드에 기록은 그대로 보관돼요. 공유 동의와 항목을 확인해 주세요.</p>
          <button className="primary-btn" onClick={()=>c.navigate('settings')}>공유 설정 보기</button></div>:
        c.page==='home'?<Dashboard {...c} demo={demo} canElder={account.role!=='guardian'} toFamily={toFamily}/>:
        c.page==='settings'&&account.role==='guardian'?<section className="settings-card"><h2><Icon name="shield"/>공유받은 기록 범위</h2>
          <p>{c.family.consent?'어르신이 공유를 허락한 항목이에요.':'기록 공유가 꺼져 있어요.'}</p>
          <p>{[['checkin','안부'],['dailyAnswer','생활 질문'],['measurement','측정'],['prescription','처방'],['dose','복약'],['appointment','예약'],['note','가족 메모']].filter(([k])=>c.family.shared.includes(k)).map(([,v])=>v).join(' · ')||'공유된 항목이 없어요.'}</p>
          <p>변경은 어르신 계정에서만 가능해요.</p><button className="secondary-btn" onClick={toFamily}>가족 연결로 돌아가기</button></section>:
        c.page==='settings'?<FamilySettings family={c.family} commit={c.commit} navigate={c.navigate} demo={demo}/>:
          Screen?<Screen {...c}/>:null}
        {c.page==='elder'&&account.role!=='guardian'&&<ReminderEntry compact open={()=>c.navigate('reminders')}/>}
        </>}
    </main><footer className="site-footer"><div className="footer-brand"><Icon name="heart" size={14}/><b>곁안부</b>
      <span>가까이, 가족의 안부</span></div><div className="footer-links"><button onClick={toFamily}>{demo?'체험 중 · 가족 연결로':'가족 연결'}</button>
      <i/><button onClick={signOut}>{demo?'체험 종료':'로그아웃'}</button>
      <i/><button onClick={()=>setHelp(true)}>이용 안내</button><i/><button onClick={()=>c.navigate('settings')}>가족 설정</button></div></footer>
    {c.toast&&<div className="app-toast" role="status"><Icon name="check" size={16}/>{c.toast}</div>}
    {help&&<Modal title="곁안부 이용 안내" close={()=>setHelp(false)}>
      <div className="help-content"><p>곁안부는 작은 증상과 일상의 변화를 기록해 진료에 가져가는 가족 돌봄 수첩이에요. {demo?'체험 공간에는 가상 정보만 입력해 주세요.':'가족 연결을 수락한 보호자만 어르신이 허락한 항목을 볼 수 있어요.'}</p>
        <h3>기록과 공유</h3><p>어르신 모드에서 안부를 남기고, 보호자 홈에서 함께 살펴보세요. 화면을 열어두면 약 15초마다 새 기록을 확인해요.</p>
        <h3>진료 준비</h3><p>진료용 요약에서 기간을 고르고 인쇄하거나 인쇄 창에서 PDF로 저장할 수 있어요. 기록되지 않은 날은 정상으로 판단하지 않아요.</p>
        <h3>응급 도움이 필요할 때</h3><p>갑자기 심하게 숨이 차거나 의식을 잃으면 앱의 확인을 기다리지 말고 119에 전화해 주세요.</p>
        <a className="emergency-link" href="tel:119"><Icon name="phone" size={17}/>119 전화하기</a>
      </div></Modal>}
  </div></FamilyContext.Provider>
}
