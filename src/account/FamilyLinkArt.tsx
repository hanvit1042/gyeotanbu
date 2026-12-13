import { useId } from 'react'
import './familyArt.css'

type PortraitPalette = { skin: string; hair: string; sweater: string }

function ElderPortrait({ skin, hair, sweater }: PortraitPalette) {
  return <>
    <path fill="#88839e" d="M55 58C52 44 54 31 65 24c10-7 25-8 35-2 13 2 22 14 22 29 0 13 0 24 5 31-5 2-11 2-15-1 0 4-1 6-4 8l-40 1c-1-3-4-5-5-10-4 4-9 4-13 3 6-7 7-16 5-25Z"/>
    <path fill={sweater} d="M29 113c2-11 10-19 24-24l20-8 28 1 20 7c15 5 24 13 28 24Z"/>
    <path d="M50 104c2-6 5-10 10-14m-5 18c2-6 6-12 10-16m49 0c5 4 8 9 10 15m-4-16c6 4 10 10 12 15" fill="none" stroke="#f3e9ff" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round"/>
    <path fill="#e7a99b" d="m75 68 24 1c-1 8-1 13 4 17-5 7-11 12-17 11-7-2-12-7-17-12 4-3 6-9 6-17Z"/>
    <path fill="#f8e6e2" d="M74 84c3 5 8 10 13 11 5 0 10-4 13-10l6 18-36 1Z"/>
    <path fill="#ded0ef" stroke="#a58abd" strokeWidth=".7" strokeLinejoin="round" d="M72 81c2 5 8 11 15 15l-9 8L65 87Zm29 1c-2 6-7 11-14 14l10 8 11-18Z"/>
    <path fill="#e9af9f" d="M65 53c-6-3-8 2-7 7 1 5 4 9 9 8l44-2c4-1 7-5 7-10 0-4-3-6-7-4Z"/>
    <path fill={skin} d="M63 45c1-13 10-22 24-22 15 0 25 7 27 21l-1 15c-1 10-5 17-12 22-6 5-14 6-21 2-10-5-16-12-17-23Z"/>
    <path fill="#dc938c" opacity=".45" d="M66 63c2-3 7-4 10-2 4 2 2 5-1 6-4 2-8 0-9-4Zm36-2c3-2 8-2 9 0s-1 5-5 5c-4 1-7-3-4-5Z"/>
    <path fill={hair} d="M60 66c-3-5-6-11-6-20 0-11 6-20 15-24 8-4 19-5 28-2 16 1 24 14 24 26-2 8-3 14-5 19-1-6-3-11-3-17-7-1-14-7-17-16-7 9-19 16-31 17 1 8-2 14-5 17Z"/>
    <path d="M60 43c2-13 12-20 25-21m-23 23c11-3 23-10 29-21m9 0c4 8 9 13 16 16m-58 8c1 4 1 7 0 10" fill="none" stroke="#fbf7fc" strokeOpacity=".64" strokeWidth="1.35" strokeLinecap="round"/>
    <path d="M71 52c2-1 6-2 9-1m18 0c3-2 6-2 9-1" fill="none" stroke="#867185" strokeWidth="1.2" strokeLinecap="round"/>
    <path d="M73 56c2-2 5-2 7 0m18-1c2-2 5-2 7 0" fill="none" stroke="#524253" strokeWidth="1.4" strokeLinecap="round"/>
    <path d="M70 59l-2 1m2 1-1 1m37-3 2 1m-22-2c-1 3-2 6 1 7h3m-10 4-2 3m21-4 2 3" fill="none" stroke="#b87d77" strokeWidth=".85" strokeLinecap="round"/>
    <path d="M81 71c4 3 10 4 16-1-2 5-5 7-9 7-3-1-6-3-7-6Z" fill="#9f5f65"/>
    <path d="M83 72c4 2 8 2 12-1" fill="none" stroke="#fff2e7" strokeWidth="1.1" strokeLinecap="round"/>
    <circle cx="62" cy="69" r="1.9" fill="#ffefcd"/>
    <circle cx="114" cy="67" r="1.9" fill="#ffefcd"/>
  </>
}

function CaregiverPortrait({ skin, hair, sweater }: PortraitPalette) {
  return <>
    <path fill={hair} d="M56 49c0-20 16-32 32-32 18 0 33 13 34 32 1 20 2 26 8 33-8 6-16 7-24 5l-35 3c-10 0-18-4-23-9 8-9 8-19 8-32Z"/>
    <path fill={sweater} d="M28 113c4-12 15-19 30-24l16-7 27-1 17 7c16 5 26 15 29 25Z"/>
    <path d="M48 105c1-5 4-10 8-13m64 1c5 4 8 8 10 13" fill="none" stroke="#668d79" strokeOpacity=".7" strokeWidth="1.15" strokeLinecap="round"/>
    <path fill="#d89780" d="m74 68 25-1c-1 10 0 15 6 18-3 8-12 12-19 11-8 0-14-5-17-11 4-4 6-8 5-17Z"/>
    <path d="M68 86c6 13 25 16 38 0" fill="none" stroke="#d0e4d6" strokeWidth="2.25" strokeLinecap="round"/>
    <path fill="#df9e85" d="M64 51c-4-4-9-1-9 4 0 5 4 11 9 11l43 1c5 0 9-5 9-10 1-5-3-7-7-5Z"/>
    <path fill={skin} d="M61 44c1-13 10-23 24-23 15 0 25 7 26 21l-1 17c-1 10-6 17-13 22-6 5-14 6-20 2-9-6-15-14-16-23Z"/>
    <path fill="#d8817f" opacity=".4" d="M62 63c1-2 6-3 9-1 3 1 2 4-1 5-3 1-8 0-8-4Zm34 1c1-3 8-4 10-2 2 3-2 5-5 5-4 0-6-1-5-3Z"/>
    <path fill={hair} d="M57 66c-2-5-3-12-2-21 1-16 15-29 32-28 16 0 29 11 33 23 4 14-1 31-8 41-4 3-9 5-13 5 9-9 14-24 12-36-11-4-18-12-22-21-4 8-14 16-26 20-1 7-2 14-6 17Z"/>
    <path d="M60 42c5-14 15-20 24-21m10 1c5 11 12 17 22 20m1 11c1 8-1 15-4 21" fill="none" stroke="#847181" strokeOpacity=".65" strokeWidth="1.4" strokeLinecap="round"/>
    <path d="M66 51c2-2 5-2 8-1m17 0c3-2 7-2 11 0" fill="none" stroke="#594452" strokeWidth="1.15" strokeLinecap="round"/>
    <path d="M67 56c1-2 4-2 6 0m19 0c2-2 5-2 7 0" fill="none" stroke="#493641" strokeWidth="1.4" strokeLinecap="round"/>
    <path d="M81 56c-1 3-2 7 1 8l3-.3" fill="none" stroke="#b97870" strokeWidth=".9" strokeLinecap="round"/>
    <path d="M76 70c5 3 11 3 17-1-1 4-4 7-8 7-4 0-7-2-9-6Z" fill="#a05a62"/>
    <path d="M78 71c4 1 8 2 13-1" fill="none" stroke="#fff2e7" strokeWidth="1.1" strokeLinecap="round"/>
    <path d="M111 63c3 0 4 2 4 4s-1 4-3 4-3-2-3-4" fill="none" stroke="#f7d79e" strokeWidth="1.35" strokeLinecap="round"/>
  </>
}

export function FamilyLinkArt() {
  const id = useId()
  const key = (part: string) => `${id}-family-${part}`
  const paint = (part: string) => `url(#${key(part)})`

  return <svg className="family-link-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 235" width="440" height="235" aria-hidden="true" focusable="false">
    <defs>
      {[
        ['paper', '#fffef9', '#fbf7f6'], ['halo', '#f3ebfc', '#ddd0f3'],
        ['elder-skin', '#ffdeca', '#ecad9e'], ['elder-hair', '#f4f0f5', '#a5a1b6'], ['elder-knit', '#d4beed', '#b196d0'],
        ['carer-skin', '#f8ceaf', '#e6a087'], ['carer-hair', '#5f4755', '#2f2839'], ['carer-knit', '#a9ccb4', '#7b9f8c'],
        ['link', '#a477eb', '#7746cc'],
      ].map(([name, light, dark]) => <linearGradient key={name} id={key(name)} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={light}/><stop offset="1" stopColor={dark}/>
      </linearGradient>)}
      <clipPath id={key('portrait')}><circle cx="88" cy="59" r="46"/></clipPath>
      <filter id={key('paper-shadow')} x="-16%" y="-18%" width="132%" height="143%">
        <feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#594178" floodOpacity=".14"/>
        <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#594178" floodOpacity=".17"/>
      </filter>
      <filter id={key('link-shadow')} x="-34%" y="-34%" width="168%" height="186%">
        <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#6634a6" floodOpacity=".26"/>
      </filter>
    </defs>

    <path d="M32 155c-14-24 9-48 51-65 50-21 93-64 134-66 26-1 40 12 39 29-1 22-24 57-42 93-17 33-6 62 33 65 46 4 100-40 154-40" fill="none" stroke="#ac92d5" strokeOpacity=".82" strokeWidth="2.2" strokeLinecap="round" strokeDasharray=".1 6.3"/>
    <g fill="#b498df">
      <path d="M35 45c1.4 6.1 3.4 8.2 9.5 9.5-6.1 1.4-8.1 3.5-9.5 9.5-1.3-6-3.4-8.1-9.5-9.5 6.1-1.3 8.2-3.4 9.5-9.5Z"/>
      <path d="M402 59c1.2 5 3 6.8 8 8-5 1.1-6.8 2.9-8 8-1.1-5.1-2.9-6.9-8-8 5.1-1.2 6.9-3 8-8Z"/>
      <path d="M374 201c.8 3.2 2 4.4 5.2 5.2-3.2.8-4.4 2-5.2 5.2-.8-3.2-2-4.4-5.2-5.2 3.2-.8 4.4-2 5.2-5.2Z"/>
      <circle cx="19" cy="68" r="2" opacity=".8"/>
      <circle cx="416" cy="83" r="2.1" opacity=".8"/>
      <circle cx="60" cy="200" r="2.2" opacity=".8"/>
    </g>
    <path d="M213 15v-5m-12 9-3-4m27 4 3-4m181 123 4 2m-5 5 5 2" fill="none" stroke="#baa3dc" strokeWidth="1.5" strokeLinecap="round"/>

    {([
      { label: '어르신', role: 'elder', tilt: 'translate(46 38) rotate(-9 88 79)', color: '#825eaa', stamp: '#f1e8f9', Portrait: ElderPortrait },
      { label: '보호자', role: 'carer', tilt: 'translate(218 39) rotate(9 88 79)', color: '#527761', stamp: '#e8f2e8', Portrait: CaregiverPortrait },
    ]).map(({ label, role, tilt, color, stamp, Portrait }) => <g key={role} transform={tilt}>
      <rect width="176" height="158" rx="14" fill={paint('paper')} stroke="#e4d9ed" filter={paint('paper-shadow')}/>
      <rect x="4" y="4" width="168" height="150" rx="11" fill="none" stroke="#f2ebf3"/>
      <circle cx="88" cy="59" r="49" fill="none" stroke="#ede3f6"/>
      <g clipPath={paint('portrait')}>
        <circle cx="88" cy="59" r="46" fill={paint('halo')}/>
        <path d="M40 83c21-36 59-52 96-55m-98 43c25-32 63-45 99-46" fill="none" stroke="#f6effc" strokeOpacity=".68" strokeWidth="1"/>
        <Portrait skin={paint(`${role}-skin`)} hair={paint(`${role}-hair`)} sweater={paint(`${role}-knit`)}/>
      </g>
      <circle cx="149" cy="26" r="10" fill={stamp}/>
      <path d="M149 30c-1.3-.8-4.8-3-4.8-5.1 0-2.6 3.3-3.1 4.8-.9 1.5-2.2 4.8-1.7 4.8.9 0 2.1-3.5 4.3-4.8 5.1Z" fill={color}/>
      <path d="M23 25h10m-10 4h6m115 108h10m-6 4h6" fill="none" stroke="#dbcced" strokeWidth="1.15" strokeLinecap="round"/>
      <text className="family-link-art__role" x="88" y="126" textAnchor="middle">{label}</text>
      <text className="family-link-art__meta" x="88" y="142" fill={color} textAnchor="middle">FAMILY CARE</text>
    </g>)}

    <g transform="translate(220 112)" filter={paint('link-shadow')}>
      <circle r="30" fill="#eee5fa" fillOpacity=".85"/>
      <circle r="26" fill={paint('link')} stroke="#fcf9ff" strokeWidth="2.2"/>
      <circle r="21.7" fill="none" stroke="#ead9ff" strokeOpacity=".32" strokeWidth=".8"/>
      <g transform="rotate(-39)" fill="none" stroke="#fffdfd" strokeWidth="2.7" strokeLinecap="round">
        <path d="M-3.1 5.5h-5.2a5.5 5.5 0 0 1 0-11h5.2a5.5 5.5 0 0 1 5.1 3.5m1.1-3.5h5.2a5.5 5.5 0 0 1 0 11H3.1A5.5 5.5 0 0 1-2 2"/>
        <path d="M-4.2 0h8.4"/>
      </g>
    </g>
  </svg>
}
