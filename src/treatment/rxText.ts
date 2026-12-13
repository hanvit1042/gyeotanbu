// Only whole, explicitly labelled lines from one dispensed item are transferable.
export type RxTextFields={drug:string;dose:string;period:string;detail:string;title:string}
const fields:Record<keyof RxTextFields,RegExp>={
  drug:/^(?:약품명|제품명|약명|의약품명)\s*[:：]\s*(.+)$/,
  dose:/^(?:1회\s*(?:복용량|투여량)|1회량)\s*[:：]\s*(.+)$/,
  period:/^(?:복용\s*(?:시간|시점)|투여\s*시점)\s*[:：]\s*(.+)$/,
  detail:/^(?:병원명|진료과|처방기관)\s*[:：]\s*(.+)$/,
  title:/^(?:약봉투\s*(?:이름|명))\s*[:：]\s*(.+)$/,
}
export function parseRxText(raw:string){
  const empty:RxTextFields={drug:'',dose:'',period:'',detail:'',title:''}
  if(raw.length>4000)return {data:empty,error:'약 한 가지의 안내 부분만 복사해 주세요.'}
  const lines=raw.split(/\r?\n/).map(v=>v.trim())
  const seen=(k:keyof RxTextFields)=>lines.map(line=>fields[k].exec(line)?.[1]?.trim()).filter((v):v is string=>!!v)
  const names=seen('drug')
  if(names.length!==1||/[;,:：|/]/.test(names[0])||/\s(?:외\s*\d|및|또는)\s*/.test(names[0]))return {data:empty,
    error:'‘약품명: …’으로 표시된 약 한 가지의 부분만 붙여 넣어 주세요. 여러 약은 하나씩 등록해요.'}
  const data={...empty}
  for(const k of Object.keys(fields) as (keyof RxTextFields)[]){
    const values=seen(k)
    if(values.length!==1||values[0].length>({drug:140,dose:80,detail:120,period:20,title:100}[k]))continue
    if(/(?:환자명|생년월일|주민번호|등록번호|연락처|\d{6}[- ]?\d{7}|[?？])/.test(values[0]))continue
    if(k==='period'&&!['아침','점심','저녁','취침 전'].includes(values[0]))continue
    if(k==='dose'&&!/^\d+(?:[./]\d+)?\s*(?:정|캡슐|포|봉|mL|ml|mg|g|μg|mcg)$/.test(values[0]))continue
    data[k]=values[0]
  }
  if(!data.drug)return {data:empty,error:'확실한 약명이 없어요. 약명을 처방 문서에서 직접 확인해 주세요.'}
  return {data,error:''}
}
