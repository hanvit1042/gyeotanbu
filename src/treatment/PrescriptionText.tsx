import {useState} from 'react'
import Icon from '../components/Icon'
import {parseRxText,type RxTextFields} from './rxText'
export function PrescriptionText({onUse}:{onUse:(f:RxTextFields)=>void}){
  const [text,setText]=useState('')
  const [status,setStatus]=useState('')
  return <details className="tr-product-lookup"><summary><Icon name="file" size={16}/> 문서 글자 가져오기</summary>
    <p className="form-hint">휴대폰에서 인식한 약 한 가지의 문구만 붙여 넣으세요. 약품명·1회량·복용 시간처럼 항목명이 있는 값을 옮겨요. 사진과 원문은 저장하지 않아요.</p>
    <label>처방 문구<textarea value={text} rows={4} maxLength={4000} onChange={e=>{setText(e.target.value);setStatus('')}}
      placeholder={'약품명: 문서에 적힌 이름\n1회량: 문서에 적힌 양\n복용 시간: 문서에 적힌 시점'}/></label>
    <p className="form-hint">초안을 적용하면 아래 입력란을 새 초안으로 교체해요. 비어 있는 항목은 원본을 보고 채워 주세요.</p>
    <button className="tr-quiet" type="button" onClick={()=>{const result=parseRxText(text)
      if(result.error){setStatus(result.error);return}
      onUse(result.data);setStatus('초안을 옮겼어요. 원문과 아래 약명·양·시간을 대조해 주세요.')
    }}>문구에서 초안 채우기</button><p className="form-hint" role="status">{status}</p>
  </details>
}
