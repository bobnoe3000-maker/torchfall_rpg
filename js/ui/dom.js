import {sfx} from '../core/audio.js';
export const $=(s,r=document)=>r.querySelector(s);
export const ui=()=>document.getElementById('ui');
export const el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild;};
const P={
  alloy:'M5 4h14l3 8-3 8H5l-3-8zM7.2 7l-1.9 5h13.4l-1.9-5z',flux:'M12 1c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14zm0 7c-2 3-3.4 5-3.4 7.2A3.5 3.5 0 0 0 12 18.700z',intel:'M12 5c5 0 9 4 11 7-2 3-6 7-11 7S3 15 1 12c2-3 6-7 11-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  supply:'M12 1l10 5.500v11L12 23 2 17.500v-11zm0 3.400L5.800 7.800 12 11.200l6.200-3.400z',pause:'M5 4h5v16H5zm9 0h5v16h-5z',play:'M6 3l15 9-15 9z',star:'M12 1.500l3.200 7 7.600.8-5.700 5.100 1.600 7.500L12 18.100l-6.700 3.800 1.600-7.500L1.200 9.300l7.600-.8z',
  lock:'M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0z',hold:'M12 1l9 3.500V12c0 5-3.600 8.800-9 11-5.400-2.200-9-6-9-11V4.500z',adv:'M12 2l9 10h-5v3H8v-3H3zM8 17h8v2H8zm0 3.500h8V22H8z',
  orbital:'M11 0h2v8l3-2-2.600 6L21 9l-6 5 7 1-8 1.500 3 5.500-5-4-5 4 3-5.500L2 15l7-1-6-5 7.600 3L8 6l3 2z',over:'M14 1L4 14h6l-2 9L20 9h-7z',pod:'M8 2h8l2 9-3 6H9l-3-6zM9 19h6l-3 5z',x:'M5 2.500L2.500 5l7 7-7 7L5 21.500l7-7 7 7 2.500-2.500-7-7 7-7L19 2.500l-7 7z',back:'M14 3L5 12l9 9 2.500-2.500L10 12l6.500-6.500z',gear:'M10 1h4l.6 3 2.400 1 2.600-1.700 2.800 2.800L20.700 8.700l1 2.300 3 .7v.6l-3 .7-1 2.300 1.700 2.600-2.800 2.800-2.600-1.700-2.400 1-.6 3h-4l-.6-3-2.400-1L4.400 20.700l-2.800-2.800 1.700-2.600-1-2.300-2.300-.7v-.6l2.300-.7 1-2.300L1.600 6.100l2.800-2.800L7 5l2.400-1zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  ship:'M12 1l3 6v6l6 5v3l-5-1.500-1.500 3.500h-5L8 19.500 3 21v-3l6-5V7z',troop:'M12 2a5 5 0 0 1 5 5v2.500a5 5 0 0 1-10 0V7a5 5 0 0 1 5-5zM8.500 7.500v1.800h7V7.500zM3 22c0-4 1.500-7 4.500-8.200L12 17l4.500-3.200C19.500 15 21 18 21 22z',tower:'M10.700 1h2.600v6H17v5h-2.500l1 5H19v5H5v-5h3.500l1-5H7V7h3.700z',lab:'M8 1h8v2.500h-1.500V9l6 10.500A2.300 2.300 0 0 1 18.500 23h-13a2.300 2.300 0 0 1-2-3.500L9.500 9V3.500H8zM11.500 10l-2.800 5h6.600l-2.800-5V3.500h-1z',map:'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 3a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',menu:'M3 4h18v3.500H3zm0 6.300h18v3.500H3zm0 6.200h18V20H3z',fast:'M2 4l9 8-9 8zm10 0l10 8-10 8z',check:'M9.500 20L1.500 12l3-3 5 5L19.500 3.500l3 3z',bridge:'M12 1l2 5h4l3 6-2 2v8H5v-8l-2-2 3-6h4zM8 9l-1.500 3h11L16 9z',ref:'M5 2h5v7l3-2v3l4-3v4l4-3v14H3V9h2z',
  way:'M5 1h2.500v2H20l-3.500 5 3.500 5H7.500v7H11V23H2v-3h3z',
  time:'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm-1.500 5h3v5.500l4 2.500-1.500 2.500-5.500-3.500z',sector:'M12 1l5.500 5.500L12 12 6.500 6.500zM12 13l5 5-5 5-5-5z',
};
export const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${P[k]}"/></svg>`;
export const stars=n=>`<span class="stars" aria-label="${n} of 3 stars">${[1,2,3].map(i=>ic('star').replace('class="i"',`class="i${i<=n?' y':''}"`)).join('')}</span>`;
export const fmt=n=>{n=Math.floor(n);return n>=1e5?(n/1e3).toFixed(0)+'k':n>=1e4?(n/1e3).toFixed(1)+'k':''+n;};
export const cost=(c,m)=>`<span class="c">${[['alloy','a'],['flux','f'],['intel','n']].filter(([k])=>c[k]).map(([k,q])=>`<span class="${q} ${m&&m[k]<c[k]?'no':''}">${ic(k)}${fmt(c[k])}</span>`).join('')}</span>`;
export const tap=(e,f)=>{e.addEventListener('click',ev=>{ev.stopPropagation();sfx('tap');f(ev);});return e;};
/* the bottom bar. items: {k,t,ic,c,f} */
export function bar(items,cur){const n=el('<nav class="bar1"></nav>');for(const q of items){const b=el(`<button class="it ${q.c||''} ${q.k===cur?'on':''}" id="${q.k}" ${q.a?`aria-label="${q.a}"`:''}>${ic(q.ic)}<span class="tx">${q.t}</span>${q.cd?'<i class="cdv"></i><span class="s"></span>':''}</button>`);tap(b,q.f);n.append(b);}return n;}
export function toast(m){$('.toast')?.remove();const t=el(`<div class="toast pane" role="status">${m}</div>`);ui().append(t);setTimeout(()=>t.remove(),2000);}
