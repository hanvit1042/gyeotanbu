import { useId } from 'react'
export function CareArt({kind}:{kind:'checkin'|'meds'|'measure'|'appointment'}) {
  const id=useId().replace(/:/g,'')
  const g=(s:string)=>`url(#${id+s})`
  return <svg className={'care-art '+kind} viewBox="0 0 90 72" aria-hidden="true" fill="none">
    <defs>{[
      ['mint','#a5e5cb','#4fb497'],['paper','#fffffd','#e4eeed'],['clip','#a1dbc7','#57b594'],
      ['blue','#acd4ff','#6996e7'],['bluecap','#8ebdff','#5b8ed9'],['label','#f6fcff','#dce9ff'],
      ['lilac','#c5acf3','#9375ca'],['lav','#f1e6ff','#bd9ee7'],['orange','#ffbf91','#ed9660'],
      ['yellow','#ffdfb9','#f5c697'],['ring','#b5b9c8','#78849c'],['pill','#99cafa','#548cd0']
    ].map(([n,a,b])=><linearGradient key={n} id={id+n} x1="0" y1="0" x2=".8" y2="1">
      <stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>)}
      <filter id={id+'blur'} x="-50%" y="-150%" width="200%" height="400%"><feGaussianBlur stdDeviation="2.6"/></filter>
    </defs>
    <ellipse cx="43" cy="63" rx="24" ry="3.8" fill={['#bad2c7','#b9ceda','#cdbfd9','#decbbb'][['checkin','meds','measure','appointment'].indexOf(kind)]} opacity=".55" filter={g('blur')}/>
    {kind==='checkin'&&<g transform="rotate(-9 42 35) skewY(2)">
      <rect x="20" y="10" width="43" height="50" rx="6" fill="#56a78b"/>
      <rect x="18" y="8" width="43" height="50" rx="6" fill={g('mint')}/>
      <rect x="22" y="11" width="35" height="42" rx="3" fill={g('paper')}/>
      <rect x="30" y="5" width="20" height="9" rx="3.4" fill="#489c83"/><rect x="29" y="4" width="20" height="8" rx="3.5" fill={g('clip')}/>
      <path d="m27 24 2 2 4-5m-6 14 2 2 4-5m-6 14 2 2 4-5" stroke="#53b494" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M38 24h12m-12 10h12m-12 10h9" stroke="#bdd6cc" strokeWidth="2.8" strokeLinecap="round"/>
      <circle cx="60" cy="49" r="11" fill="#53ac8e"/><circle cx="59" cy="47" r="10.8" fill={g('mint')}/>
      <path d="m54 47 3.8 3.5 6.2-7" stroke="white" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/>
    </g>}
    {kind==='meds'&&<g transform="rotate(-8 40 35)">
      <path d="M29 19h24v6q8 3 8 10v21q0 7-8 7H27q-7-1-7-7V33q1-6 9-8z" fill={g('blue')}/>
      <path d="M25 34q14 5 34 0v19q-16 5-36-1V36q0-2 2-2z" fill={g('label')}/>
      <path d="M38 38h6v4h4v6h-4v4h-6v-4h-4v-6h4z" fill="#6c9fe8"/>
      <rect x="25" y="8" width="32" height="16" rx="4" fill={g('bluecap')}/>
      <ellipse cx="41" cy="9" rx="15.5" ry="3.5" fill="#b4d5ff"/>
      {[29,33,37,41,45,49,53].map(x=><path key={x} d={`M${x} 13v7`} stroke="#c3deff" strokeOpacity=".5" strokeWidth="1.3"/>)}
      <g transform="translate(54 48) rotate(30)"><rect width="25" height="11" rx="5.5" fill={g('paper')}/>
        <path d="M13 0H6a5.5 5.5 0 0 0 0 11h7z" fill={g('pill')}/></g>
    </g>}
    {kind==='measure'&&<g transform="rotate(-8 43 36)">
      <path d="m20 23 4-8q2-4 7-4l21 2q4 0 6 5l6 29q1 6-3 10l-29 6q-7 1-9-6l-6-27z" fill={g('lilac')}/>
      <path d="m22 21 29-5q5-1 7 5l6 25q1 6-4 7l-28 6q-6 1-7-5l-7-26q-1-6 4-7z" fill={g('lav')}/>
      <rect x="24" y="24" width="27" height="19" rx="4" transform="rotate(-11 24 24)" fill="#9b8bb6"/>
      <rect x="26" y="25" width="23" height="15" rx="2.5" transform="rotate(-11 26 25)" fill="#e8e3f2"/>
      <path d="m29 32 5-1 2-4 3 7 2-5 6-1" stroke="#9d89b7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="44" cy="48" rx="5" ry="3.5" fill="#a18ac6"/><ellipse cx="43" cy="47" rx="5" ry="3.2" fill="#f6f0ff"/>
      <path d="M62 35c14 6 10 28 1 25-7-2-5-10-1-13" stroke="#b4a2ca" strokeWidth="3.7" strokeLinecap="round"/>
    </g>}
    {kind==='appointment'&&<g transform="rotate(-8 44 36)">
      <path d="m58 17 13 39-16 3z" fill={g('yellow')}/>
      <rect x="19" y="12" width="44" height="47" rx="5" fill="#d4bda9"/>
      <rect x="17" y="10" width="44" height="46" rx="5" fill={g('paper')}/>
      <path d="M17 16q0-6 6-6h32q6 0 6 6v9H17z" fill={g('orange')}/>
      {[27,49].map(x=><g key={x}><ellipse cx={x} cy="16" rx="3" ry="2.6" fill="#e49160"/>
        <rect x={x-2} y="6" width="4.5" height="12" rx="2.2" fill={g('ring')}/></g>)}
      {[0,1,2,3,4,5].map(n=><rect key={n} x={23+n%3*10} y={30+Math.floor(n/3)*9} width="6" height="5" rx="1.2" fill={n===4?'#f2a679':'#dce0e2'}/>)}
      <circle cx="60" cy="50" r="10" fill={g('orange')}/><path d="M60 44v6l4 2" stroke="white" strokeWidth="2.3" strokeLinecap="round"/>
    </g>}
  </svg>
}
