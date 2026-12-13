import {useState} from 'react'
import {type Family} from '../lib/family'
import Icon from './Icon'
export function WeightRuleField({value,onChange}:{
  value:Family;onChange:(days:string,rise:string)=>void
}) {
  const [enabled,setEnabled]=useState(Boolean(value.weightRise))
  return <div className="weight-rule"><label className="rule-check">
    <input type="checkbox" checked={enabled} onChange={e=>{
      setEnabled(e.target.checked)
      if(!e.target.checked)onChange('','')
    }}/><span>진료팀이 정해 준 체중 확인 기준이 있어요</span></label>
    {enabled&&<><div className="form-two"><label>비교 기간 (일)
      <input type="number" inputMode="numeric" min="1" max="30" step="1" required
        placeholder="안내받은 일수" value={value.weightDays||''}
        onChange={e=>onChange(e.target.value,value.weightRise||'')}/></label>
      <label>체중 증가량 (kg)
        <input type="number" inputMode="decimal" min="0.01" max="50" step="0.01" required
          placeholder="안내받은 변화량" value={value.weightRise||''}
          onChange={e=>onChange(value.weightDays||'',e.target.value)}/></label></div>
      <p>오늘과 지정한 날짜의 체중 기록이 모두 있고 기준 이상 증가하면 앱 내 알림에 표시해요. 진료팀에게 들은 수치만 입력해 주세요.</p></>}
  </div>
}
