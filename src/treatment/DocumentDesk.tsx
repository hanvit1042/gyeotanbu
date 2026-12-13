import {useState,type FormEvent} from 'react'
import {Modal} from '../components/Modal'
import Icon from '../components/Icon'
import {draft,type CareProps} from '../lib/care'
import {useFamily} from '../lib/family'
import './documentDesk.css'
const types=['퇴원 안내문','검사 안내문','진료 소견서','진료비 영수증','기타 병원 문서']
export function DocumentDesk({navigate,save,notify,elder=false,owner=false}:CareProps&{elder?:boolean;owner?:boolean}){
  const f=useFamily()
  const shared=(k:string)=>elder||owner||(f.consent&&f.shared.includes(k))
  const [open,setOpen]=useState(false)
  return <section className="doc-desk"><button className="return-link" onClick={()=>navigate(elder?'elder':'home')}><Icon name="back" size={16}/>돌봄 홈</button>
    <div className="page-title"><div className="eyebrow"><span/>우리 가족 진료 수첩</div><h1>병원 문서 정리</h1><p>문서 전체가 아니라, 다음 돌봄에 필요한 내용만 남겨요.</p></div>
    <aside className="doc-notice"><Icon name="file" size={25}/><div><strong>휴대폰에서 인식한 글자를 이용해요</strong><p>사진 앱의 텍스트 복사로 필요한 부분만 가져오세요. 여기서 사진을 촬영하거나 업로드하지 않아요. 환자번호와 주민등록번호는 제외해 주세요.</p></div></aside>
    <div className="doc-destinations">{[
      ['calendar','예약 안내문','진료 일정','진료 날짜·시각과 병원, 진료과를 확인해 가족 달력에 남겨요.','appointments','appointment'],
      ['pill','처방전·복약안내문','복약 관리','약 한 가지씩 문서와 대조해 약봉투별 복약표를 채워요.','meds','prescription'],
      ['note','검사·퇴원 안내 등','가족 메모','준비물이나 다음에 물어볼 내용만 골라 가족 메모로 보관해요.','document-note','note'],
    ].map(([icon,title,dest,body,route,scope])=><article className="doc-choice" key={dest}><span className={'doc-icon is-'+scope}><Icon name={icon} size={23}/></span><small>저장 위치 · {dest}</small><h2>{title}</h2><p>{body}</p>
       <button className="secondary-btn" disabled={!shared(scope)} onClick={()=>route==='document-note'?setOpen(true):navigate(route)}>{!shared(scope)?'공유되지 않은 항목':route==='document-note'?'필요한 내용 선택':dest+' 열기'}{shared(scope)&&<Icon name="arrow" size={16}/>}</button></article>)}</div>
    <p className="doc-footnote"><Icon name="shield" size={15}/>확정한 내용만 기록에 남아요. 작성 중인 문서 원문은 서버에 보내지 않아요.</p>
    {open&&<DocumentMemo close={()=>setOpen(false)} save={save} author={elder?f.name:f.caregiver} done={()=>{setOpen(false);notify('선택한 내용을 가족 메모에 저장했어요.');navigate('notes')}}/>}
  </section>
}
function DocumentMemo({close,done,save,author}:{close:()=>void;done:()=>void;save:CareProps['save'];author:string}){
  const [type,setType]=useState(types[0])
  const [text,setText]=useState('')
  const [lines,setLines]=useState<string[]>([])
  const [chosen,setChosen]=useState<number[]>([])
  const [preview,setPreview]=useState(false)
  const [checked,setChecked]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  function read(){
    const out=[...new Set(text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))]
    if(!out.length){setError('가져올 안내 문구를 한 줄 이상 입력해 주세요.');return}
    setLines(out);setChosen([]);setChecked(false);setError('');setPreview(true)
  }
  async function submit(e:FormEvent){
    e.preventDefault();if(busy)return
    if(!preview){read();return}
    const detail=lines.filter((_,i)=>chosen.includes(i)).join('\n')
    if(!detail||detail.length>400||!checked){setError(!detail?'남길 문구를 한 줄 이상 선택해 주세요.':detail.length>400?'메모는 400자 이내로 문구를 줄여 주세요.':'문서와 선택한 문구를 확인해 주세요.');return}
    setBusy(true);setError('')
    try{await save(draft('note',{title:type+' · 확인한 안내',detail,author,meta:{source:'actual',documentType:type,input:'문서 글자 대조'}}));done()}
    catch{setError('메모를 저장하지 못했어요. 공유 범위와 연결을 확인해 주세요.')}
    finally{setBusy(false)}
  }
  return <Modal title="문서에서 메모 남기기" close={()=>{if(!busy)close()}}><p className="dialog-desc">검사 결과나 질환을 자동 판정하지 않아요. 공유할 문구만 선택해 주세요.</p>
    <form className="modal-form" onSubmit={submit}><label>문서 종류<select value={type} disabled={busy} onChange={e=>{setType(e.target.value);setChecked(false)}}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
      {!preview?<label>인식한 안내 문구<textarea rows={6} value={text} maxLength={5000} onChange={e=>{setText(e.target.value);setError('')}} placeholder="필요한 부분만 한 줄씩 붙여 넣으세요."/></label>:
        <><p className="dialog-desc">가족 메모에 저장할 줄을 고르세요. 선택하지 않은 줄은 저장하지 않아요.</p><div className="doc-excerpts">{lines.map((line,i)=><label key={i}><input type="checkbox" disabled={busy} checked={chosen.includes(i)} onChange={e=>{setChosen(v=>e.target.checked?[...v,i]:v.filter(n=>n!==i));setChecked(false);setError('')}}/>{line}</label>)}</div>
        <label className="doc-confirm"><input type="checkbox" checked={checked} disabled={busy} onChange={e=>setChecked(e.target.checked)}/>원본과 대조하고 개인정보를 제외했어요.</label></>}
      {error&&<p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions"><button type="button" className="secondary-btn" disabled={busy} onClick={preview?()=>{setPreview(false);setError('')}:close}>{preview?'원문 수정':'취소'}</button><button className="primary-btn" disabled={busy}>{busy?'저장 중…':preview?'선택한 문구 저장':'남길 문구 고르기'}</button></div>
    </form></Modal>
}
