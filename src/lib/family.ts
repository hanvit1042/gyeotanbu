import {createContext,useContext} from 'react'
export type Family = {
  name:string; relation:string; caregiver:string; consent:boolean;
  questions:string[]; remind:boolean; shared:string[]; contact:string; diagnosis:string
  weightDays?:string; weightRise?:string
  heartFailureMode?:'off'|'example'|'confirmed'; conditionCheckedOn?:string
}
export const defaultFamily:Family={name:'김정자',relation:'어머니',caregiver:'김지은',consent:true,
  questions:['숨참','발목 붓기','어지러움'],remind:true,
  shared:['checkin','dailyAnswer','dose','measurement','note','prescription','appointment','rxchange','question'],
  heartFailureMode:'example',conditionCheckedOn:'',
  contact:'',diagnosis:'AL 아밀로이드증 · 심부전'}
export const FamilyContext=createContext<Family>(defaultFamily)
export const useFamily=()=>useContext(FamilyContext)
