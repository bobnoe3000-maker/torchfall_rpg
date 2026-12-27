/* Title, home base and star map. */
import {TROOPS,TOWERS,TECH,BRANCHES,BUILDINGS,OPS,PLANETS,UNLOCK} from '../data/data.js';
import * as Meta from '../core/meta.js';
import {el,$,ic,tap,ui,toast,fmt,cost,stars} from './dom.js';
import {IMG} from './thumbs.js';
import {sfx,setSound} from '../core/audio.js';
import {BAL} from '../sim/battle.js';
const M=()=>Meta.M;
const res=()=>`<div class="res num cut"><span class="a" title="Alloy">${ic('alloy')}<i data-r="alloy" style="font-style:normal"></i></span><span class="f" title="Flux">${ic('flux')}<i data-r="flux" style="font-style:normal"></i></span><span class="n" title="Intel">${ic('intel')}<i data-r="intel" style="font-style:normal"></i></span></div>`;
const fillRes=r=>r.querySelectorAll('[data-r]').forEach(e=>{const v=fmt(M()[e.dataset.r]);if(e.textContent!==v)e.textContent=v;});
export function options(host,extra=[],title='Options'){
  const m=el(`<div class="modal"><div class="plate cut"><h2>${title}</h2><div class="list" style="display:flex;flex-direction:column;gap:8px"></div></div></div>`),L=$('.list',m);
  for(const [t,f,c] of extra){const b=el(`<button class="btn cut ${c||''}">${t}</button>`);tap(b,()=>{m.remove();f();});L.append(b);}
  const s=el('<button class="btn dim cut"></button>'),q=el('<button class="btn dim cut"></button>');const lab=()=>{s.textContent='Sound: '+(M().opts.sound?'on':'off');q.textContent='Graphics: '+({auto:'automatic',high:'high',low:'battery saver'})[M().opts.quality];};lab();
  tap(s,()=>{setSound(!M().opts.sound);Meta.save();lab();});tap(q,()=>{const o=['auto','high','low'];M().opts.quality=o[(o.indexOf(M().opts.quality)+1)%3];Meta.save();host.quality(M().opts.quality);lab();});L.append(s,q);
  ui().append(m);return m;
}
export function confirmBox(h,p,yes,f){const m=el(`<div class="modal"><div class="plate cut"><h2>${h}</h2><p>${p}</p><div class="two"><button class="btn dim cut n">Cancel</button><button class="btn cut y">${yes}</button></div></div></div>`);tap($('.n',m),()=>m.remove());tap($('.y',m),()=>{m.remove();f();});ui().append(m);}
export function title(host){
  const old=Meta.clearedCount()>0||M().seen.base;
  const r=el(`<div class="title on-dark"><div><h1>Salient</h1><p>A tower defense that goes the other way. Carry the line out to the hive and bring everything you need with you.</p></div><div class="acts"><button class="btn go cut" id="go">${old?'Continue the campaign':'Begin the landing'}</button>${old?'<button class="ghost cut" id="new">New campaign</button>':''}</div></div>`);
  tap($('#go',r),()=>old?host.go('base'):host.go('battle',0));if(old)tap($('#new',r),()=>confirmBox('Start over?','This erases your base, upgrades and every cleared operation on this device.','Erase it',()=>{Meta.reset();host.go('title');}));
  ui().append(r);return {root:r,frame(){},destroy(){r.remove();}};
}
/* ── base ── */
export function base(host,view){
  M().seen.base=1;const nx=OPS[Meta.nextOp()];
  const r=el(`<div style="position:absolute;inset:0"><div class="top">${res()}<span class="sp"></span><button class="sq cut" id="opt" aria-label="Options">${ic('gear')}</button></div><div class="labs"></div><div class="basefoot"><div class="queue cut" hidden></div><button class="btn go cut" id="dep"><span>Deploy<small>Next: ${nx.n}, ${PLANETS[nx.planet].n}</small></span>${ic('adv')}</button></div></div>`);
  tap($('#dep',r),()=>host.go('galaxy'));tap($('#opt',r),()=>options(host,[['Back to base',()=>{},'go'],['Title screen',()=>host.go('title')]]));
  const L={};for(const k in BUILDINGS){const b=el(`<button class="lab cut" data-k="${k}"></button>`);tap(b,()=>k==='starport'?host.go('galaxy'):open(k));$('.labs',r).append(b);L[k]=b;}
  let sheet=null,cur=null,tab='train',node=null,redraw=null;
  const ready={hq:()=>afford('hq'),barracks:()=>afford('barracks')||Object.keys(TROOPS).some(k=>Meta.unlocked('troops',k)&&Meta.level('troops',k)<Meta.MAXLV&&Meta.can(Meta.upCost('troops',k))),foundry:()=>Object.keys(TOWERS).some(k=>Meta.unlocked('towers',k)&&Meta.level('towers',k)<Meta.MAXLV&&Meta.can(Meta.upCost('towers',k))),lab:()=>TECH.some(t=>Meta.techOpen(t)&&Meta.can(Meta.techCost(t))),refinery:()=>afford('refinery'),starport:()=>false};
  const afford=k=>M().bld[k]<BUILDINGS[k].max&&Meta.can(Meta.bldCost(k));
  const labs=()=>{for(const k in L){const u=ready[k]();const h=`${BUILDINGS[k].n}${BUILDINGS[k].max>1?`<b>${M().bld[k]}</b>`:''}`;if(L[k].h!==h){L[k].h=h;L[k].innerHTML=h;}L[k].classList.toggle('up',u);}};
  const shut=()=>{sheet?.remove();sheet=null;cur=null;};
  const done=(k)=>{sfx('upgrade');view.ping(k);draw();labs();};
  const upBtn=k=>{const mx=M().bld[k]>=BUILDINGS[k].max,c=Meta.bldCost(k),b=el(`<button class="btn cut" ${mx||!Meta.can(c)?'disabled':''}>${mx?'Fully built':`Upgrade ${cost(c,M())}`}</button>`);tap(b,()=>{if(Meta.buildUp(k))done(k);});return b;};
  function open(k){shut();cur=k;sheet=el(`<section class="sheet cut"><header><h2></h2><button aria-label="Close">${ic('x')}</button></header><div class="tb"></div><div class="body"></div></section>`);tap($('header button',sheet),shut);r.append(sheet);draw();}
  function draw(){
    if(!sheet)return;const k=cur,B=$('.body',sheet),sc=B.scrollTop,lv=M().bld[k];$('h2',sheet).innerHTML=BUILDINGS[k].n+(BUILDINGS[k].max>1?`<em>Level ${lv}</em>`:'');B.innerHTML='';const tb=$('.tb',sheet);tb.innerHTML='';
    const kv=(rows)=>el(`<div class="kv">${rows.map(([a,b,c])=>`<span>${a}</span><b>${b}</b><b>${c?'→ '+c:''}</b>`).join('')}</div>`);const mx=lv>=BUILDINGS[k].max;
    if(k==='hq'){B.append(el(`<p>${BUILDINGS.hq.d}</p>`),kv([['Core hull',Math.round(BAL.coreHp*(1+.18*(lv-1))),mx?'':Math.round(BAL.coreHp*(1+.18*lv))],['Starting supply',BAL.supply0+(lv-1)*25,mx?'':BAL.supply0+lv*25],['Supply per second',(BAL.regen+.12*(lv-1)).toFixed(1),mx?'':(BAL.regen+.12*lv).toFixed(1)]]),upBtn(k));}
    if(k==='refinery'){const f=l=>({a:180*Math.pow(1.45,l-1),b:60*Math.pow(1.45,l-1)}),a=f(lv),b=f(lv+1);B.append(el(`<p>${BUILDINGS.refinery.d}</p>`),kv([['Alloy per hour',Math.round(a.a),mx?'':Math.round(b.a)],['Flux per hour',Math.round(a.b),mx?'':Math.round(b.b)]]),upBtn(k));}
    if(k==='barracks'){
      const T=el(`<div class="tabs"><button class="${tab==='train'?'on':''}">Train reserves</button><button class="${tab==='up'?'on':''}">Upgrade squads</button></div>`);tap(T.children[0],()=>{tab='train';draw();});tap(T.children[1],()=>{tab='up';draw();});tb.append(T);
      if(tab==='train'){const cap=Meta.reserveCap(),n=Meta.reserveCount();B.append(el(`<p>Reserves drop by pod straight onto the front line. ${n} of ${cap} berths used.</p>`));
        for(const t in TROOPS){const o=Meta.unlocked('troops',t),q=TROOPS[t],c=Meta.trainCost(t),w=M().queue.filter(x=>x.id===t).length;const e=el(`<div class="row ${o?'':'lock'}"><img src="${IMG[t]}" alt=""><div><h3>${q.n}<em>${o?`${M().reserves[t]||0} ready${w?`, ${w} training`:''}`:''}</em></h3><div class="d">${o?q.d:`Unlocks after ${UNLOCK.troops[t]} operations`}</div></div>${o?`<button class="buy cut" ${n>=cap||!Meta.can(c)?'disabled':''}>Train ${Math.max(1,Math.round(Meta.trainTime(t)/1000))}s${cost(c,M())}</button>`:ic('lock')}</div>`);if(o)tap($('.buy',e),()=>{if(Meta.train(t)){sfx('build');draw();}});B.append(e);}
        B.append(el('<div style="height:12px"></div>'),upBtn(k),el('<p style="margin:8px 0 0">Each level adds two berths and trains 10% faster.</p>'));}
      else rows(B,'troops',TROOPS);
    }
    if(k==='foundry'){B.append(el('<p>Blueprint levels carry into every operation. Mk II and III are built in the field.</p>'));rows(B,'towers',TOWERS);}
    if(k==='lab'){
      B.append(el(`<p>Relays and hives give up intel when you take them.</p>`));const t=el(`<div class="tree">${BRANCHES.map(b=>`<h4>${b}</h4>`).join('')}</div>`);
      if(!node)node=(TECH.find(q=>Meta.techOpen(q)&&Meta.can(Meta.techCost(q)))||TECH.find(q=>Meta.techOpen(q))||TECH[0]).id;
      for(let q=0;q<5;q++)for(let b=0;b<3;b++){const n=TECH.find(x=>x.b===b&&x.r===q),e=el(`<button class="node ${q?'r1':''} ${M().tech[n.id]?'done':Meta.techOpen(n)?'open':''} ${node===n.id?'cur':''}">${n.n}</button>`);tap(e,()=>{node=n.id;draw();});t.append(e);}
      B.append(t);const n=TECH.find(x=>x.id===node),c=Meta.techCost(n),d=el(`<div class="detail"><div><h3>${n.n}</h3><p>${n.d}</p></div>${M().tech[n.id]?'<b>Known</b>':`<button class="buy cut" ${Meta.techOpen(n)&&Meta.can(c)?'':'disabled'}>${Meta.techOpen(n)?'Research':'Locked'}${cost(c,M())}</button>`}</div>`);const b=$('.buy',d);if(b)tap(b,()=>{if(Meta.research(n)){node=null;done('lab');}});B.append(d);
    }
    B.scrollTop=sc;fillRes(r);
  }
  function rows(B,kind,D){for(const t in D){const o=Meta.unlocked(kind,t),q=D[t],l=Meta.level(kind,t),mx=l>=Meta.MAXLV,c=Meta.upCost(kind,t),g=x=>1+BAL.lv*(x-1),ar=(a)=>`${Math.round(a*g(l))}${mx?'':` <i>→ ${Math.round(a*g(l+1))}</i>`}`;
    const st=q.heal?`Repair ${ar(q.heal)}/s`:`Dmg ${ar(q.dmg*(q.rate>2?q.rate:1))}`;
    const e=el(`<div class="row ${o?'':'lock'}"><img src="${IMG[t]}" alt=""><div><h3>${q.n}<em>${o?'Lv '+l:''}</em></h3><div class="d">${o?q.role:`Unlocks after ${UNLOCK[kind][t]} operations`}</div>${o?`<div class="st"><span>Hull ${ar(q.hp)}</span><span>${st}</span></div>`:''}</div>${o?`<button class="buy cut" ${mx||!Meta.can(c)?'disabled':''}>${mx?'Max':'Upgrade'+cost(c,M())}</button>`:ic('lock')}</div>`);if(o)tap($('.buy',e),()=>{if(Meta.upgrade(kind,t))done(kind==='troops'?'barracks':'foundry');});B.append(e);}}
  labs();fillRes(r);let tk=0;const Q=$('.queue',r);ui().append(r);
  return {root:r,open,frame(dt){
    for(const k in L){const p=view.label(k),e=L[k],w=e.offsetWidth/2+8,W=host.eng.w;e.style.transform=`translate(-50%,-50%) translate(${Math.max(w,Math.min(W-w,p.x)).toFixed(1)}px,${p.y.toFixed(1)}px)`;e.style.visibility=sheet&&host.eng.h>host.eng.w&&p.y>host.eng.h*.26?'hidden':'';}
    tk-=dt;if(tk<=0){tk=.25;if(Meta.tick()){labs();if(sheet&&cur==='barracks')draw();}fillRes(r);const q=M().queue[0];Q.hidden=!q||!!sheet;if(q){const left=Math.max(0,q.end-Date.now()),n=M().queue.length;Q.innerHTML=`<span>${TROOPS[q.id].n} ${Math.ceil(left/1000)}s</span><div class="bar"><i style="transform:scaleX(${1-left/(q.end-q.start)})"></i></div>${n>1?`<span>+${n-1}</span>`:''}`;}}
  },back(){if(sheet){shut();return true;}},destroy(){r.remove();}};
}
/* ── star map ── */
export function galaxy(host,view){
  let op=Meta.nextOp(),pl=OPS[op].planet;const r=el(`<div style="position:absolute;inset:0"><div class="top"><button class="ghost cut" id="bk">${ic('back')}Base</button><span class="sp"></span>${res()}</div><div class="map on-dark"></div></div>`);tap($('#bk',r),()=>host.go('base'));
  const sync=()=>PLANETS.forEach((p,i)=>{const n=[0,1,2].filter(o=>M().cleared[i*3+o]!==undefined).length;view.infect(i,1-n/3);});sync();
  const set=i=>{pl=Math.max(0,Math.min(PLANETS.length-1,i));view.sel=pl;const o=[0,1,2].map(q=>pl*3+q);op=o.find(q=>Meta.opOpen(q)&&M().cleared[q]===undefined)??(Meta.opOpen(o[2])?o[2]:o[0]);draw();};
  function draw(){
    const p=PLANETS[pl],o=OPS[op],ok=Meta.opOpen(op),B=$('.map',r);
    B.innerHTML=`<div><div class="sub">${p.sub}</div><h2>${p.n}</h2></div><div class="txt">${p.d}</div><div class="ops">${[0,1,2].map(q=>{const i=pl*3+q,k=OPS[i],op_=Meta.opOpen(i),c=M().cleared[i];return `<button class="op cut ${i===op?'on':''} ${op_?'':'lock'}" data-i="${i}"><b>${k.n}</b>${op_?(c!==undefined?stars(c):(k.boss?'Herald sighted':'Not cleared')):ic('lock')}</button>`;}).join('')}</div>
      <div class="brief"><span>${ic('sector')}${o.sectors} sectors</span><span class="a">${ic('alloy')}${o.reward.alloy}</span><span class="f">${ic('flux')}${o.reward.flux}</span>${M().cleared[op]===undefined?`<span class="n">${ic('intel')}${o.reward.intel}</span>`:''}</div>
      <button class="btn go cut" id="launch" ${ok?'':'disabled'}>${ok?'Launch '+o.n:`Clear ${OPS[op-1].n} first`}</button><nav class="dots" aria-label="Planets">${PLANETS.map((q,i)=>`<button class="${i===pl?'on':''} ${M().cleared[i*3+2]!==undefined?'clr':''}" aria-label="${q.n}"><i></i></button>`).join('')}</nav>`;
    B.querySelectorAll('.op').forEach(e=>tap(e,()=>{op=+e.dataset.i;draw();}));tap($('#launch',B),()=>host.go('battle',op));[...$('.dots',B).children].forEach((e,i)=>tap(e,()=>set(i)));fillRes(r);
  }
  view.sel=pl;draw();ui().append(r);return {root:r,frame(){},swipe(d){set(pl+d);},destroy(){r.remove();}};
}
export function results(b,g,op,host){
  const o=b.over,h=o.win?(op.boss?PLANETS[op.planet].n+' is ours':'Hive broken'):o.withdrew?'Withdrawn':'Core lost';
  const p=o.win?(o.stars===3?'The line never broke.':o.stars===2?(b.lost?'A relay fell on the way. Hold every one for the third star.':'Keep the Core above 70% for the third star.'):'Costly. Fewer lost relays and a healthier Core earn more stars.'):o.withdrew?'Everything the haulers delivered came home with you.':`You reached sector ${o.peak} of ${b.n}. Six tenths of the cargo made it out.`;
  const nx=o.win&&op.id<OPS.length-1?OPS[op.id+1]:null;
  const m=el(`<div class="modal"><div class="plate cut"><h2 class="${o.win||o.withdrew?'':'bad'}">${h}</h2>${o.win?stars(o.stars):''}<p>${p}</p><div class="gain num"><div class="a">Alloy<b>${ic('alloy')}+${fmt(g.alloy)}</b></div><div class="f">Flux<b>${ic('flux')}+${fmt(g.flux)}</b></div><div class="n">Intel<b>${ic('intel')}+${g.intel}</b></div></div><p>${o.kills} Thrum killed in ${Math.floor(o.time/60)}:${String(Math.floor(o.time%60)).padStart(2,'0')}.</p><div class="acts"><button class="btn go cut" id="b">Return to base</button><button class="btn dim cut" id="n">${nx?'Next: '+nx.n:o.win?'Star map':'Try again'}</button></div></div></div>`);
  tap($('#b',m),()=>host.go('base'));tap($('#n',m),()=>nx?host.go('battle',nx.id):o.win?host.go('galaxy'):host.go('battle',op.id));ui().append(m);sfx(o.win?'win':'lose');
}
