import {useEffect,useState} from 'react'
import {Modal} from './Modal'
import Icon from './Icon'
import {request,dateLabel,timeLabel,type Entry} from '../lib/care'
import {useFamily} from '../lib/family'
import {DailyQuestionBasis} from '../care/DailyQuestionBasis'
import {kinds,sampleEntry} from '../records/common'
export function RecordDetail({row,close,remove,notify,showBasis=false}:{row:Entry;close:()=>void;remove:(id:number)=>Promise<void>;notify:(m:string)=>void;showBasis?:boolean}) {
  const family=useFamily()
  const daily=row.kind==='dailyAnswer'
  const [versions,setVersions]=useState<{entry:Entry;changedAt:string}[]>([])
  const [busy,setBusy]=useState(false)
  const [loaded,setLoaded]=useState(false)
  const [deleting,setDeleting]=useState(false)
  const [err,setErr]=useState('')
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    let live=true
    setLoaded(false);setErr('')
    request<{entry:Entry;changedAt:string}[]>('care/records/'+row.id+'/history')
      .then(res=>{if(live){setVersions(res);setLoaded(true)}})
      .catch(()=>{if(live)setErr('수정 이력을 불러오지 못했어요.')})
    return ()=>{live=false}
  },[row.id,attempt])
  async function erase(){
    setBusy(true);setErr('')
    try{await remove(row.id);notify('선택한 기록을 삭제했어요.');close()}
    catch{setErr('삭제되지 않았어요. 다시 시도해 주세요.')}
    finally{setBusy(false)}
  }
  return <Modal title={deleting?'이 기록을 삭제할까요?':'기록 자세히 보기'} close={()=>{if(!busy)close()}}>
    {deleting?<><p className="dialog-desc">‘{row.title}’ 기록 한 건과 이 기록의 수정 이력을 지워요. 삭제 후에는 되돌릴 수 없어요.</p>
      <div className="dialog-actions"><button className="secondary-btn" onClick={()=>setDeleting(false)} disabled={busy}>취소</button>
        <button className="danger-btn" onClick={erase} disabled={busy}>{busy?'삭제 중…':'기록 삭제'}</button></div></>:
      <><div className="record-summary"><span className="status-pill purple">{kinds[row.kind]?.label||'기록'} · {sampleEntry(row)?'시연 예시':'직접 입력'}</span>
        <h3>{row.title}</h3><strong>{daily?row.value==='미응답'?'미응답 · 건너뜀':`응답: ${row.value}`:`${row.value} ${row.meta.unit||''}`}</strong>{row.detail&&<p>{row.detail}</p>}</div>
        <dl className="info-list"><div><dt>관찰한 날</dt><dd>{dateLabel(row.day)}</dd></div>
          <div><dt>시각</dt><dd>{timeLabel(row.time)}</dd></div><div><dt>기록한 사람</dt><dd>{row.author}{daily&&row.meta.input?` · ${row.meta.input}`:''}</dd></div></dl>
        {daily&&<DailyQuestionBasis basis={row.meta.basis} reason={row.meta.reason} sourceLabel={row.meta.sourceLabel}
          sourceUrl={row.meta.sourceUrl} checkedAt={row.meta.checkedAt} ruleId={row.meta.ruleId} example={sampleEntry(row)}
          showPrescription={family.consent&&family.shared.includes('prescription')} expanded={showBasis}/>}
        <details className="record-revisions"><summary>수정 이력 {loaded?`${versions.length}건`:''}</summary>
          {err?<button className="return-link" onClick={()=>setAttempt(x=>x+1)}>다시 불러오기</button>:!loaded?<p>불러오는 중…</p>:
            !versions.length?<p>처음 저장한 뒤 수정하지 않은 기록이에요.</p>:versions.map((v,i)=><div key={i}>
              <b>{v.entry.title} · {v.entry.value}</b><p>{v.entry.detail}</p>
              <small>{v.entry.day} {v.entry.time} · {v.entry.author}의 수정 전 기록</small></div>)}
        </details><div className="dialog-actions">{!daily&&!sampleEntry(row)&&row.kind!=='prescription'&&
          <button className="delete-link" onClick={()=>setDeleting(true)}><Icon name="trash" size={14}/>기록 삭제</button>}
          <button className="primary-btn" onClick={close}>확인</button></div></>}
      {err&&<p className="form-error" role="alert">{err}</p>}
  </Modal>
}
