import {useMemo,useState} from 'react'
import {today,type Entry,latest} from '../lib/care'
import Icon from './Icon'
const measures=[['체중','kg'],['수축기 혈압','mmHg'],['수분 섭취량','mL']]
function dayAt(off:number) {
  const d=new Date(today()+'T12:00:00');d.setDate(d.getDate()+off)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
export function TrendPanel({entries,navigate}:{entries:Entry[];navigate:(p:string)=>void}) {
  const [metric,setMetric]=useState(0)
  const [days,setDays]=useState(7)
  const [focus,setFocus]=useState(-1)
  const [name,unit]=measures[metric]
  const data=useMemo(()=>{
    const items=latest(entries.filter(r=>r.kind==='measurement'&&r.title===name))
    return Array.from({length:days},(_,i)=>{const day=dayAt(i-days+1);return {day,row:items.find(r=>r.day===day)}})
  },[entries,name,days])
  const valid=data.filter(d=>d.row&&Number.isFinite(Number(d.row.value)))
  const values=valid.map(d=>Number(d.row.value))
  const last=valid[valid.length-1]?.row
  const delta=values.length>1?Number((values[values.length-1]-values[values.length-2]).toFixed(1)):null
  const inc=metric===0?0.2:metric===1?5:250
  const min=(Math.floor(Math.min(...values)/inc)-1)*inc
  const max=(Math.ceil(Math.max(...values)/inc)+1)*inc
  const left=33,right=594,top=11,bottom=98
  const x=(i:number)=>left+(right-left)*i/(days-1)
  const y=(v:number)=>bottom-(v-min)/(max-min)*(bottom-top)
  const segments:{x:number;y:number}[][]=[]
  let group:{x:number;y:number}[]=[]
  data.forEach((d,i)=>{
    if(d.row){group.push({x:x(i),y:y(Number(d.row.value))})}
    else if(group.length){segments.push(group);group=[]}
  });if(group.length)segments.push(group)
  const paths=segments.map(g=>g.reduce((p,pt,i)=>i===0?`M${pt.x},${pt.y}`:
    `${p} C${(pt.x+g[i-1].x)/2},${g[i-1].y} ${(pt.x+g[i-1].x)/2},${pt.y} ${pt.x},${pt.y}`,''))
  return <section className="panel trend-panel"><div className="panel-heading"><div className="section-icon purple">
    <Icon name="activity" size={19}/></div><h2>최근 건강 변화</h2><label className="range-select">
    <Icon name="calendar" size={13}/><select aria-label="건강 변화 기간" value={days}
      onChange={e=>{setDays(Number(e.target.value));setFocus(-1)}}><option value="7">최근 7일</option>
        <option value="14">최근 14일</option><option value="30">최근 30일</option></select><Icon name="down" size={12}/></label></div>
    <div className="chart-controls"><div className="metric-tabs" aria-label="측정 항목">{measures.map(([label],i)=><button key={label}
      aria-pressed={metric===i} className={metric===i?'active':''} onClick={()=>{setMetric(i);setFocus(-1)}}>
      {label==='수축기 혈압'?'혈압':label==='수분 섭취량'?'수분 섭취':label}</button>)}</div>
    {last&&<div className="chart-stat"><b>{last.value}</b><span>{unit}</span>
      {delta!==null&&<small>이전 기록 대비 <em>{delta===0?'변화 없음':`${delta>0?'+':'−'}${Math.abs(delta)} ${unit}`}</em></small>}
    </div>}</div>{last?<><div className="chart-area">
      {focus>=0&&data[focus]?.row&&<div className="chart-tooltip" style={{left:`${Math.min(80,Math.max(12,focus/(days-1)*100))}%`}}>
        {data[focus].day.slice(5).replace('-','/')} · {data[focus].row?.value} {unit}</div>}
      <svg viewBox="0 0 610 122" preserveAspectRatio="none" role="img" aria-label={`${name} 최근 ${days}일 추이, 최근값 ${last.value}${unit}`}>
        <defs><linearGradient id="line-area" x2="0" y2="1"><stop stopColor="#b295ec" stopOpacity=".25"/>
          <stop offset="1" stopColor="#b295ec" stopOpacity=".015"/></linearGradient></defs>
        {[0,1,2,3].map(i=>{const v=min+(max-min)*i/3;const pos=y(v);return <g key={i}>
          <line x1={left} x2="604" y1={pos} y2={pos} stroke="#e7e6ed" strokeDasharray="3 4"/>
          <text x="0" y={pos+3} className="axis-label">{metric===0?v.toFixed(1):Math.round(v)}</text></g>})}
        {paths.map((p,i)=><g key={i}><path d={`${p} L${segments[i][segments[i].length-1].x},${bottom} L${segments[i][0].x},${bottom}Z`}
          fill="url(#line-area)"/><path d={p} stroke="#9b7bdd" strokeWidth="2.6" fill="none"/></g>)}
        {data.map((d,i)=><g key={d.day}>{d.row&&<><circle cx={x(i)} cy={y(Number(d.row.value))} r={i===days-1?4.8:3.2}
          fill="white" stroke="#9872da" strokeWidth="2.3"/>
          <circle cx={x(i)} cy={y(Number(d.row.value))} r="13" fill="transparent" tabIndex={0}
            aria-label={`${d.day}, ${d.row.value}${unit}`} onFocus={()=>setFocus(i)} onBlur={()=>setFocus(-1)}
            onMouseEnter={()=>setFocus(i)} onMouseLeave={()=>setFocus(-1)} onClick={()=>setFocus(focus===i?-1:i)}/></>}
          {(i===days-1||i%Math.ceil(days/7)===0)&&<text x={x(i)} y="118" textAnchor="middle" className="axis-label">
            {d.day.slice(5).replace('-','/')}</text>}</g>)}
      </svg></div></>:<div className="chart-empty"><Icon name="chart" size={26}/><span>이 기간의 {name} 기록이 없어요.</span>
        <button onClick={()=>navigate('measure')}>첫 측정값 기록하기 <Icon name="arrow" size={14}/></button></div>}
    <button className="panel-footer" onClick={()=>navigate('history')}><span>건강 기록 전체 보기</span><Icon name="arrow" size={15}/></button>
  </section>
}
