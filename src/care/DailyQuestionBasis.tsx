import Icon from '../components/Icon'
function httpsUrl(value:string) {
  try {const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}
  catch {return ''}
}
export function DailyQuestionBasis({basis,reason,sourceLabel,sourceUrl,checkedAt,ruleId,example,showPrescription=true,expanded=false}:{
  basis?:string;reason?:string;sourceLabel?:string;sourceUrl?:string;checkedAt?:string;ruleId?:string;example:boolean;
  showPrescription?:boolean;expanded?:boolean
}) {
  const drug=basis==='drug'
  const sourceLink=httpsUrl(sourceUrl||'')
  return <details className="daily-basis" open={expanded||undefined}>
    <summary>왜 물었나요?</summary>
    <div className="daily-basis-body">
      <span className="daily-basis-kind"><Icon name={drug?'pill':'heart'} size={15}/>{drug?'처방약 근거':basis==='condition'?'확인된 질환 근거':'근거 분류 없음'}{example?' · 시연 예시':''}</span>
      {drug&&!showPrescription?<p>처방 공유가 꺼져 있어 품목과 근거 자료를 볼 수 없어요.</p>:<>
        <p>{reason||'이 기록에 저장된 질문 선택 사유가 없어요.'}</p>
        <dl><div><dt>출처</dt><dd>{sourceLink?<a href={sourceLink} target="_blank" rel="noopener noreferrer">{sourceLabel||'근거 자료'} <Icon name="external" size={13}/><span> (새 창)</span></a>:sourceLabel||'미기록'}</dd></div>
          <div><dt>근거 확인일</dt><dd>{checkedAt||'미기록'}</dd></div>
          {ruleId&&<div><dt>질문 규칙 ID</dt><dd>{ruleId}</dd></div>}</dl>
      </>}
      <p>일상 관찰에 참고한 근거예요. 이 답만으로 약이 원인인지 판정하거나 복약 변경을 권하지 않아요.</p>
    </div>
  </details>
}
