import { api } from './api'
export type Account={role:'guest'|'elder'|'guardian'|'demo';login:string;name:string;connected:boolean;
  tag?:string;needsSignupCode?:boolean;members:{id:number;name:string;login:string}[];invites:{id:number;target:string;expires:number}[]}
export const guest:Account={role:'guest',login:'',name:'',connected:false,members:[],invites:[]}
export async function accountRequest<T=Account>(path:string,method='GET',body?:unknown):Promise<T>{
  const r=await api(path,{method,cache:'no-store',headers:{'Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  let data
  try {data=await r.json()}catch{throw new Error('연결을 확인하고 다시 시도해 주세요.')}
  if(!r.ok)throw new Error(typeof data.detail==='string'?data.detail:'입력한 내용을 확인해 주세요.')
  return data as T
}
