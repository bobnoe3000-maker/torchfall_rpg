/* In-battle interface: orders, cards, build tray, lane strip, hints. */
import {TROOPS,TOWERS,FOES} from '../data/data.js';
import {BAL,SEC} from '../sim/battle.js';
import {el,$,ic,tap,ui,toast,fmt} from './dom.js';
import {IMG} from './thumbs.js';
import {sfx} from '../core/audio.js';
export class Hud{
  constructor(b,view,cb){
    this.b=b;this.v=view;this.cb=cb;this.sel=null;this.aim=false;this.hintI=0;this.speed=1;this.k={};
    const r=this.root=el(`<div style="position:absolute;inset:0">
      <div class="hud-top"><div class="supply num cut" title="Supply">${ic('supply')}<span id="sup"></span></div>
        <div class="war cut"><div><span id="wv"></span><span class="th" id="th"></span></div><div class="bar"><i id="wb"></i></div></div><span class="sp"></span>
        <button class="sq cut" id="spd" aria-label="Game speed">1×</button><button class="sq cut" id="pz" aria-label="Pause">${ic('pause')}</button></div>
      <div class="lane"><canvas aria-label="Lane map"></canvas></div>
      <div class="core cut"><div><span>Core</span><span id="cp"></span></div><div class="bar" style="margin:0"><i id="cb"></i></div></div>
      <div class="foot"><div class="orders"><div class="stance cut"><button id="hold">${ic('hold')}Hold</button><button id="adv" class="adv">${ic('adv')}Advance</button></div>
        ${b.m.overcharge?`<button class="abil cut" id="ovr" aria-label="Overcharge turrets">${ic('over')}<i class="cdv"></i><span class="s"></span></button>`:''}
        <button class="abil cut" id="orb" aria-label="Orbital Lance">${ic('orbital')}<i class="cdv"></i><span class="s"></span></button></div><div class="tray"></div></div></div>`);
    ui().append(r);this.tray=$('.tray',r);this.foot=$('.foot',r);
    tap($('#hold',r),()=>this.stance('hold'));tap($('#adv',r),()=>this.stance('advance'));tap($('#pz',r),()=>cb.pause());
    tap($('#spd',r),()=>{this.speed=this.speed===1?2:1;$('#spd',r).textContent=this.speed+'×';});
    tap($('#orb',r),()=>{if(b.abil.orbital>0){sfx('no');return;}this.aim=!this.aim;if(this.aim){this.close();toast('Tap the ground to strike');}else view.aimAt=null;});
    if(b.m.overcharge)tap($('#ovr',r),()=>{if(!b.overcharge())sfx('no');});
    this.cv=$('.lane canvas',r);const L=$('.lane',r);const go=e=>{const q=this.cv.getBoundingClientRect(),k=q.width>q.height?(e.clientX-q.left)/q.width:1-(e.clientY-q.top)/q.height;view.jump(Math.max(0,Math.min(b.len,((k-.06)/.88)*b.len-4)));};
    L.addEventListener('pointerdown',e=>{L.setPointerCapture(e.pointerId);go(e);this.ld=1;});L.addEventListener('pointermove',e=>{if(this.ld)go(e);});L.addEventListener('pointerup',()=>this.ld=0);L.addEventListener('pointercancel',()=>this.ld=0);
    this.stance('hold',1);this.cards();
  }
  stance(s,q){this.b.stance=s;$('#hold',this.root).classList.toggle('on',s==='hold');$('#adv',this.root).classList.toggle('on',s==='advance');if(!q)sfx('deploy');}
  cards(){
    this.mode='cards';this.foot.classList.remove('has');const b=this.b;this.tray.className='tray cards';this.tray.innerHTML='';this.C={};
    for(const k of b.m.troops){const T=TROOPS[k],c=el(`<div class="col"><button class="card cut" aria-label="Send ${T.n}, ${T.cost} supply"><img src="${IMG[k]}" alt=""><i class="cdv" style="transform:scaleY(0)"></i><span class="s"></span><span class="nm">${T.n}</span><span class="ct">${ic('supply')}${T.cost}</span></button></div>`);
      tap($('.card',c),()=>{if(!b.deploy(k)){sfx('no');if(b.supply<T.cost)this.flash('sup');}});if(b.reserves[k]>0){const d=el(`<button class="drop cut" aria-label="Drop ${T.n} reserve at the front">${ic('pod')}<span></span></button>`);tap(d,()=>{b.drop(k);if(!b.reserves[k])d.remove();});c.prepend(d);}
      this.tray.append(c);this.C[k]=c;}
  }
  build(p){
    this.sel=p;this.v.sel=p;this.mode='build';this.foot.classList.add('has');const b=this.b;this.tray.className='tray';
    if(p.ore){this.tray.innerHTML='';const n=p.ore==='flux'?'Flux well':'Alloy seam';const s=el(`<div class="sel cut"><div><h3>${n}</h3><p>An extractor fills up here and haulers carry it to the Core: supply now, ${p.ore} for the base. Richer the further out you go.</p></div><button class="x" aria-label="Close">${ic('x')}</button><div class="b"><button class="btn cut" id="mine">Build extractor ${ic('supply')}${BAL.extCost}</button></div></div>`);
      tap($('.x',s),()=>this.close());tap($('#mine',s),()=>{if(b.mine(p))this.close();else{sfx('no');this.flash('sup');}});this.tray.append(s);this.pay=[[$('#mine',s),()=>BAL.extCost]];return;}
    this.tray.className='tray cards';this.tray.innerHTML='';this.pay=[];
    for(const k of b.m.towers){const T=TOWERS[k],c=el(`<div class="col"><button class="card cut" aria-label="Build ${T.n}"><img src="${IMG[k]}" alt=""><span class="nm">${T.n.split(' ')[0]}</span><span class="ct">${ic('supply')}<span class="v"></span></span></button></div>`),q=$('.card',c);
      tap(q,()=>{if(this.pick===k){if(b.build(p,k)){this.close();}else{sfx('no');this.flash('sup');}}else{this.pick=k;p.ghost=T.range*(1+b.m.towerRange);[...this.tray.children].forEach(e=>e.style.opacity=.55);c.style.opacity=1;this.tip(`<b>${T.n}</b>${T.d} Tap again to build.`);}});
      $('.v',c).textContent=b.towerCost(k);this.tray.append(c);this.pay.push([q,()=>b.towerCost(k)]);}
    const x=el(`<div class="col" style="flex:0 0 48px"><button class="sq cut" style="height:102px" aria-label="Close">${ic('x')}</button></div>`);tap($('button',x),()=>this.close());this.tray.append(x);this.pick=null;
  }
  tower(e){
    this.sel=e;this.v.sel=e;this.mode='tower';this.foot.classList.add('has');const b=this.b,T=TOWERS[e.kind],ex=e.cls==='extractor';this.tray.className='tray';this.tray.innerHTML='';
    const mk=['I','II','III'][e.lvl-1],s=el(`<div class="sel cut"><div><h3>${ex?(e.kind==='flux'?'Flux extractor':'Alloy extractor'):T.n} <em>${ex?'':'Mk '+mk}</em></h3><p id="tx"></p></div><button class="x" aria-label="Close">${ic('x')}</button><div class="b">${ex?'':`<button class="btn cut" id="up"></button>`}<button class="btn dim cut" id="sell"></button></div></div>`);
    tap($('.x',s),()=>this.close());if(!ex){const u=$('#up',s);u.innerHTML=e.lvl<3?`Upgrade to Mk ${['','II','III'][e.lvl]} ${ic('supply')}${b.mkCost(e)}`:'Fully upgraded';if(e.lvl>=3)u.disabled=true;tap(u,()=>{if(b.mark(e))this.tower(e);else sfx('no');});this.pay=e.lvl<3?[[u,()=>b.mkCost(e)]]:[];}else this.pay=[];
    $('#sell',s).innerHTML=`Recycle +${Math.round(e.spent*.6*(e.hp/e.maxhp))}`;tap($('#sell',s),()=>{b.sell(e);this.close();});this.tray.append(s);
  }
  ruin(k){const b=this.b;this.sel=this.v.sel=null;this.mode='ruin';this.foot.classList.add('has');this.rk=k;this.tray.className='tray';this.tray.innerHTML='';const s=el(`<div class="sel cut"><div><h3>Relay down</h3><p>Everything past here is cut off. Rebuild before the nest grows back.</p></div><button class="x" aria-label="Close">${ic('x')}</button><div class="b"><button class="btn cut">Rebuild relay ${ic('supply')}${BAL.rebuild}</button></div></div>`);const q=$('.btn',s);tap($('.x',s),()=>this.close());tap(q,()=>{if(b.rebuild(k))this.close();else sfx('no');});this.pay=[[q,()=>BAL.rebuild]];this.tray.append(s);}
  close(){if(this.sel)delete this.sel.ghost;this.sel=this.v.sel=null;this.pick=null;this.cards();}
  tip(h){this.tipT=5;$('.hint',this.root)?.remove();this.root.append(el(`<div class="hint cut">${h}</div>`));}
  flash(id){const e=$('#'+id,this.root).parentElement;e.animate([{background:'#a83a26'},{}],{duration:350});}
  shout(a,s,c=''){$('.shout',this.root)?.remove();const e=el(`<div class="shout ${c} on-dark" role="status"><b>${a}</b><span>${s}</span></div>`);this.root.append(e);setTimeout(()=>e.remove(),2600);}
  pop(s,u,t){const p=this.v.screen(s,u,3);if(!p.ok)return;const e=el(`<div class="pop on-dark" style="transform:translate(${p.x-20}px,${p.y}px)">${t}</div>`);this.root.append(e);setTimeout(()=>e.remove(),1200);}
  /* a tap on the field */
  tapAt(x,y){
    const b=this.b,v=this.v;let best=null,bd=40;
    const t=(s,u,h,f,bias=0)=>{const p=v.screen(s,u,h);if(!p.ok)return;const d=Math.hypot(p.x-x,p.y-y)-bias;if(d<bd){bd=d;best=f;}};
    for(const p of b.pads)if(p.b===null&&b.linked(p.sector))t(p.s,p.u,0,()=>this.build(p));
    for(const e of b.friends)if(e.pad&&e.hp>0)t(e.s,e.u,1.4,()=>this.tower(e),4);
    for(const q of b.sectors)if(q.state==='ruin'&&q.k<=b.front+1)t(q.s,0,1,()=>this.ruin(q.k),16);
    if(best){sfx('tap');if(this.sel)delete this.sel.ghost;best();}else if(this.mode!=='cards')this.close();
  }
  hear(){ // sim events the player should be told about
    const b=this.b;for(const e of b.ev){
      if(e.type==='capture'){const more=b.n-e.k;this.shout('Sector taken',more>1?`${more} to the hive`:'The hive is next','good');if(this.b.stance==='advance')this.stance('hold',1);}
      else if(e.type==='severed')this.shout('Relay lost','Everything past it is cut off','bad');
      else if(e.type==='regrow')this.shout('Nest regrown',`Sector ${e.k} is theirs again`,'bad');
      else if(e.type==='surge'&&e.why==='answer')setTimeout(()=>this.root.isConnected&&!b.over&&this.shout('The Thrum answers',`${e.n} inbound`,'bad'),1900);
      else if(e.type==='cargo')this.pop(3,-2,`+${e.amt}`);
    }
  }
  hints(dt){
    if(this.tipT>0){this.tipT-=dt;if(this.tipT<=0)$('.hint',this.root)?.remove();return;}
    if(!this.cb.teach)return;const b=this.b,has=c=>b.friends.some(e=>e.cls===c);
    const H=[[()=>has('tower'),'Plant a turret','Tap an empty gun pit near the Core, then pick a Sentinel.'],[()=>has('troop'),'Send troops','Tap Vanguard. Squads march to the front and hold it.'],[()=>has('extractor'),'Start the supply line','Tap the ore beside the Core to mine alloy. Haulers bring it home.'],[()=>b.stance==='advance'||b.front>0,'Push outward','With two or three squads up front, press Advance to break the first nest.'],[()=>b.front>0,'Break the nest','Kill it and a relay drops from orbit. Orbital Lance helps.'],[()=>b.t-(this.capT??=b.t)>9||b.front>1,'New ground, new gun pits','Build out here. The swarm grows the further you push.']];
    while(this.hintI<H.length&&H[this.hintI][0]()){this.hintI++;this.hk=-1;}
    if(this.hintI>=H.length){$('.hint',this.root)?.remove();this.cb.teach=false;return;}
    if(this.hk!==this.hintI){this.hk=this.hintI;$('.hint',this.root)?.remove();const h=H[this.hintI];this.root.append(el(`<div class="hint cut"><b>${h[1]}</b>${h[2]}</div>`));}
  }
  set(id,v){if(this.k[id]!==v){this.k[id]=v;$('#'+id,this.root).textContent=v;}}
  frame(dt){
    const b=this.b,r=this.root;this.set('sup',fmt(b.supply));this.set('wv',`Swarm ${Math.max(0,Math.ceil(b.waveT))}s`);this.set('th',`Threat ${b.threat.toFixed(1)}`);$('#wb',r).style.transform=`scaleX(${1-Math.max(0,b.waveT)/BAL.waveEvery})`;
    const c=Math.max(0,b.core.hp/b.core.maxhp);this.set('cp',Math.ceil(c*100)+'%');const cb=$('#cb',r);cb.style.transform=`scaleX(${c})`;cb.style.background=c<.4?'#b5341e':'';
    if(this.mode==='cards')for(const k in this.C){const q=this.C[k],T=TROOPS[k],cd=Math.max(0,b.cds[k]||0),B=$('.card',q);B.classList.toggle('poor',b.supply<T.cost);$('.cdv',q).style.transform=`scaleY(${cd/(T.cd*(1-b.m.cd))})`;$('.s',q).textContent=cd>.2?Math.ceil(cd):'';const d=$('.drop span',q);if(d)d.textContent=b.reserves[k];}
    else{for(const [q,f] of this.pay||[]){const p=b.supply<f();if(q.classList.contains('card'))q.classList.toggle('poor',p);else q.disabled=p;}
      if(this.mode==='tower'){const e=this.sel;if(!e||e.hp<=0)this.close();else{const x=$('#tx',r);if(x){const o=e.online?'':' <b style="color:var(--thrum)">Cut off from supply.</b>';const h=e.cls==='extractor'?`${Math.floor(e.store)} stored, waiting for a hauler. Hull ${Math.ceil(e.hp)}.${o}`:`${e.heal?`Repairs ${Math.round(e.heal)}/s`:`${Math.round(e.dmg*e.rate)} damage per second`}, range ${Math.round(e.range)}. Hull ${Math.ceil(e.hp)} of ${Math.round(e.maxhp)}.${o}`;if(this.xh!==h){x.innerHTML=h;this.xh=h;}}}}
      else if(this.mode==='build'&&!b.canPad(this.sel))this.close();else if(this.mode==='ruin'&&b.sectors[this.rk].state!=='ruin')this.close();}
    for(const [id,k,m] of [['orb','orbital',42*(1-b.m.orbital)],['ovr','overcharge',50]]){const q=$('#'+id,r);if(!q)continue;const cd=Math.max(0,b.abil[k]);$('.cdv',q).style.transform=`scaleY(${cd/m})`;$('.s',q).textContent=cd>.2?Math.ceil(cd):'';}
    $('#orb',r).classList.toggle('arm',this.aim);this.hints(dt);this.laneT=(this.laneT||0)-dt;if(this.laneT<=0){this.laneT=.1;this.strip();}
  }
  strip(){ // the whole war at a glance
    const c=this.cv,b=this.b,d=Math.min(2,devicePixelRatio||1),W=c.clientWidth,H=c.clientHeight;if(!W)return;if(c.width!==W*d||c.height!==H*d){c.width=W*d;c.height=H*d;}
    const x=c.getContext('2d'),h=W>H,L=h?W:H,T=h?H:W;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);if(!h){x.translate(0,H);x.rotate(-Math.PI/2);} // draw along +x = outward
    const P=s=>L*(.06+.88*s/b.len),m=T/2;x.fillStyle='rgba(26,22,18,.9)';x.fillRect(0,m-15,L,30);
    const f=P(b.front*SEC+(b.front?12:5));x.fillStyle='rgba(150,128,74,.42)';x.fillRect(0,m-15,f,30);x.fillStyle='rgba(120,26,14,.42)';x.fillRect(f,m-15,L-f,30);
    x.fillStyle='rgba(255,255,255,.1)';const v=P(this.v.f.s+(h?4:4));x.fillRect(v-L*.09,m-15,L*.18,30);x.strokeStyle='rgba(255,255,255,.65)';x.lineWidth=1.5;x.strokeRect(v-L*.09,m-14,L*.18,28);
    x.fillStyle='#e0593a';for(const e of b.foes)if(!e.struct){x.fillRect(P(e.s)-1.2,m+e.u*1.25-1.2,e.r>1?4:2.4,e.r>1?4:2.4);}
    for(const e of b.friends){if(e.cls==='troop'){x.fillStyle='#cfdde0';x.fillRect(P(e.s)-1.4,m+e.u*1.25-1.4,2.8,2.8);}else if(e.cls==='hauler'){x.fillStyle='#e8b45a';x.fillRect(P(e.s)-1.6,m+e.u*1.25-1.6,3.2,3.2);}else if(e.cls==='tower'){x.fillStyle=e.online?'#fff':'#777';x.fillRect(P(e.s)-1.6,m+e.u*1.25-1.6,3.2,3.2);}}
    for(const s of b.sectors){const q=P(s.s),z=s.k===b.n||!s.k?8:6;x.save();x.translate(q,m);x.rotate(Math.PI/4);x.fillStyle=s.state==='held'?'#d9b05c':s.state==='ruin'?(performance.now()%600<300?'#fff':'#5c140c'):s.state==='deploy'?'#fff':'#c23a22';x.fillRect(-z/2-1,-z/2-1,z+2,z+2);x.restore();}
  }
  destroy(){this.root.remove();}
}
