import { useId } from 'react';
import tripulacion from '../art/tripulacion.webp?no-inline';

// Una esfera y dos corrientes de luz. No es una medición del micrófono.
export default function LyaRiver() {
  const uid = useId().replace(/:/g, '');
  const paint = id => 'url(#' + uid + id + ')';
  return <div className="lya-river" aria-hidden="true">
    <svg viewBox="0 0 900 340" preserveAspectRatio="xMidYMid slice" focusable="false">
      <defs>
        <linearGradient id={uid + 'luz'}>
          <stop stopColor="#ec7e4a" stopOpacity=".1" /><stop offset=".22" stopColor="#ffad73" />
          <stop offset=".43" stopColor="#ffe9bf" /><stop offset=".57" stopColor="#fff0e3" />
          <stop offset=".77" stopColor="#c0a3ff" /><stop offset="1" stopColor="#7574ff" stopOpacity=".14" />
        </linearGradient>
        <radialGradient id={uid + 'halo'}>
          <stop stopColor="#ffa574" stopOpacity=".52" /><stop offset=".47" stopColor="#e98f8b" stopOpacity=".22" />
          <stop offset="1" stopColor="#a169ed" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={uid + 'bola'} cx=".33" cy=".25" r=".83">
          <stop stopColor="#ffeedb" /><stop offset=".16" stopColor="#ffc388" />
          <stop offset=".41" stopColor="#de7656" /><stop offset=".64" stopColor="#72334e" />
          <stop offset=".82" stopColor="#462971" /><stop offset=".95" stopColor="#b9a0ff" />
          <stop offset="1" stopColor="#fff4dd" />
        </radialGradient>
        <clipPath id={uid + 'clip'}><circle cx="450" cy="167" r="78" /></clipPath>
      </defs>
      <ellipse cx="450" cy="167" rx="330" ry="195" fill={paint('halo')} />
      {Array.from({ length: 113 }, (_, i) => <circle key={i} cx={(i * 169.77) % 900} cy={(i * i * 12.14) % 340} r={i % 7 ? .65 : 1.35} fill="#fff4de" opacity={.18 + i % 6 / 10} />)}
      <g stroke={paint('luz')} fill="none" className="lya-current">
        {Array.from({ length: 38 }, (_, i) => <path key={i} opacity={i % 9 ? .22 : .95} strokeWidth={i % 9 ? .75 : 1.5}
          d={`M-20 ${188+i*1.4} C145 ${-45+i*6},211 ${372-i*9},450 167 S697 ${-16+i*10},920 ${185-i*1.6}`} />)}
      </g>
      <g className="lya-sun">
        <circle cx="450" cy="167" r="97" fill="none" stroke={paint('luz')} opacity=".42" strokeDasharray="1 4" />
        <circle cx="450" cy="167" r="88" fill="none" stroke={paint('luz')} opacity=".45" />
        <circle cx="450" cy="167" r="78" fill={paint('bola')} stroke={paint('luz')} strokeWidth="2" />
        <g clipPath={paint('clip')} fill="none" stroke="#fff0cc">
          {Array.from({ length: 40 }, (_, i) => <path key={i} d={`M359 ${158+i*3} Q414 ${195-i*4} 464 ${138+i*2} T541 ${122-i*4}`} strokeWidth=".8" opacity={.07+i%8/22} />)}
        </g>
        <ellipse cx="450" cy="167" rx="131" ry="33" transform="rotate(-22 450 167)" fill="none" stroke={paint('luz')} strokeWidth="1.25" />
        <circle cx="551" cy="103" r="3" fill="#fff5db" />
        <circle cx="350" cy="231" r="2.4" fill="#ffe6c5" />
      </g>
    </svg>
    <span className="lya-retrato"><img src={tripulacion} alt="" width="1254" height="1254" decoding="async" onError={e=>{e.currentTarget.parentElement.hidden=true;}}/></span>
  </div>;
}
