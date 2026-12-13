import {useId} from 'react'

// The bell is a decorative cue, not a rendering of a connected device.
export function ReminderBell() {
  const id = useId().replace(/:/g, '')
  return <svg className="rem-bell-art" viewBox="0 0 106 89" fill="none" aria-hidden="true">
    <defs><linearGradient id={id+'gold'} x1=".15" y1="0" x2=".9" y2="1" gradientUnits="objectBoundingBox">
      <stop stopColor="#ffe89d"/><stop offset=".52" stopColor="#f6c45e"/><stop offset="1" stopColor="#d99338"/>
    </linearGradient><linearGradient id={id+'rim'} x2=".2" y2="1">
      <stop stopColor="#ffdb80"/><stop offset="1" stopColor="#edab48"/>
    </linearGradient></defs>
    <ellipse cx="55" cy="72" rx="32" ry="4.5" fill="#dcc99e" opacity=".3"/>
    <g transform="rotate(-14 50 48)"><circle cx="53" cy="17" r="5" fill="#d89b46"/>
      <circle cx="53" cy="62" r="7.5" fill="#b77732"/>
      <path d="M28 54c4-3 6-8 6-16 0-13 7-21 19-21s20 9 20 21c0 8 1 13 6 17l-1 6H29z" fill={`url(#${id}gold)`}/>
      <path d="M39 34q1-9 11-12" stroke="#ffedbf" strokeWidth="4" strokeLinecap="round"/>
      <rect x="25" y="54" width="57" height="10" rx="5" fill={`url(#${id}rim)`}/>
    </g><g stroke="#ccab6d" strokeWidth="2" strokeLinecap="round"><path d="m22 26-4-3m6-5-2-4m56 10 5-4m-4 10 6-1"/></g>
    <g transform="translate(71 56)"><circle cx="8" cy="8" r="12" fill="#fff6df"/>
      <circle cx="8" cy="8" r="9.5" fill="#fffaf0" stroke="#ab8e56" strokeWidth="2"/>
      <path d="M8 2v6l4 2" stroke="#ab8e56" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g>
  </svg>
}
