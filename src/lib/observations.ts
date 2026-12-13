import {latest,today,type Entry} from './care'
import type {Family} from './family'
// Display user-entered observations instead of mixing them with a fictional baseline.
export function overviewRecords(entries:Entry[]) {
  const group=(r:Entry)=>r.kind==='measurement'?r.kind+':'+r.title:r.kind
  const userGroups=new Set(entries.filter(r=>r.meta.source!=='sample').map(group))
  return entries.filter(r=>r.meta.source!=='sample'||!userGroups.has(group(r)))
}
export function weightReview(entries:Entry[],family:Family) {
  const days=Number(family.weightDays)
  const limit=Number(family.weightRise)
  if(!family.remind||!family.shared.includes('measurement')||!(days>=1&&days<=30&&limit>0))return null
  const now=today()
  const before=new Date(now+'T12:00:00')
  before.setDate(before.getDate()-days)
  const day=[before.getFullYear(),String(before.getMonth()+1).padStart(2,'0'),String(before.getDate()).padStart(2,'0')].join('-')
  const weights=latest(entries.filter(r=>r.kind==='measurement'&&r.title==='체중'&&r.meta.source!=='sample'))
  const a=weights.find(r=>r.day===day),b=weights.find(r=>r.day===now)
  if(!a||!b)return null
  const change=Number((Number(b.value)-Number(a.value)).toFixed(2))
  return change>=limit?{before:a,after:b,change,days}:null
}
