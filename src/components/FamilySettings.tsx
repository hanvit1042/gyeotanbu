import {useState} from 'react'
import {type Family} from '../lib/family'
import Icon from './Icon'
import {WeightRuleField} from './WeightRuleField'
import {today} from '../lib/care'
const groups=[['안부·생활 질문',['checkin','dailyAnswer']],['건강 측정',['measurement']],['처방·복약',['dose','prescription','rxchange']],
  ['진료 일정',['appointment','question']],['가족 메모',['note']]] as [string,string[]][]
export function FamilySettings({family,commit,navigate,demo=true}:{family:Family;commit:(f:Family)=>Promise<void>;navigate:(p:string)=>void;demo?:boolean}) {
  const [v,setV]=useState<Family>({...family})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [success,setSuccess]=useState(false)
  const change=<K extends keyof Family,>(key:K,val:Family[K])=>{setV(s=>({...s,[key]:val}));setSuccess(false)}
  async function submit(e:React.FormEvent) {
    e.preventDefault();setError('');setSuccess(false)
    if(!v.name.trim()||!v.caregiver.trim()||!v.relation.trim()){setError('어르신과 보호자의 이름, 가족 호칭을 입력해 주세요.');return}
    if(v.contact&&!/^0[0-9\-\s]{8,14}$/.test(v.contact)){setError('연락처는 지역번호를 포함해 입력해 주세요.');return}
    setBusy(true)
    try {await commit({...v,name:v.name.trim(),caregiver:v.caregiver.trim(),relation:v.relation.trim()});setSuccess(true)}
    catch{setError('설정을 저장하지 못했어요. 다시 시도해 주세요.')}finally{setBusy(false)}
  }
  return <div className="settings-page"><button className="return-link" onClick={()=>navigate('home')}><Icon name="back" size={16}/>보호자 홈</button>
    <div className="page-title"><div className="eyebrow"><span/>우리 가족 돌봄 공간</div><h1>가족 및 공유 설정</h1>
      <p>돌봄에 필요한 항목과 가족에게 보여줄 기록을 선택하세요.</p></div>
    <div className="demo-note"><Icon name="shield" size={18}/><span>{demo?<><strong>체험 가족 공간</strong> · 설정은 이 체험 안에서만 반영돼요.</>:<><strong>어르신의 공유 설정</strong> · 선택한 항목만 연결된 보호자가 확인하고 기록할 수 있어요.</>}</span></div>
    <form onSubmit={submit}><div className="settings-grid"><section className="settings-card"><h2><Icon name="users"/>가족 정보</h2>
      <div className="form-two"><label>어르신 이름<input maxLength={30} value={v.name} onChange={e=>change('name',e.target.value)}/></label>
        <label>가족 호칭<input maxLength={15} value={v.relation} onChange={e=>change('relation',e.target.value)}/></label></div>
      <label>보호자 이름<input maxLength={30} value={v.caregiver} onChange={e=>change('caregiver',e.target.value)}/></label>
      <label>가족 연락처 <small>선택</small><input type="tel" value={v.contact} onChange={e=>change('contact',e.target.value)} placeholder="010-0000-0000"/></label>
      <p className="form-hint">어르신 모드의 가족 전화 버튼에서 사용해요.</p>
    </section><section className="settings-card"><h2><Icon name="clipboard"/>개인별 안부 질문</h2>
      <label>직접 확인한 질환<input value={v.diagnosis} maxLength={120} onChange={e=>change('diagnosis',e.target.value)}/></label>
      <div className="condition-setting"><h3>오늘의 생활 질문</h3>
        <p>{v.heartFailureMode==='example'?'현재는 체험 가족의 심부전 예시 질문을 보여드려요.':
          v.heartFailureMode==='confirmed'?'확인된 심부전에 따라 숨참과 발목 붓기를 번갈아 물어요.':'심부전 질문을 사용하지 않아요.'}</p>
        <label className="rule-check"><input type="checkbox" checked={v.heartFailureMode==='confirmed'}
          onChange={e=>{const confirmed=e.target.checked;setV(s=>({...s,heartFailureMode:confirmed?'confirmed':'off',
            conditionCheckedOn:confirmed?today():''}));setSuccess(false)}}/>진료팀에서 심부전을 확인받았어요</label>
        {v.heartFailureMode==='example'&&<button type="button" onClick={()=>change('heartFailureMode','off')}>예시 질문 끄기</button>}
      </div>
      <p>‘불편해요’를 눌렀을 때 표시할 증상이에요. 약 이름으로 질환을 추정하지 않아요.</p>
      <div className="choice-chips">{['숨참','발목 붓기','어지러움','누울 때 불편함','피로감','식욕 저하'].map(q=>
        <button type="button" key={q} className={v.questions.includes(q)?'chosen':''} aria-pressed={v.questions.includes(q)}
          onClick={()=>change('questions',v.questions.includes(q)?v.questions.filter(s=>s!==q):[...v.questions,q])}>
          <Icon name={v.questions.includes(q)?'check':'plus'} size={13}/>{q}</button>)}</div>
    </section><section className="settings-card"><h2><Icon name="shield"/>기록 공유</h2>
      <div className="toggle-line"><div><strong>보호자에게 기록 보여주기</strong><p>꺼도 기존 기록은 삭제되지 않아요.</p></div>
        <button type="button" className={'switch '+(v.consent?'on':'')} role="switch" aria-label="가족 기록 공유" aria-checked={v.consent}
          onClick={()=>change('consent',!v.consent)}><span/></button></div>
      <div className="scope-list">{groups.map(([label,kinds])=><label key={label}><input type="checkbox" disabled={!v.consent}
        checked={v.shared.includes(kinds[0])} onChange={()=>change('shared',v.shared.includes(kinds[0])?
          v.shared.filter(k=>!kinds.includes(k)):[...v.shared,...kinds])}/>{label}</label>)}</div>
    </section><section className="settings-card"><h2><Icon name="bell"/>돌봄 알림</h2>
      <div className="toggle-line"><div><strong>앱 안에서 알림 보기</strong><p>안부 응답, 미확인 복약, 다가오는 진료를 모아 봐요.</p></div>
        <button type="button" className={'switch '+(v.remind?'on':'')} role="switch" aria-label="앱 내 알림" aria-checked={v.remind}
          onClick={()=>change('remind',!v.remind)}><span/></button></div>
      <WeightRuleField value={v} onChange={(weightDays,weightRise)=>{
        setV(s=>({...s,weightDays,weightRise}));setSuccess(false)
      }}/>
      <div className="soft-note"><Icon name="info" size={16}/><p>기록이 없는 날을 이상 증상으로 판단하지 않아요. 문자나 이메일은 발송되지 않아요.</p></div>
    </section></div>{error&&<p className="form-error" role="alert">{error}</p>}
      <div className="settings-save">{success&&<span role="status"><Icon name="check" size={16}/>설정을 저장했어요</span>}
        <button className="primary-btn" disabled={busy}>{busy?'저장 중…':'설정 저장'}</button></div>
    </form></div>
}
