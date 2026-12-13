import {useState} from 'react'
import {dateLabel,today,latest,draft,type CareProps} from '../lib/care'
import {useFamily} from '../lib/family'
import {chooseQuestion} from '../lib/dailyQuestion'
import Icon from '../components/Icon'
import {CareArt} from '../components/CareArt'
import {Modal} from '../components/Modal'
import './easy.css'
export function ElderHome({entries,navigate,save,notify}:CareProps) {
  const f=useFamily()
  const [contact,setContact]=useState(false)
  const [busy,setBusy]=useState(false)
  const [err,setErr]=useState('')
  const rows=latest(entries.filter(r=>r.day===today()))
  const check=rows.find(r=>r.kind==='checkin')
  const focus=chooseQuestion(entries,f,today())
  const answer=focus&&rows.find(r=>r.kind==='dailyAnswer'&&(r.meta.source==='sample')===focus.example)
  const rx=entries.filter(r=>r.kind==='prescription'&&r.meta.active!=='false'&&r.day<=today())
  const pending=rx.filter(r=>!rows.some(d=>d.kind==='dose'&&d.meta.rx===String(r.id)))
  const requested=rows.some(r=>r.kind==='note'&&r.title==='전화 부탁')
  async function askCall(){
    setBusy(true);setErr('')
    try{await save(draft('note',{title:'전화 부탁',detail:'시간 될 때 전화해 주세요.',author:f.relation}));
      setContact(false);notify('전화 부탁을 돌봄 메모에 남겼어요.')}
    catch{setErr('저장하지 못했어요. 다시 눌러 주세요.')}finally{setBusy(false)}
  }
  return <div className="easy-page"><div className="easy-date"><Icon name="sun" size={18}/>{dateLabel(today())}</div>
    <h1>{f.name}님, 안녕하세요.</h1><p className="easy-subtitle">오늘의 안부를 들려주세요.</p>
    <section className="easy-feature"><div className="easy-feature-text"><span className="hero-badge"><Icon name="heart" size={15}/>오늘의 안부</span>
      <h2>{check?`오늘은 ‘${check.value}’`:'오늘 몸은 어떠세요?'}</h2>
      <p>{check?`${check.time}에 남긴 기록이에요. 바뀐 점이 있으면 수정해요.`:'버튼을 눌러 간단하게 기록할 수 있어요.'}</p>
      <button className="easy-primary" onClick={()=>navigate('checkin')}>{check?'안부 다시 기록':'안부 남기기'}<Icon name="arrow"/></button></div>
      <div className="easy-feature-art"><CareArt kind="checkin"/></div></section>
    {focus&&<button type="button" className="easy-family easy-question-entry" onClick={()=>navigate('daily')}>
      <span className="easy-round"><Icon name="clipboard" size={24}/></span><span>
        <strong>오늘의 질문 {answer?'응답 보기':'한 가지'}</strong>
        <small>{focus.example?'체험 예시 · ':''}{answer?`남긴 답: ${answer.value}`:'버튼 한 번으로 답해요.'}</small>
      </span><Icon name="chevron" size={21}/></button>}
    <div className="easy-tiles"><button className="easy-tile" onClick={()=>navigate('meds')}>
      <CareArt kind="meds"/><h2>오늘 약 확인</h2><p>{pending.length?`아직 응답하지 않은 약봉투 ${pending.length}개`:rx.length?'모두 응답했어요':'등록한 약봉투가 없어요'}</p>
      <span>복약 시간표 보기 <Icon name="arrow" size={18}/></span></button>
      <button className="easy-tile" onClick={()=>navigate('measure')}><CareArt kind="measure"/><h2>측정값 남기기</h2>
        <p>오늘 잰 체중이나 혈압을 기록해요.</p><span>측정 기록하기 <Icon name="arrow" size={18}/></span></button></div>
    <button className="easy-family" onClick={()=>{setContact(true);setErr('')}}><span className="easy-round"><Icon name="phone" size={23}/></span>
      <span><strong>가족에게 연락</strong><small>{f.caregiver} 보호자</small></span><Icon name="chevron" size={21}/></button>
    <div className="easy-urgent"><Icon name="info" size={19}/><p>갑자기 심하게 숨이 차거나 의식을 잃으면 <a href="tel:119">119에 전화</a>하세요.</p></div>
    {contact&&<Modal title="가족에게 연락" close={()=>{if(!busy)setContact(false)}}><div className="easy-contact">
      <span className="easy-round"><Icon name="users" size={28}/></span><h3>{f.caregiver} 보호자</h3>
      {f.contact?<a className="easy-primary" href={'tel:'+f.contact.replace(/[^\d+]/g,'')}><Icon name="phone"/>가족에게 전화</a>:
        <p>아직 가족 연락처가 없어요.<br/>보호자 홈의 가족 설정에서 등록할 수 있어요.</p>}
      <button className="easy-secondary" onClick={askCall} disabled={busy||requested||!f.consent||!f.shared.includes('note')}>
        {requested?'전화 부탁을 남겼어요':busy?'저장 중…':'전화 부탁 남기기'}</button>
      <small>{!f.consent||!f.shared.includes('note')?'가족 메모 공유가 꺼져 있어요.':'가족 돌봄 메모에 남겨요. 문자는 보내지 않아요.'}</small>
      {err&&<p role="alert" className="form-error">{err}</p>}</div></Modal>}
  </div>
}
