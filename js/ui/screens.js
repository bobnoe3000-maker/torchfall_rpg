/* Title, home base and star map. */
import {TROOPS,TOWERS,TECH,BRANCHES,BUILDINGS,OPS,PLANETS,UNLOCK,MODES} from '../data/data.js';
import * as Meta from '../core/meta.js';
import {el,$,ic,tap,ui,fmt,cost,stars,bar} from './dom.js';
import {IMG} from './thumbs.js';
import {sfx,setSound} from '../core/audio.js';
import {BAL} from '../sim/battle.js';
const M=()=>Meta.M;
const res=()=>`<div class="top"><div class="res num pane"><span class="a" title="Alloy">${ic('alloy')}<b data-r="alloy"></b></span><span class="f" title="Flux">${ic('flux')}<b data-r="flux"></b></span><span class="n" title="Intel">${ic('intel')}<b data-r="intel"></b></span></div></div>`;
const fillRes=r=>r.querySelectorAll('[data-r]').forEach(e=>{const v=fmt(M()[e.dataset.r]);if(e.textContent!==v)e.textContent=v;});
/* the same six places, on the ship and on the star map */
const NAV=(go)=>[['ship','Ship','ship'],['barracks','Troops','troop'],['foundry','Turrets','tower'],['lab','Research','lab'],['missions','Missions','map'],['menu','Menu','menu']].map(([k,t,i])=>({k,t,ic:i,f:()=>go(k)}));
const some=(kind,D)=>Object.keys(D).some(k=>Meta.unlocked(kind,k)&&Meta.level(kind,k)<Meta.MAXLV&&Meta.can(Meta.upCost(kind,k))),afford=k=>M().bld[k]<BUILDINGS[k].max&&Meta.can(Meta.bldCost(k));
const READY={hq:()=>afford('hq'),refinery:()=>afford('refinery'),barracks:()=>afford('barracks')||some('troops',TROOPS),foundry:()=>some('towers',TOWERS),lab:()=>TECH.some(t=>Meta.techOpen(t)&&Meta.can(Meta.techCost(t))),starport:()=>false};
const dots=n=>{for(const k of ['barracks','foundry','lab'])$('#'+k,n).classList.toggle('up',READY[k]());$('#ship',n).classList.toggle('up',READY.hq()||READY.refinery());};
export function options(host,extra=[],title='Menu'){
  const m=el(`<div class="modal"><div class="plate pane"><h2>${title}</h2><div class="opts" style="display:flex;flex-direction:column;gap:8px"></div></div></div>`),L=$('.opts',m);
  const s=el('<button class="btn"></button>'),q=el('<button class="btn"></button>');const lab=()=>{s.textContent='Sound: '+(M().opts.sound?'on':'off');q.textContent='Graphics: '+({auto:'automatic',high:'high',low:'battery saver'})[M().opts.quality];};lab();
  tap(s,()=>{setSound(!M().opts.sound);Meta.save();lab();});tap(q,()=>{const o=['auto','high','low'];M().opts.quality=o[(o.indexOf(M().opts.quality)+1)%3];Meta.save();host.quality(M().opts.quality);lab();});L.append(s,q);
  for(const [t,f,c] of extra){const b=el(`<button class="btn ${c||''}">${t}</button>`);tap(b,()=>{m.remove();f();});L.append(b);}
  ui().append(m);return m;
}
const menu=(host,here)=>options(host,[['Title screen',()=>host.go('title')],['Close menu',()=>{},'go']]);
export function confirmBox(h,p,yes,f){const m=el(`<div class="modal"><div class="plate pane"><h2>${h}</h2><p>${p}</p><div class="two"><button class="btn n">Cancel</button><button class="btn go y">${yes}</button></div></div></div>`);tap($('.n',m),()=>m.remove());tap($('.y',m),()=>{m.remove();f();});ui().append(m);}
export function title(host){
  const old=Meta.clearedCount()>0||M().seen.base;
  const r=el(`<div class="title shade"><div><h1>SALIENT</h1><p>Take the fight to the hive. Land, dig in and push your line outward.</p></div><div class="acts">${old?'<button class="btn" id="new">New campaign</button>':''}<button class="btn go" id="go">${old?'Continue campaign':'Start first landing'}</button></div></div>`);
  tap($('#go',r),()=>old?host.go('base'):host.go('battle',0));if(old)tap($('#new',r),()=>confirmBox('Start over?','This erases your ship, upgrades and every cleared mission on this device.','Erase it',()=>{Meta.reset();host.go('title');}));
  ui().append(r);return {root:r,frame(){},destroy(){r.remove();}};
}
/* ── the ship ── */
export function base(host,view,first){
  M().seen.base=1;const nx=OPS[Meta.nextOp()];
  const r=el(`<div class="meta" style="position:absolute;inset:0"><div class="labs"></div>${res()}<div class="dock"><div class="queue pane" hidden></div><div class="home" style="display:flex;flex-direction:column;gap:8px"><div class="pair"><button class="tile pane" data-k="hq"></button><button class="tile pane" data-k="refinery"></button></div><button class="btn go next" id="dep"><span>Land on ${PLANETS[nx.planet].n}<small>Next mission: ${nx.n}</small></span>${ic('adv')}</button></div></div></div>`),D=$('.dock',r),H=$('.home',r);
  const nav=bar(NAV(k=>k==='ship'?shut():k==='missions'?host.go('galaxy'):k==='menu'?menu(host):open(k)),'ship');D.append(nav);
  tap($('#dep',r),()=>host.go('battle',nx.id));r.querySelectorAll('.tile').forEach(e=>tap(e,()=>open(e.dataset.k)));
  const L={};for(const k in BUILDINGS){const b=el(`<button class="lab" data-k="${k}"><span></span></button>`);tap(b,()=>k==='starport'?host.go('galaxy'):open(k));$('.labs',r).append(b);L[k]=b;}
  let sheet=null,cur=null,node=null;
  const labs=()=>{for(const k in L){const h=BUILDINGS[k].n;if(L[k].h!==h){L[k].h=h;L[k].firstChild.textContent=h;}L[k].classList.toggle('up',READY[k]());}dots(nav);
    r.querySelectorAll('.tile').forEach(e=>{const k=e.dataset.k;e.innerHTML=`${ic(k==='hq'?'bridge':'ref')}<span>${BUILDINGS[k].n}<small>Level ${M().bld[k]}</small></span>`;e.classList.toggle('up',READY[k]());});};
  const mark=()=>{const k=cur&&cur!=='hq'&&cur!=='refinery'?cur:'ship';nav.querySelectorAll('.it').forEach(e=>e.classList.toggle('on',e.id===k));H.hidden=!!sheet;};
  const shut=()=>{sheet?.remove();sheet=null;cur=null;view.focus(null);mark();};
  const done=(k)=>{sfx('upgrade');view.ping(k);draw();labs();};
  const upBtn=k=>{const mx=M().bld[k]>=BUILDINGS[k].max,c=Meta.bldCost(k),b=el(`<button class="btn go" ${mx||!Meta.can(c)?'disabled':''}>${mx?'Fully built':`Upgrade ${cost(c,M())}`}</button>`);tap(b,()=>{if(Meta.buildUp(k))done(k);});return b;};
  function open(k){sheet?.remove();cur=k;view.focus(k);sheet=el(`<section class="sheet pane"><header><h2></h2></header><div class="tb"></div><div class="body"></div><div class="ft"></div></section>`);D.insertBefore(sheet,nav);mark();draw();}
  function draw(){
    if(!sheet)return;const k=cur,B=$('.body',sheet),sc=B.scrollTop,lv=M().bld[k],F=$('.ft',sheet);F.innerHTML='';F.className='ft';$('h2',sheet).innerHTML=BUILDINGS[k].n+(BUILDINGS[k].max>1&&k!=='barracks'?`<em>Level ${lv}</em>`:'');B.innerHTML='';const tb=$('.tb',sheet);tb.innerHTML='';
    const kv=(rows)=>el(`<div class="kv">${rows.map(([a,b,c])=>`<span>${a}</span><b>${b}</b><b>${c?'→ '+c:''}</b>`).join('')}</div>`);const mx=lv>=BUILDINGS[k].max;
    const back=()=>{const b=el('<button class="btn">Back</button>');tap(b,shut);F.className='ft foot2';F.append(b,upBtn(k));};
    if(k==='hq'){B.append(el(`<p>${BUILDINGS.hq.d}</p>`),kv([['Lander hull',Math.round(BAL.coreHp*(1+.18*(lv-1))),mx?'':Math.round(BAL.coreHp*(1+.18*lv))],['Starting supply',BAL.supply0+(lv-1)*25,mx?'':BAL.supply0+lv*25],['Supply per second',(BAL.regen+.12*(lv-1)).toFixed(1),mx?'':(BAL.regen+.12*lv).toFixed(1)]]));back();}
    if(k==='refinery'){const f=l=>({a:180*Math.pow(1.45,l-1),b:60*Math.pow(1.45,l-1)}),a=f(lv),b=f(lv+1);B.append(el(`<p>${BUILDINGS.refinery.d}</p>`),kv([['Alloy per hour',Math.round(a.a),mx?'':Math.round(b.a)],['Flux per hour',Math.round(a.b),mx?'':Math.round(b.b)]]));back();}
    if(k==='barracks'){
      const cap=Meta.reserveCap(),n=Meta.reserveCount();B.append(el(`<p>Train reserves here, then drop them anywhere in battle. ${n} of ${cap} berths used.</p>`));rows(B,'troops',TROOPS,n>=cap);
      F.className='ft foot2';const u=upBtn(k);if(lv<BUILDINGS[k].max)u.innerHTML=`Berths ${cap} → ${cap+2} ${cost(Meta.bldCost(k),M())}`;F.append(u);
    }
    if(k==='foundry'){B.append(el('<p>These levels carry into every mission. Mk II to IV, and the choice of speciality, are bought in the field.</p>'));rows(B,'towers',TOWERS);}
    if(k==='lab'){
      const t=el(`<div class="tree">${BRANCHES.map(b=>`<h4>${b}</h4>`).join('')}</div>`);
      if(!node)node=(TECH.find(q=>Meta.techOpen(q)&&Meta.can(Meta.techCost(q)))||TECH.find(q=>Meta.techOpen(q))||TECH[0]).id;
      for(let q=0;q<6;q++)for(let b=0;b<3;b++){const n=TECH.find(x=>x.b===b&&x.r===q),e=el(`<button class="node ${q?'r1':''} ${M().tech[n.id]?'done':Meta.techOpen(n)?'open':''} ${node===n.id?'cur':''}">${n.n}</button>`);tap(e,()=>{node=n.id;draw();});t.append(e);}
      B.append(t);const n=TECH.find(x=>x.id===node),c=Meta.techCost(n),d=el(`<div class="detail"><div><h3>${n.n}</h3><p>${n.d}</p></div>${M().tech[n.id]?'<b>Known</b>':`<button class="buy" ${Meta.techOpen(n)&&Meta.can(c)?'':'disabled'}>${Meta.techOpen(n)?'Research':'Locked'}${cost(c,M())}</button>`}</div>`);const b=$('.buy',d);if(b)tap(b,()=>{if(Meta.research(n)){node=null;done('lab');}});F.append(d);
    }
    B.scrollTop=sc;fillRes(r);
  }
  /* every asset is one card: what it is, then its buttons */
  function rows(B,kind,D,full){for(const t in D){const o=Meta.unlocked(kind,t),q=D[t],l=Meta.level(kind,t),mx=l>=Meta.MAXLV,c=Meta.upCost(kind,t),g=x=>1+BAL.lv*(x-1),ar=(a)=>`${Math.round(a*g(l))}${mx?'':` <i>→ ${Math.round(a*g(l+1))}</i>`}`,T=kind==='troops';
    const st=q.heal?`Repair ${ar(q.heal)}/s`:`Damage ${ar(q.dmg*(q.rate>2?q.rate:1))}`,w=T?M().queue.filter(x=>x.id===t).length:0,tc=T?Meta.trainCost(t):0,rd=T?M().reserves[t]||0:0;
    const e=el(`<div class="row ${o?'':'lock'}"><img src="${IMG[t]}" alt=""><div><h3>${q.n}<em>${o?'Level '+l:''}</em></h3><div class="d">${o?q.role+(T&&(rd||w)?`. <b style="color:var(--grn)">${rd} ready${w?`, ${w} training`:''}</b>`:''):`Unlocks after ${UNLOCK[kind][t]} mission${UNLOCK[kind][t]===1?'':'s'}`}</div>${o?`<div class="st"><span>Hull ${ar(q.hp)}</span><span>${st}</span></div>`:''}</div>${o?`<div class="bs"><button class="buy up" ${mx||!Meta.can(c)?'disabled':''}><span>${mx?'Fully upgraded':'Upgrade'}</span>${mx?'':cost(c,M())}</button>${T?`<button class="buy tr" ${full||!Meta.can(tc)?'disabled':''}><span>${full?'Berths full':`Train ${Math.max(1,Math.round(Meta.trainTime(t)/1000))}s`}</span>${full?'':cost(tc,M())}</button>`:''}</div>`:ic('lock')}</div>`);
    if(o){tap($('.up',e),()=>{if(Meta.upgrade(kind,t))done(T?'barracks':'foundry');});if(T)tap($('.tr',e),()=>{if(Meta.train(t)){sfx('build');draw();}});}B.append(e);}}
  labs();fillRes(r);let tk=0;const Q=$('.queue',r);ui().append(r);if(first)open(first);
  return {root:r,open,tapAt(x,y){let b=null,d=90;for(const k in L){const p=view.spot(k),q=Math.hypot(p.x-x,p.y-y);if(q<d){d=q;b=k;}}if(b&&!sheet){sfx('tap');b==='starport'?host.go('galaxy'):open(b);}else if(sheet)shut();},frame(dt){
    const W=host.eng.w,hh=host.eng.h,land=W>hh,dk=D.offsetHeight;view.inset=land?[sheet?.2:.17,.06]:[0,Math.max(0,(dk-50)/2/hh)*(sheet?.98:.72)];
    const put=[];for(const k in L){if(land&&(k==='hq'||k==='refinery')){L[k].style.visibility='hidden';continue;}const p=view.label(k),e=L[k],w=e.offsetWidth/2+6;p.x=Math.max(w,Math.min(W-w,p.x));for(let n=0;n<5;n++){const o=put.find(q=>Math.abs(q.x-p.x)<q.w+w-6&&Math.abs(q.y-p.y)<34);if(!o)break;p.y=o.y+35;}put.push({x:p.x,y:p.y,w});e.style.transform=`translate(-50%,-50%) translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;e.style.visibility=sheet||p.y<60||(land?p.x>W*.52:p.y>hh-dk-24)?'hidden':'';}
    tk-=dt;if(tk<=0){tk=.25;if(Meta.tick()){labs();if(sheet&&cur==='barracks')draw();}fillRes(r);const q=M().queue[0];Q.hidden=!q||!!sheet;if(q){const left=Math.max(0,q.end-Date.now()),n=M().queue.length;Q.innerHTML=`<span>${TROOPS[q.id].n} ${Math.ceil(left/1000)}s</span><div class="meter"><i style="transform:scaleX(${1-left/(q.end-q.start)})"></i></div>${n>1?`<span>+${n-1}</span>`:''}`;}}
  },back(){if(sheet){shut();return true;}},destroy(){r.remove();}};
}
/* ── missions ── */
export function galaxy(host,view){
  let op=Meta.nextOp(),pl=OPS[op].planet,gone=0;const r=el(`<div class="meta" style="position:absolute;inset:0">${res()}<div class="dock"><div class="map pane"></div></div></div>`);
  const nav=bar(NAV(k=>k==='missions'?0:k==='menu'?menu(host):host.go('base',k==='ship'?undefined:k)),'missions');$('.dock',r).append(nav);dots(nav);
  const sync=()=>PLANETS.forEach((p,i)=>{const n=[0,1,2].filter(o=>M().cleared[i*3+o]!==undefined).length;view.infect(i,1-n/3);});sync();
  const set=i=>{pl=Math.max(0,Math.min(PLANETS.length-1,i));view.sel=pl;const o=[0,1,2].map(q=>pl*3+q);op=o.find(q=>Meta.opOpen(q)&&M().cleared[q]===undefined)??(Meta.opOpen(o[2])?o[2]:o[0]);draw();};
  function draw(){
    const p=PLANETS[pl],o=OPS[op],ok=Meta.opOpen(op),B=$('.map',r);
    B.innerHTML=`<div><div class="sub">${p.sub}</div><h2>${p.n}</h2></div><div class="txt">${p.d}</div><div class="ops">${[0,1,2].map(q=>{const i=pl*3+q,k=OPS[i],op_=Meta.opOpen(i),c=M().cleared[i];return `<button class="op ${i===op?'on':''} ${op_?'':'lock'}" data-i="${i}"><b>${k.n}</b><span>${MODES[k.mode].n}${k.boss?', boss':''}</span>${op_?(c!==undefined?stars(c):''):ic('lock')}</button>`;}).join('')}</div>
      <div class="job"><b>${MODES[o.mode].n}.</b> ${MODES[o.mode].d}${o.fork.length?` The lane splits in sector ${o.fork.join(' and ')}.`:''}</div>
      <div class="brief"><span>${ic('sector')}${o.sectors} sectors</span>${o.time?`<span>${o.time/60|0}:${String(o.time%60).padStart(2,'0')}</span>`:''}<span class="a">${ic('alloy')}${o.reward.alloy}</span><span class="f">${ic('flux')}${o.reward.flux}</span>${M().cleared[op]===undefined?`<span class="n">${ic('intel')}${o.reward.intel}</span>`:''}</div>
      <div class="pls" aria-label="Planets">${PLANETS.map((q,i)=>`<button class="${i===pl?'on':''} ${M().cleared[i*3+2]!==undefined?'clr':''}">${M().cleared[i*3+2]!==undefined?ic('check'):''}${q.n}</button>`).join('')}</div>
      <button class="btn go next" id="launch" ${ok?'':'disabled'}><span>${ok?'Land: '+o.n:`Clear ${OPS[op-1].n} first`}</span>${ic(ok?'adv':'lock')}</button>`;
    B.querySelectorAll('.op').forEach(e=>tap(e,()=>{op=+e.dataset.i;draw();}));tap($('#launch',B),()=>{if(gone)return;gone=1;$('.dock',r).style.transition='opacity .3s';$('.dock',r).style.opacity=0;view.launch();sfx('beam',.8);setTimeout(()=>host.go('battle',op),1000);});[...$('.pls',B).children].forEach((e,i)=>tap(e,()=>set(i)));fillRes(r);
  }
  view.sel=pl;draw();ui().append(r);return {root:r,frame(){view.dockH=$('.dock',r).offsetHeight;},swipe(d){if(!gone)set(pl+d);},destroy(){r.remove();}};
}
export function results(b,g,op,host){
  const o=b.over,big={convoy:'the Ark',rescue:'the downed lander'}[op.mode]||'the lander',h=o.win?(op.boss?PLANETS[op.planet].n+' is ours':{siege:o.relief?'Relief arrived':'Hive broken',convoy:'The Ark is through',rescue:'They made it out'}[op.mode]||'Hive broken'):o.withdrew?'Withdrawn':o.why==='ark'?'The Ark is lost':o.why==='strand'?'The downed lander is lost':'Lander lost';
  const p=o.win?(o.stars===3?'The line never broke.':o.stars===2?(b.lost?'A relay fell on the way. Hold every one for the third star.':`Keep ${big} in better shape for the third star.`):`Costly. Lose fewer relays and keep ${big} healthier to earn more stars.`):o.withdrew?'Everything the haulers delivered came home with you.':`${o.why==='ark'?'Clear the road before it rolls, halt it when the swarm is close, and pay for repairs. ':o.why==='strand'?'Push faster, and airdrop repairs to buy time. ':`You reached sector ${o.peak} of ${b.n}. `}Six tenths of the cargo made it out.`;
  const nx=o.win&&op.id<OPS.length-1?OPS[op.id+1]:null;
  const m=el(`<div class="modal"><div class="plate pane"><h2 class="${o.win||o.withdrew?'':'bad'}">${h}</h2>${o.win?stars(o.stars):''}<p>${p}</p><div class="gain num"><div class="a">Alloy<b>${ic('alloy')}+${fmt(g.alloy)}</b></div><div class="f">Flux<b>${ic('flux')}+${fmt(g.flux)}</b></div><div class="n">Intel<b>${ic('intel')}+${g.intel}</b></div></div><p>${o.kills} Thrum killed in ${Math.floor(o.time/60)}:${String(Math.floor(o.time%60)).padStart(2,'0')}</p><div class="acts2"><button class="btn go" id="b">Return to ship</button><button class="btn" id="n">${nx?'Next: '+nx.n:o.win?'Missions':'Try again'}</button></div></div></div>`);
  tap($('#b',m),()=>host.go('base'));tap($('#n',m),()=>nx?host.go('battle',nx.id):o.win?host.go('galaxy'):host.go('battle',op.id));ui().append(m);sfx(o.win?'win':'lose');
}
