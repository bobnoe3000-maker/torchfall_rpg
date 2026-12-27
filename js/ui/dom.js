import {sfx} from '../core/audio.js';
export const $=(s,r=document)=>r.querySelector(s);
export const ui=()=>document.getElementById('ui');
export const el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild;};
const P={
  alloy:'M5 4h14l3 8-3 8H5l-3-8zM7.2 7l-1.9 5h13.4l-1.9-5z',flux:'M12 1c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14zm0 7c-2 3-3.4 5-3.4 7.2A3.5 3.5 0 0 0 12 18.700z',intel:'M12 5c5 0 9 4 11 7-2 3-6 7-11 7S3 15 1 12c2-3 6-7 11-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  supply:'M12 1l10 5.500v11L12 23 2 17.500v-11zm0 3.400L5.800 7.800 12 11.200l6.200-3.400z',pause:'M5 4h5v16H5zm9 0h5v16h-5z',play:'M6 3l15 9-15 9z',star:'M12 1.500l3.200 7 7.600.8-5.700 5.100 1.600 7.500L12 18.100l-6.700 3.800 1.600-7.500L1.200 9.300l7.600-.8z',
  lock:'M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0z',hold:'M12 1l9 3.500V12c0 5-3.600 8.800-9 11-5.400-2.200-9-6-9-11V4.500z',adv:'M12 2l9 10h-5v3H8v-3H3zM8 17h8v2H8zm0 3.500h8V22H8z',
  orbital:'M11 0h2v8l3-2-2.600 6L21 9l-6 5 7 1-8 1.500 3 5.500-5-4-5 4 3-5.500L2 15l7-1-6-5 7.600 3L8 6l3 2z',over:'M14 1L4 14h6l-2 9L20 9h-7z',pod:'M8 2h8l2 9-3 6H9l-3-6zM9 19h6l-3 5z',x:'M5 2.500L2.500 5l7 7-7 7L5 21.500l7-7 7 7 2.500-2.500-7-7 7-7L19 2.500l-7 7z',back:'M14 3L5 12l9 9 2.500-2.500L10 12l6.500-6.500z',gear:'M10 1h4l.6 3 2.400 1 2.600-1.700 2.800 2.800L20.700 8.700l1 2.300 3 .7v.6l-3 .7-1 2.300 1.700 2.600-2.800 2.800-2.600-1.700-2.400 1-.6 3h-4l-.6-3-2.400-1L4.400 20.700l-2.800-2.800 1.700-2.600-1-2.300-2.300-.7v-.6l2.300-.7 1-2.300L1.600 6.100l2.800-2.800L7 5l2.400-1zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  time:'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm-1.500 5h3v5.500l4 2.500-1.500 2.500-5.500-3.500z',sector:'M12 1l5.500 5.500L12 12 6.500 6.500zM12 13l5 5-5 5-5-5z',
};
export const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${P[k]}"/></svg>`;
export const stars=n=>`<span class="stars" aria-label="${n} of 3 stars">${[1,2,3].map(i=>ic('star').replace('class="i"',`class="i${i<=n?' y':''}"`)).join('')}</span>`;
export const fmt=n=>{n=Math.floor(n);return n>=1e5?(n/1e3).toFixed(0)+'k':n>=1e4?(n/1e3).toFixed(1)+'k':''+n;};
export const cost=(c,m)=>`<span class="c">${[['alloy','a'],['flux','f'],['intel','n']].filter(([k])=>c[k]).map(([k,q])=>`<span class="${q} ${m&&m[k]<c[k]?'no':''}">${ic(k)}${fmt(c[k])}</span>`).join('')}</span>`;
export const tap=(e,f)=>{e.addEventListener('click',ev=>{ev.stopPropagation();sfx('tap');f(ev);});return e;};
export function toast(m){$('.toast')?.remove();const t=el(`<div class="toast cut" role="status">${m}</div>`);ui().append(t);setTimeout(()=>t.remove(),2000);}
