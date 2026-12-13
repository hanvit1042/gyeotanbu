import {useState} from 'react'
import {type CareProps,latest,today,timeLabel,dateLabel} from '../lib/care'
import {useFamily} from '../lib/family'
import {overviewRecords} from '../lib/observations'
import {TrendPanel} from './TrendPanel'
import {HeartArt} from './HeartArt'
import {CareArt} from './CareArt'
import {Modal} from './Modal'
import Icon from './Icon'
import {MemoPanel} from './MemoPanel'
import {DailyFocus} from './DailyFocus'
type Tile={kind:'checkin'|'meds'|'measure'|'appointment';label:string;value:string;unit?:string;
  status:string;caption:string;route:string;color:string}
export function Dashboard(props:CareProps & {synced:string;demo?:boolean;canElder?:boolean;toFamily:()=>void}) {
  const {navigate,synced}=props
  const entries=overviewRecords(props.entries)
  const f=useFamily()
  const [detail,setDetail]=useState(false)
  const rows=latest(entries.filter(r=>r.day===today()))
  const check=rows.find(r=>r.kind==='checkin')
  const direct=check?.author==='어머니'||check?.author===f.relation||check?.meta.input==='직접 기록'
  const particle=(text:string)=>{
    const last=text.charCodeAt(text.length-1)-0xac00
    return last>=0&&last<=11171&&last%28!==0?'은':'는'
  }
  const rxs=entries.filter(r=>r.kind==='prescription'&&r.meta.active!=='false'&&r.day<=today())
  const doses=rxs.map(rx=>rows.find(r=>r.kind==='dose'&&r.meta.rx===String(rx.id)))
  const taken=doses.filter(d=>d?.value==='먹었어요').length
  const pending=rxs.find((_,i)=>!doses[i])
  const uncertain=doses.filter(d=>d&&d.value!=='먹었어요').length
  const weight=rows.find(r=>r.kind==='measurement'&&r.title==='체중')
  const next=entries.filter(r=>r.kind==='appointment'&&r.day>=today())
    .sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))[0]
  const days=next?Math.round((new Date(next.day+'T12:00:00').valueOf()-new Date(today()+'T12:00:00').valueOf())/86400000):0
  const lastWeight=latest(entries.filter(r=>r.kind==='measurement'&&r.title==='체중'&&r.day<today()))[0]
  const diff=weight&&lastWeight?Number((Number(weight.value)-Number(lastWeight.value)).toFixed(1)):null
  const weightDelta=diff===null?'':diff===0?'이전 기록과 같아요':`이전 기록보다 ${Math.abs(diff)}kg ${diff>0?'증가':'감소'}`
  const shared=(k:string)=>f.consent&&f.shared.includes(k)
  const cards:Tile[]=[
    {kind:'checkin',label:'오늘의 안부',value:check?.value??(shared('checkin')?'아직 기록 전':'공유 꺼짐'),
      status:check?'기록 완료':'기록 대기',caption:check?`${timeLabel(check.time)} · ${direct?'직접 기록':check.author+' 기록'}`:'안부 기록을 남겨주세요',
      route:'checkin',color:'mint'},
    {kind:'meds',label:'복약 확인',value:`${taken}`,unit:`/ ${rxs.length}회`,
      status:pending?'복용 확인 중':uncertain?'응답 확인':rxs.length?'복용 완료':'처방 대기',
      caption:pending?`${pending.value} 약 복용 확인이 남았어요`:uncertain?'먹지 않음·불확실 응답이 있어요':rxs.length?'오늘 복약 응답을 모두 남겼어요':'현재 처방을 등록해 주세요',
      route:'meds',color:'blue'},
    {kind:'measure',label:'오늘의 체중',value:weight?.value??(shared('measurement')?'아직 기록 전':'공유 꺼짐'),
      unit:weight?'kg':undefined,status:weight?'측정 완료':'측정 대기',
      caption:weightDelta||'같은 조건에서 체중을 기록해요',route:'measure',color:'purple'},
    {kind:'appointment',label:'다음 진료',value:next?.title??'예약 없음',
      status:next?(days===0?'오늘 진료':`D-${days}`):'예약 대기',caption:next?`${dateLabel(next.day,{month:'long',day:'numeric',weekday:'short'})} · ${timeLabel(next.time)}`:'다가오는 일정을 등록해 주세요',
      route:'appointments',color:'peach'}]
  const scopeByCard={checkin:'checkin',meds:'dose',measure:'measurement',appointment:'appointment'}
  for(const card of cards){
    if(!shared(scopeByCard[card.kind])){
      card.status='공유 안 함';card.value='공유 꺼짐';card.unit=undefined
      card.caption='가족 설정에서 공유 범위 확인';card.route='settings'
    }
  }
  return <div className="dashboard">
    <div className="home-intro"><div><div className="eyebrow"><span/> 우리 가족 돌봄 공간 <small className="demo-tag">{props.demo?'체험 가족':'가족 계정'}</small></div>
      <h1>보호자 홈</h1><p>{f.name} {f.relation}의 오늘을 한눈에 살펴보세요.</p></div>
      <div className="intro-actions"><span className="sync-label" title={`마지막 조회 ${synced}`}><i/>{synced?'동기화 완료':'불러오는 중'}</span>
        <button className="elder-switch" onClick={()=>props.canElder?navigate('elder'):props.toFamily()}><Icon name="users" size={17}/>{props.canElder?'어르신 모드':'가족 연결'}<Icon name="arrow" size={15}/></button>
      </div></div>
    <div className="briefing-grid"><section className="hero"><div className="hero-dots"/><div className="hero-content">
      <span className="hero-badge"><Icon name="spark" size={14}/>오늘의 안부 브리핑</span>
      <h2>{check?<>{f.relation}{particle(f.relation)} 오늘, <em>{check.value}.</em></>:shared('checkin')?<>{f.relation}의 <em>안부를 기다려요.</em></>:<>안부 기록 <em>공유가 꺼져 있어요.</em></>}</h2>
      <p>{check?`오늘 ${timeLabel(check.time)}, ${direct?f.relation+(particle(f.relation)==='은'?'이':'가')+' 직접':check.author+' 보호자가'} 남긴 안부예요.`:
        shared('checkin')?'아직 기록이 없어요. 일상의 작은 변화를 함께 기록해 보세요.':'가족 설정에서 공유 범위를 확인할 수 있어요.'}</p>
      <button className="hero-link" onClick={()=>check?setDetail(true):navigate(shared('checkin')?'checkin':'settings')}>
        {check?'안부 자세히 보기':shared('checkin')?'오늘 안부 기록하기':'공유 설정 보기'}<Icon name="arrow" size={15}/></button>
    </div><HeartArt/></section><DailyFocus entries={props.entries} navigate={navigate}/></div>
    <section className="overview-section"><div className="section-heading"><h2>오늘의 돌봄 현황</h2>
      <span className="overview-date"><Icon name="calendar" size={14}/>{dateLabel(today(),{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</span></div>
      <div className="overview-grid">{cards.map(c=><button key={c.kind} className={'overview-card '+c.color}
        onClick={()=>c.kind==='checkin'&&check?setDetail(true):navigate(c.route)}>
        <div className="card-art-row"><div className="art-halo"><CareArt kind={c.kind}/></div>
          <span className={'status-pill '+c.color}>{c.kind==='checkin'&&<span className="status-dot"/>}{c.status}</span></div>
        <span className="tile-label">{c.label}</span><div className="tile-value">{c.value}{c.unit&&<span className={c.kind==='meds'?'dose-unit':''}>{c.unit}</span>}</div>
        <div className="tile-caption"><span>{c.caption}</span><Icon name="chevron" size={13}/></div>
      </button>)}</div></section>
    <div className="insight-grid"><TrendPanel entries={entries} navigate={navigate}/><MemoPanel {...props} entries={entries}/></div>
    <section className="summary-strip"><div className="summary-art"><Icon name="file" size={24}/></div>
      <div><h2>진료 전, 기록을 한 장으로</h2><p>안부·체중·복약 기록과 물어볼 질문을 함께 챙겨요.</p></div>
      <button onClick={()=>navigate('summary')}>진료 요약 보기<Icon name="arrow" size={15}/></button></section>
    {detail&&check&&<Modal title="오늘의 안부 기록" close={()=>setDetail(false)}><div className="check-detail">
      <div className="detail-art"><CareArt kind="checkin"/></div><span className="status-pill mint">기록 완료</span>
      <h3>{check.value}</h3><p>{check.detail||'추가로 남긴 증상이나 메모는 없어요.'}</p></div>
      <dl className="info-list"><div><dt>관찰 일시</dt><dd>{dateLabel(check.day)} {timeLabel(check.time)}</dd></div>
        <div><dt>기록자</dt><dd>{check.author} {direct?'· 직접 입력':'· 대리 기록'}</dd></div></dl>
      <div className="dialog-actions"><button className="secondary-btn" onClick={()=>{setDetail(false);navigate('checkin')}}>안부 다시 기록</button>
        <button className="primary-btn" onClick={()=>{setDetail(false);navigate('history')}}>지난 기록 보기</button></div></Modal>}
  </div>
}
