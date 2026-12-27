/* In-battle interface: orders, cards, build tray, lane strip, hints. */
import {TROOPS,TOWERS,FOES} from '../data/data.js';
import {BAL,SEC,dist} from '../sim/battle.js';
import {el,$,ic,tap,ui,fmt,bar} from './dom.js';
import {IMG} from './thumbs.js';
import {sfx} from '../core/audio.js';
const where=k=>k?`sector ${k}`:'the landing zone';
export class Hud{
  constructor(b,view,cb){
    this.b=b;this.v=view;this.cb=cb;this.sel=null;this.aim=false;this.hintI=0;this.speed=1;this.k={};
    const r=this.root=el(`<div class="war2" style="position:absolute;inset:0">
      <div class="top"><div class="stat war pane"><div><span id="wv"></span><span class="th" id="th"></span></div><div class="meter"><i id="wb"></i></div></div><div class="stat pane"><div><span>Lander</span><span id="cp"></span></div><div class="meter"><i id="cb"></i></div></div></div>
      <div class="dock"><button class="alert pane" hidden></button><div class="tray"></div><div class="line"><div class="supply num pane" title="Supply">${ic('supply')}<span id="sup"></span></div><div class="lane pane"><canvas aria-label="Lane map"></canvas></div><button class="pane spd num" id="spd" aria-label="Game speed">1×</button></div></div></div>`);
    ui().append(r);this.dock=$('.dock',r);this.tray=$('.tray',r);this.al=$('.alert',r);tap(this.al,()=>{const L=this.holes();if(!L.length)return;const q=L[this.alI=((this.alI??-1)+1)%L.length];view.jump(q.s-3);});
    this.cv=$('.lane canvas',r);const L=$('.lane',r);const go=e=>{const q=this.cv.getBoundingClientRect(),k=(e.clientX-q.left)/q.width;view.jump(Math.max(0,Math.min(b.len,((k-.06)/.88)*b.len-4)));};
    L.addEventListener('pointerdown',e=>{L.setPointerCapture(e.pointerId);go(e);this.ld=1;});L.addEventListener('pointermove',e=>{if(this.ld)go(e);});L.addEventListener('pointerup',()=>this.ld=0);L.addEventListener('pointercancel',()=>this.ld=0);
    tap($('#spd',r),()=>{this.speed=this.speed===1?2:1;$('#spd',r).textContent=this.speed+'×';$('#spd',r).classList.toggle('on',this.speed>1);});b.order('hold');this.cards();
  }
  /* everything that has come up, or is coming up, behind the line */
  holes(){const b=this.b,L=[...b.burrows.map(e=>({k:e.sector,s:e.s,t:e.lvl>1?'Burrow growing':'Burrow open',w:e.lvl+3})),...b.tunnels.map(q=>({k:q.k,s:q.s,t:'Ground breaking',w:2}))];const g={};for(const e of b.foes)if(e.dig&&e.delay<.2){const k=e.dig.k;(g[k]||(g[k]={k,s:e.dig.s,t:'Tunnelling under you',w:1,n:0})).n++;}for(const k in g)if(g[k].n>1)L.push(g[k]);return L.sort((a,b)=>b.w-a.w);}
  /* ── the bottom bar: standing orders by default, or the choices for whatever is selected ── */
  setBar(n){this.bar?.remove();this.bar=n;this.dock.append(n);}
  orders(){
    const b=this.b,v=this.v;this.setBar(bar([
      {k:'hold',t:'Hold',ic:'hold',c:'set',f:()=>this.stance('hold')},{k:'adv',t:'Advance',ic:'adv',c:'set adv',f:()=>this.stance('advance')},{k:'way',t:'Move',ic:'way',c:'set',a:'Move all troops to a waypoint',f:()=>this.moving()},
      {k:'orb',t:'Orbital',ic:'orbital',cd:1,a:'Orbital Lance',f:()=>{if(b.abil.orbital>0){sfx('no');return;}this.aiming();}},
      ...(b.m.overcharge?[{k:'ovr',t:'Boost',ic:'over',cd:1,a:'Overcharge turrets',f:()=>{if(!b.overcharge())sfx('no');}}]:[]),
      {k:'pz',t:'Pause',ic:'pause',f:()=>this.cb.pause()}]));this.stance(b.stance,1);
  }
  /* buttons: [label, handler, class, price?, id?] */
  choices(L){const n=el('<nav class="bar1"></nav>');this.pay=[];for(const [t,f,c,p,id] of L){const e=el(`<button class="btn act ${c||''}" ${id?`id="${id}"`:''}>${t}${p?` <span style="display:inline-flex;gap:4px;align-items:center">${ic('supply')}<span class="v">${p()}</span></span>`:''}</button>`);tap(e,f);n.append(e);if(p)this.pay.push([e,p]);}this.setBar(n);}
  aiming(){this.close();this.aim=true;this.mode='aim';this.tray.className='tray';this.tray.innerHTML=`<div class="info pane"><h3>Orbital Lance</h3><p>Tap the ground where it should strike.</p></div>`;this.choices([['Cancel',()=>{this.v.aimAt=null;this.aim=false;this.close();},'']]);}
  moving(){this.close();this.mode='move';this.info('Move and hold','Tap the ground. All troops fight their way there and hold it. To move one squad, tap that squad first.');this.choices([['Cancel',()=>this.close(),'']]);}
  stance(s,q){if(!q)this.b.order(s);for(const [i,k] of [['hold','hold'],['adv','advance'],['way','way']])$('#'+i,this.root)?.classList.toggle('on',s===k);if(!q)sfx('deploy');}
  cards(){
    this.mode='cards';const b=this.b;this.tray.className='tray cards';this.tray.innerHTML='';this.pay=[];this.deck(this.tray);this.orders();
  }
  /* the squads you can send, with trained reserves above them */
  deck(R,at){
    const b=this.b;this.C={};for(const k of b.m.troops){const T=TROOPS[k],c=el(`<div class="col"><button class="card" aria-label="Send ${T.n}, ${T.cost} supply"><img src="${IMG[k]}" alt=""><span class="nm">${T.n}</span><span class="ct">${ic('supply')}${T.cost}</span><i class="cdv" style="transform:scaleY(0)"></i><span class="s"></span></button></div>`);
      tap($('.card',c),()=>{if(!b.deploy(k)){sfx('no');if(b.supply<T.cost)this.flash('sup');}});if(b.reserves[k]>0){const d=el(`<button class="drop" aria-label="Drop ${T.n} reserve at the front">${ic('pod')}<span></span></button>`);tap(d,()=>{b.drop(k,at?.());if(!b.reserves[k])d.remove();});c.prepend(d);}
      R.append(c);this.C[k]=c;}
  }
  info(h,t){this.tray.className='tray';this.tray.innerHTML=`<div class="info pane"><h3>${h}</h3><p id="tx">${t}</p></div>`;this.xh=null;}
  no(){sfx('no');this.flash('sup');}
  build(p){
    this.sel=p;this.v.sel=p;this.mode='build';const b=this.b;
    if(p.ore){this.info(p.ore==='flux'?'Flux well':'Alloy seam',`An extractor fills up here and haulers carry it to the lander: supply now, ${p.ore} for the ship. Richer the further out you go.`);this.choices([['Cancel',()=>this.close(),'x'],['Build extractor',()=>{if(b.mine(p))this.close();else this.no();},'go',()=>BAL.extCost,'mine']]);return;}
    this.tray.className='tray';const N=b.m.towers.length;this.tray.innerHTML=`<div class="info pane" style="margin-bottom:8px"><p id="tx"></p></div><div class="cards ${N>6?'many':''}" style="--n:${Math.ceil(N/2)}"></div>`;const R=$('.cards',this.tray),cs={};
    const pick=k=>{const T=TOWERS[k];this.pick=k;p.ghost=T.range*(1+b.m.towerRange);for(const q in cs)cs[q].classList.toggle('pick',q===k);$('#tx',this.tray).innerHTML=`<b style="color:var(--txt)">${T.n}.</b> ${T.d}`;this.choices([['Cancel',()=>this.close(),'x'],[`Build ${T.n.split(' ')[0]}`,()=>{if(b.build(p,k))this.close();else this.no();},'go',()=>b.towerCost(k),'make']]);};
    for(const k of b.m.towers){const T=TOWERS[k],c=el(`<div class="col"><button class="card" aria-label="${T.n}"><img src="${IMG[k]}" alt=""><span class="nm">${T.n.split(' ')[0]}</span><span class="ct">${ic('supply')}${b.towerCost(k)}</span></button></div>`);cs[k]=$('.card',c);tap(cs[k],()=>pick(k));R.append(c);}
    this.cs=cs;pick(this.last&&cs[this.last]?this.last:b.m.towers[0]);
  }
  /* one menu for everything you own: what it is, then recycle and upgrade in the bar */
  tower(e){
    const b=this.b;this.sel=e;this.v.sel=e;this.mode='tower';this.tgt=null;const c=e.cls,T=TOWERS[e.kind],mk=['I','II','III','IV'][e.lvl-1],up=b.mkCost(e),nx=['','II','III','IV'][e.lvl],Q=e.sp&&T.spec[e.sp-1],pick=c==='tower'&&e.lvl===2;
    const nm=c==='core'?'Lander':c==='relay'?'Supply lander':c==='extractor'?(e.kind==='flux'?'Flux extractor':'Alloy extractor'):c==='hauler'?'Hauler':c==='troop'?TROOPS[e.kind].n:Q?Q.n+' '+T.n.split(' ')[0]:T.n;
    this.info(`${nm} <em>${c==='hauler'?'':'Mk '+mk}</em>`,'');
    if(c==='core'||c==='relay'){this.tray.firstChild.style.marginBottom='8px';const R=el('<div class="cards"></div>');this.tray.append(R);if(c==='core')this.deck(R);else{const n=this.trained(R,()=>({s:e.s+7,u:0}));if(!n)R.remove();}}
    const L=[['Close',()=>this.close(),'x']];
    if(c==='tower'||c==='extractor')L.push([`Recycle +${Math.round(e.spent*.6*(e.hp/e.maxhp))}`,()=>{b.sell(e);this.close();},'','','sell']);
    if(c==='troop'){L.push([`Recycle +${Math.round(b.refund(e))}`,()=>{b.recall(e);this.close();},'','','sell']);if(e.way)L.push(['Rejoin',()=>{for(const o of b.squadOf(e))o.way=null;sfx('deploy');this.tower(e);},'','','rejoin']);}
    if(c==='core'||c==='relay'){const k=c==='core'?0:e.sector;if(b.sectorCost(k))L.push(['Fortify',()=>{if(b.fortify(k))this.tower(e);else this.no();},'',()=>b.sectorCost(k),'fort']);}
    if(pick){ // the choice at Mk III
      this.tray.firstChild.style.marginBottom='8px';this.sp=this.sp||1;const R=el('<div class="specs"></div>');T.spec.forEach((q,i)=>{const o=el(`<button class="pane spec ${this.sp===i+1?'pick':''}" id="sp${i+1}"><b>${q.n}</b><span>${q.d}</span></button>`);tap(o,()=>{this.sp=i+1;this.tower(e);});R.append(o);});this.tray.append(R);
      L.push([T.spec[this.sp-1].n,()=>{if(b.mark(e,this.sp)){this.sp=0;this.tower(e);}else this.no();},'go',()=>b.mkCost(e),'up']);
    }else if(up&&c!=='hauler')L.push([L.length>2?'Mk '+nx:'Upgrade',()=>{if(c==='troop'?b.promote(e):b.mark(e))this.tower(e);else this.no();},'go',()=>b.mkCost(e),'up']);
    this.choices(L);
  }
  /* reserves trained on the ship, ready to drop on a spot */
  trained(R,at){const b=this.b;let n=0;for(const k in b.reserves){if(!(b.reserves[k]>0))continue;n++;const c=el(`<div class="col"><button class="card" aria-label="Drop ${TROOPS[k].n} here"><img src="${IMG[k]}" alt=""><span class="nm">${TROOPS[k].n}</span><span class="ct">${ic('pod')}<span class="v">Drop ${b.reserves[k]}</span></span></button></div>`);tap($('.card',c),()=>{b.drop(k,at());if(b.reserves[k]>0)$('.v',c).textContent='Drop '+b.reserves[k];else c.remove();});R.append(c);}return n;}
  /* a tap on open ground */
  ground(s,u,nm){
    this.close();const b=this.b,w=this.v.wayAt=b.clampWay(s,u);this.mode='ground';const n=b.friends.filter(e=>e.cls==='troop').length,tr=Object.values(b.reserves).some(x=>x>0);
    this.info(nm||'Waypoint',n?`${n} troops can advance here and hold.${tr?' Or drop trained reserves on it.':''}`:tr?'Drop trained reserves here, or send squads first.':'No troops in the field yet. Send a squad first.');
    if(tr){this.tray.firstChild.style.marginBottom='8px';const R=el('<div class="cards"></div>');this.trained(R,()=>w);this.tray.append(R);}
    this.choices([['Cancel',()=>this.close(),'x'],...(n?[['Advance here and hold',()=>{b.waypoint(w.s,w.u);this.close();},'go','','go']]:[])]);
  }
  ruin(k){const b=this.b;this.sel=this.v.sel=null;this.mode='ruin';this.rk=k;this.info('Relay down','Everything past here is cut off. Rebuild before the nest grows back.');this.choices([['Cancel',()=>this.close(),'x'],['Rebuild relay',()=>{if(b.rebuild(k))this.close();else this.no();},'go',()=>BAL.rebuild]]);}
  close(){if(this.sel)delete this.sel.ghost;if(this.pick)this.last=this.pick;this.sel=this.v.sel=null;this.v.wayAt=null;this.pick=null;this.sp=0;this.aim=false;this.cards();}
  flash(id){const e=$('#'+id,this.root).parentElement;e.animate([{background:'#b8402a'},{}],{duration:400});}
  hint(b,t){$('.hint',this.root)?.remove();this.dock.prepend(el(`<div class="hint pane"><b>${b}</b>${t}</div>`));}
  shout(a,s,c=''){$('.shout',this.root)?.remove();const e=el(`<div class="shout ${c} shade" role="status"><b>${a}</b><span>${s}</span></div>`);this.root.append(e);setTimeout(()=>e.remove(),2600);}
  pop(s,u,t){const p=this.v.screen(s,u,3);if(!p.ok)return;const e=el(`<div class="pop shade" style="transform:translate(${p.x-20}px,${p.y}px)">${t}</div>`);this.root.append(e);setTimeout(()=>e.remove(),1200);}
  /* a tap on the field */
  tapAt(x,y){
    const b=this.b,v=this.v,g=v.pick(x,y);
    if(this.mode==='move'){if(g){b.waypoint(g.s,g.u);this.close();}return;}
    let best=null,bd=38;const t=(s,u,h,f,bias=0)=>{const p=v.screen(s,u,h);if(!p.ok)return;const d=Math.hypot(p.x-x,p.y-y)-bias;if(d<bd){bd=d;best=f;}};
    for(const p of b.pads)if(p.b===null&&b.linked(p.sector))t(p.s,p.u,0,()=>this.build(p));
    for(const e of b.friends){if(e.hp<=0)continue;if(e.pad)t(e.s,e.u,1.4,()=>this.tower(e),4);else if(e.cls==='core'||e.cls==='relay')t(e.s,e.u,2,()=>this.tower(e),e.cls==='core'?26:12);else if(e.cls==='troop')t(e.s,e.u,(e.fly?3.4:0)+.8,()=>this.tower(e),e.r*6-4);else t(e.s,e.u,.8,()=>this.tower(e),-6);}
    for(const q of b.sectors)if(q.state==='ruin'&&q.k<=b.front+1)t(q.s,0,1,()=>this.ruin(q.k),16);
    const cur=this.sel;
    if(cur&&cur.cls==='troop'&&cur.hp>0&&g&&(!best||bd>14)){sfx('tap');b.waypoint(g.s,g.u,cur);this.tower(cur);return;} // squad in hand: the ground is an order
    if(best){sfx('tap');if(this.sel)delete this.sel.ghost;v.wayAt=null;best();return;}
    if(this.mode!=='cards'&&this.mode!=='ground'){this.close();return;}
    if(g&&Math.abs(g.u)<13&&g.s>-4){sfx('tap');const f=b.foes.find(e=>e.struct&&dist(e,g)<e.r+1.5);this.ground(g.s,g.u,f?{nest:'Nest',hive:'Hive',spine:'Spine'}[f.cls]:'');}else this.close();
  }
  hear(){ // sim events the player should be told about
    const b=this.b;for(const e of b.ev){
      if(e.type==='capture'){const more=b.n-e.k;this.shout('Sector taken',more>1?`${more} to the hive`:'The hive is next','good');if(this.b.stance==='advance')this.stance('hold');}
      else if(e.type==='rumble')this.shout('Behind you',`The ground is breaking in ${where(e.k)}`,'bad');
      else if(e.type==='sealed')this.pop(e.s,e.u,'+25');
      else if(e.type==='severed')this.shout('Relay lost','Everything past it is cut off','bad');
      else if(e.type==='regrow')this.shout('Nest regrown',`Sector ${e.k} is theirs again`,'bad');
      else if(e.type==='surge'&&e.why==='answer')setTimeout(()=>this.root.isConnected&&!b.over&&this.shout('The Thrum answers',`${e.n} inbound`,'bad'),1900);
      else if(e.type==='cargo')this.pop(3,-2,`+${e.amt}`);
    }
  }
  hints(dt){
    if(this.mode!=='cards'){$('.hint',this.root)?.remove();this.hk=-1;return;}
    if(!this.cb.teach)return;const b=this.b,has=c=>b.friends.some(e=>e.cls===c);
    const H=[[()=>has('tower'),'Plant a turret','Tap an empty gun pit beside the lander and build a Sentinel.'],[()=>has('troop'),'Send troops','Tap Vanguard below. Squads march to the front and hold it.'],[()=>b.way||b.friends.some(e=>e.way)||b.front>0,'Give orders','Tap the ground to send everyone there to hold. Tap a squad first to order just that squad.'],[()=>has('extractor'),'Start the supply line','Tap the ore beside the lander to mine alloy. Haulers bring it home.'],[()=>b.stance==='advance'||b.front>0,'Push outward','With two or three squads up front, press Advance to break the first nest.'],[()=>b.front>0,'Break the nest','Kill it and a supply lander comes down. Orbital helps.'],[()=>b.t-(this.capT??=b.t)>9||b.front>1,'New ground, new gun pits','Build out here. The swarm grows the further you push.'],[()=>b.friends.some(e=>e.cls==='tower'&&e.lvl>1)||b.front>1,'Fortify behind you','The swarm digs in where you are weak. Tap an older turret to upgrade it, or tap a lander to fortify its whole sector.']];
    while(this.hintI<H.length&&H[this.hintI][0]()){this.hintI++;this.hk=-1;}
    if(this.hintI>=H.length){$('.hint',this.root)?.remove();this.cb.teach=false;return;}
    if(this.hk!==this.hintI){this.hk=this.hintI;const h=H[this.hintI];this.hint(h[1],h[2]);}
  }
  about(e){
    const b=this.b,k=e.cls==='core'?0:e.sector,g=b.front&&k<b.front?b.guard(k):-1,gd=g<0?'':g>=1?' Turrets here can hold.':` <b class="bad">${g<.5?'Turrets here are too weak.':'Turrets here need upgrades.'}</b>`,H=`Hull ${Math.ceil(e.hp)} of ${Math.round(e.maxhp)}.`,o=e.online===false?' <b class="bad">Cut off from supply.</b>':'';
    if(e.cls==='core')return `${H} ${b.income.toFixed(1)} supply per second.${gd||' Send squads from here.'}`;
    if(e.cls==='relay')return `${H} Sends ${(BAL.relayPay*e.lvl).toFixed(1)} supply per second.${gd}`;
    if(e.cls==='hauler')return `Carrying ${Math.floor(e.cargo)} ${e.ore||'cargo'}. ${H}`;
    if(e.cls==='extractor')return `${Math.floor(e.store)} stored, waiting for a hauler. ${H}${o}`;
    if(e.cls==='troop'){const L=b.squadOf(e),h=L.reduce((a,x)=>a+x.hp,0),m=L.reduce((a,x)=>a+x.maxhp,0);return `${L.length} of ${TROOPS[e.kind].count} standing, health ${Math.round(h/m*100)}%. ${e.way?'Holding its own waypoint.':'<b style="color:var(--txt)">Tap the ground to send this squad there.</b>'}`;}
    return `${e.heal?`Repairs ${Math.round(e.heal)}/s`:`${Math.round(e.dmg*e.rate*(e.salvo||e.shells||e.drones||1))} damage per second${e.burn?` plus ${Math.round(e.burn)} burning`:''}`}, range ${Math.round(e.range)}. ${H}${o}`;
  }
  set(id,v){if(this.k[id]!==v){this.k[id]=v;$('#'+id,this.root).textContent=v;}}
  frame(dt){
    const b=this.b,r=this.root;this.set('sup',fmt(b.supply));this.set('wv',`Swarm ${Math.max(0,Math.ceil(b.waveT))}s`);this.set('th',`Threat ${b.threat.toFixed(1)}`);$('#wb',r).style.transform=`scaleX(${1-Math.min(1,Math.max(0,b.waveT)/b.waveGap)})`;
    const c=Math.max(0,b.core.hp/b.core.maxhp);this.set('cp',Math.ceil(c*100)+'%');const cb=$('#cb',r);cb.style.transform=`scaleX(${c})`;cb.style.background=c<.4?'#c4402a':'';
    if(this.mode==='cards'||(this.mode==='tower'&&this.sel?.cls==='core'))for(const k in this.C){const q=this.C[k],T=TROOPS[k],cd=Math.max(0,b.cds[k]||0),B=$('.card',q);B.classList.toggle('poor',b.supply<T.cost);$('.cdv',q).style.transform=`scaleY(${cd/(T.cd*(1-b.m.cd))})`;$('.s',q).textContent=cd>.2?Math.ceil(cd):'';const d=$('.drop span',q);if(d)d.textContent=b.reserves[k];}
    for(const [q,f] of this.pay)q.disabled=b.supply<f();
    if(this.mode==='tower'){let e=this.sel;if(e&&e.cls==='troop'&&e.hp<=0){const o=b.squadOf(e)[0];if(o)e=this.sel=this.v.sel=o;}if(!e||e.hp<=0)this.close();else{const h=this.about(e);if(this.xh!==h){$('#tx',r).innerHTML=h;this.xh=h;}}}
    else if(this.mode==='build'){if(!b.canPad(this.sel))this.close();else if(this.cs)for(const k in this.cs)this.cs[k].classList.toggle('poor',b.supply<b.towerCost(k));}else if(this.mode==='ruin'&&b.sectors[this.rk].state!=='ruin')this.close();else if(this.mode==='aim'&&!this.aim)this.close();
    for(const [id,k,m] of [['orb','orbital',42*(1-b.m.orbital)],['ovr','overcharge',50]]){const q=$('#'+id,r);if(!q)continue;const cd=Math.max(0,b.abil[k]);$('.cdv',q).style.transform=`scaleY(${cd/m})`;$('.s',q).textContent=cd>.2?Math.ceil(cd):'';}
    const H=this.holes(),q=H[0],ah=q?`${ic('over')}<b>${q.t}</b><span>${H.length>1?`${H.length} behind you`:where(q.k)}</span><em>View</em>`:'';if(this.ah!==ah){this.ah=ah;this.al.hidden=!q;this.al.innerHTML=ah;}
    this.hints(dt);this.v.inset=this.v.land?.05:Math.max(0,(this.dock.offsetHeight-90)/2/innerHeight)*.7;this.laneT=(this.laneT||0)-dt;if(this.laneT<=0){this.laneT=.1;this.strip();}
  }
  strip(){ // the whole war at a glance
    const c=this.cv,b=this.b,d=Math.min(2,devicePixelRatio||1),W=c.clientWidth,H=c.clientHeight;if(!W)return;if(c.width!==W*d||c.height!==H*d){c.width=W*d;c.height=H*d;}
    const x=c.getContext('2d'),h=W>H,L=h?W:H,T=h?H:W;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);if(!h){x.translate(0,H);x.rotate(-Math.PI/2);} // draw along +x = outward
    const P=s=>L*(.06+.88*s/b.len),m=T/2;x.fillStyle='#161b1e';x.fillRect(0,0,L,T);
    const f=P(b.front*SEC+(b.front?12:5));x.fillStyle='rgba(74,112,134,.55)';x.fillRect(0,0,f,T);x.fillStyle='rgba(120,34,22,.5)';x.fillRect(f,0,L-f,T);
    x.fillStyle='rgba(255,255,255,.1)';const v=P(this.v.f.s+(h?4:4));x.fillRect(v-L*.09,1,L*.18,T-2);x.strokeStyle='rgba(255,255,255,.65)';x.lineWidth=1.5;x.strokeRect(v-L*.09,1,L*.18,T-2);
    for(let k=0;k<b.front;k++){const g=Math.min(1,b.guard(k)),a=P(k?k*SEC-9:0),w=P(k*SEC+(k?14:15))-a;x.fillStyle='rgba(0,0,0,.55)';x.fillRect(a,T-6,w,5);x.fillStyle=g>=1?'#9fc0cc':g>=.5?'#f2ab48':'#e0482e';x.fillRect(a,T-6,w*Math.max(.08,g),5);} // can each rear sector hold?
    x.fillStyle='#e0593a';for(const e of b.foes)if(!e.struct){if(e.dig){x.globalAlpha=.6;x.fillStyle='#ffcf7a';}x.fillRect(P(e.s)-1.2,m+e.u*1.25-1.2,e.r>1?4:2.4,e.r>1?4:2.4);if(e.dig){x.globalAlpha=1;x.fillStyle='#e0593a';}}
    for(const e of b.friends){if(e.cls==='troop'){x.fillStyle='#cfdde0';x.fillRect(P(e.s)-1.4,m+e.u*1.25-1.4,2.8,2.8);}else if(e.cls==='hauler'){x.fillStyle='#e8b45a';x.fillRect(P(e.s)-1.6,m+e.u*1.25-1.6,3.2,3.2);}else if(e.cls==='tower'){x.fillStyle=e.online?'#fff':'#777';x.fillRect(P(e.s)-1.6,m+e.u*1.25-1.6,3.2,3.2);}}
    for(const s of b.sectors){const q=P(s.s),z=s.k===b.n||!s.k?8:6;x.save();x.translate(q,m);x.rotate(Math.PI/4);x.fillStyle=s.state==='held'?'#f2ab48':s.state==='ruin'?(performance.now()%600<300?'#fff':'#5c140c'):s.state==='deploy'?'#fff':'#c23a22';x.fillRect(-z/2-1,-z/2-1,z+2,z+2);x.restore();}
    const bl=performance.now()%500<280;for(const q of [...b.burrows,...b.tunnels]){const X=P(q.s),Y=m+q.u*1.25;x.fillStyle=bl?'#fff':'#ff4a26';x.beginPath();x.moveTo(X,Y-7);x.lineTo(X+7,Y+5);x.lineTo(X-7,Y+5);x.fill();}
  }
  destroy(){this.root.remove();}
}
