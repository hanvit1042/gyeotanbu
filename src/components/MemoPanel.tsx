import {useState} from 'react'
import {latest,today,timeLabel,draft,type CareProps} from '../lib/care'
import {useFamily} from '../lib/family'
import Icon from './Icon'
import {Modal} from './Modal'
export function MemoPanel({entries,save,navigate,notify}:CareProps) {
  const f=useFamily()
  const [open,setOpen]=useState(false)
  const [memo,setMemo]=useState('')
  const [status,setStatus]=useState('통화했어요')
  const [err,setErr]=useState('')
  const [busy,setBusy]=useState(false)
  const notes=latest(entries.filter(r=>r.kind==='note')).slice(0,2)
  async function post(e:React.FormEvent) {
    e.preventDefault()
    if(!memo.trim()){setErr('가족에게 남길 메모를 입력해 주세요.');return}
    setBusy(true);setErr('')
    try {await save(draft('note',{title:status,detail:memo.trim(),author:f.caregiver}));setOpen(false);setMemo('');notify('가족 메모를 남겼어요.')}
    catch{setErr('저장하지 못했어요. 메모를 지우지 않고 다시 시도할 수 있어요.')}
    finally{setBusy(false)}
  }
  const shared=f.consent&&f.shared.includes('note')
  return <section className="panel memo-panel"><div className="panel-heading"><div className="section-icon apricot"><Icon name="note" size={18}/></div>
    <h2>가족 돌봄 메모</h2><button className="small-link" onClick={()=>navigate('notes')}>전체 보기<Icon name="chevron" size={12}/></button></div>
    <div className="memo-feed">{notes.length?notes.map((n,i)=><article className="memo-item" key={n.id}>
      <span className={'memo-avatar '+(i===0?'lilac':'sage')}><Icon name="user" size={18}/></span>
      <div className="memo-content"><div className="memo-meta"><strong>{n.author}</strong>
        <span className={'note-badge '+(i===0?'green':'violet')}>{n.title}</span><time>{n.day===today()?'오늘':n.day.slice(5).replace('-','/')} {n.time}</time></div>
        <p>{n.detail||n.value}</p></div></article>):<div className="memo-empty"><Icon name="note"/>
        <p>{shared?'아직 남긴 가족 메모가 없어요.':'가족 메모 공유가 꺼져 있어요.'}</p></div>}</div>
    <button className="new-memo" onClick={()=>{if(!shared){navigate('settings');return}setOpen(true);setErr('')}}>
      <Icon name={shared?'plus':'settings'} size={15}/>{shared?'메모 남기기':'공유 설정 확인'}</button>
    {open&&<Modal title="가족 메모 남기기" close={()=>{if(!busy)setOpen(false)}}>
      <p className="dialog-desc">다른 가족이 이어서 돌볼 수 있도록 확인한 내용을 남겨요.</p>
      <form className="modal-form" onSubmit={post}><label>확인한 일<select value={status} onChange={e=>setStatus(e.target.value)}>
        {['통화했어요','내가 전화할게요','병원에 문의했어요','진료 준비','가족 메모'].map(s=><option key={s}>{s}</option>)}</select></label>
        <label>메모<textarea autoFocus rows={4} value={memo} maxLength={1000} onChange={e=>{setMemo(e.target.value);setErr('')}}
          placeholder="오늘 통화하며 확인한 내용을 남겨주세요."/></label>
        <small className="form-hint">{f.caregiver} 보호자 · {timeLabel(new Date().toTimeString().slice(0,5))}</small>
        {err&&<p role="alert" className="form-error">{err}</p>}
        <div className="dialog-actions"><button type="button" className="secondary-btn" disabled={busy} onClick={()=>setOpen(false)}>취소</button>
          <button className="primary-btn" disabled={busy}>{busy?'저장 중…':'메모 저장'}</button></div>
      </form></Modal>}
  </section>
}
