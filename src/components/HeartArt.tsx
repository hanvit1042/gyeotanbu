export function HeartArt() {
  const heart='M222 64C204 36 167 29 147 46C119 70 135 109 150 131C164 152 186 174 205 184C213 188 220 185 226 182C266 164 311 125 315 91C320 56 296 33 270 37C249 39 236 49 222 64Z'
  return <svg className="heart-art" viewBox="0 0 425 210" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="hrt" cx=".29" cy=".17" r=".95"><stop stopColor="#ffdbd2"/>
        <stop offset=".23" stopColor="#ffb3aa"/><stop offset=".5" stopColor="#fc8b8f"/>
        <stop offset=".75" stopColor="#ee646f"/><stop offset="1" stopColor="#cc3c56"/></radialGradient>
      <linearGradient id="side" x2=".8" y2="1"><stop stopColor="#ffb4ab"/><stop offset="1" stopColor="#be3d5b"/></linearGradient>
      <linearGradient id="capPurple" x2=".35" y2="1"><stop stopColor="#b3a0fd"/>
        <stop offset=".4" stopColor="#9674ee"/><stop offset="1" stopColor="#7958db"/></linearGradient>
      <linearGradient id="capWhite" x2=".2" y2="1"><stop stopColor="white"/><stop offset=".53" stopColor="#f2edff"/>
        <stop offset="1" stopColor="#c5b8e2"/></linearGradient>
      <linearGradient id="hrtPulse" x2="0" y2="1"><stop stopColor="white"/><stop offset="1" stopColor="#fff3e9"/></linearGradient>
      <radialGradient id="orb" cx=".27" cy=".2" r=".85"><stop stopColor="#fff"/><stop offset=".4" stopColor="#faeeff"/>
        <stop offset=".8" stopColor="#dcc2f9"/><stop offset="1" stopColor="#b8a2e1"/></radialGradient>
      <filter id="ground" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="8"/></filter>
      <filter id="shine"><feGaussianBlur stdDeviation="4.2"/></filter>
      <linearGradient id="cross" x2=".5" y2="1"><stop stopColor="#e9dcff"/><stop offset=".5" stopColor="#d7c2fa"/>
        <stop offset="1" stopColor="#ad93df"/></linearGradient>
    </defs>
    <ellipse cx="232" cy="184" rx="90" ry="11" fill="#a48abd" opacity=".36" filter="url(#ground)"/>
    <ellipse cx="218" cy="136" rx="161" ry="44" transform="rotate(-10 218 136)" stroke="#fff" strokeOpacity=".65"/>
    <ellipse cx="215" cy="143" rx="184" ry="55" transform="rotate(-10 215 143)" stroke="#fff" strokeOpacity=".35"/>
    <g transform="rotate(-10 222 114)">
      <path d={heart} transform="translate(5 4)" fill="url(#side)"/>
      <path d={heart} fill="url(#hrt)"/>
      <path d="M146 74c-3-16 9-26 22-27" stroke="#ffe8df" strokeWidth="9" strokeLinecap="round" opacity=".66" filter="url(#shine)"/>
      <path d="M252 50c13-9 26-9 35-5" stroke="#ffd0c8" strokeWidth="6" strokeLinecap="round" opacity=".52" filter="url(#shine)"/>
      <path d="M150 113h32l13-18 12 46 19-60 15 36 13-12h33" stroke="#bf415b" opacity=".48" transform="translate(0 4)" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"/>
      <path d="M150 113h32l13-18 12 46 19-60 15 36 13-12h33" stroke="url(#hrtPulse)" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round"/>
    </g>
    <g transform="translate(81 124) rotate(-36 36 16)">
      <rect x="0" y="0" width="74" height="31" rx="15.5" fill="url(#capWhite)"/>
      <path d="M38 0H16a15.5 15.5 0 0 0 0 31h22z" fill="url(#capPurple)"/>
      <path d="M12 6q-6 2-6 7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".55"/>
      <path d="M38 1v29" stroke="#ab93d9" opacity=".45"/>
    </g>
    <g transform="translate(335 113) rotate(16)"><path d="M9 0h10v9h9v10h-9v9H9v-9H0V9h9Z" fill="#a68ccf" transform="translate(2 3)"/>
      <path d="M9 0h10v9h9v10h-9v9H9v-9H0V9h9Z" fill="url(#cross)"/></g>
    <circle cx="112" cy="50" r="9" fill="url(#orb)"/><circle cx="341" cy="49" r="5" fill="url(#orb)"/>
    <circle cx="304" cy="174" r="11" fill="url(#orb)"/>
    <path d="m92 85 1.8 5.2L99 92l-5.2 1.8L92 99l-1.8-5.2L85 92l5.2-1.8z" fill="white"/>
    <path d="m330 71 2.2 5.8L338 79l-5.8 2.2L330 87l-2.2-5.8L322 79l5.8-2.2z" fill="white"/>
  </svg>
}
