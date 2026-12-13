import { api } from './api'
export type Entry = {
  id: number; kind: string; day: string; time: string; title: string;
  value: string; detail: string; author: string; meta: Record<string,string>
}
export type Draft = Omit<Entry,'id'>
export type CareProps = {
  entries: Entry[]; save: (record: Draft, id?: number) => Promise<void>;
  remove: (id: number) => Promise<void>; navigate: (page:string) => void;
  notify: (message:string) => void
}
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
export function draft(kind:string, fields:Partial<Draft>):Draft {
  return {kind, day:today(), time:new Date().toTimeString().slice(0,5), title:'', value:'',
    detail:'',author:'보호자', meta:{},...fields}
}
export async function request<T>(path:string, method='GET', body?:unknown):Promise<T> {
  try {
    const res = await api(path, {method,headers:{'Content-Type':'application/json'},
      ...(body === undefined ? {} : {body:JSON.stringify(body)})})
    if(!res.ok){
      if(res.status===401||(res.status===403&&path.startsWith('care?')))window.dispatchEvent(new Event('care-access-change'))
      const data=await res.json().catch(()=>({}))
      throw new Error(typeof data.detail==='string'?data.detail:'기록을 불러오거나 저장하지 못했어요. 다시 시도해 주세요.')
    }
    return await res.json() as T
  } catch(e) { throw e instanceof Error ? e : new Error('연결을 확인해 주세요.') }
}
export function dateLabel(day:string, options:Intl.DateTimeFormatOptions={month:'long',day:'numeric',weekday:'long'}) {
  return new Date(day+'T12:00:00').toLocaleDateString('ko-KR',options)
}
export function timeLabel(t:string) {
  const [h,m]=t.split(':').map(Number)
  return `${h < 12 ? '오전':'오후'} ${h%12||12}:${String(m||0).padStart(2,'0')}`
}
export const latest=(rows:Entry[])=>[...rows].sort((a,b)=>
  (b.day+b.time).localeCompare(a.day+a.time)||b.id-a.id)
