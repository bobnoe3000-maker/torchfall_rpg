/* The war itself. Works in lane space: s = distance out from the Core, u = sideways.
   Knows nothing about rendering — it only pushes events for the view and audio to read. */
import {TOWERS,TROOPS,FOES} from '../data/data.js';
export const SEC=26;                       // length of one sector
const R=Math.random;
export const BAL={
  supply0:150,regen:2.6,relayHp:900,coreHp:2400,nestHp:850,spineHp:340,hiveHp:3400,
  waveEvery:24,wave0:5,waveFront:3.9,waveTime:.010,answer:8,deployT:2.6,ruinT:32,rebuild:60,
  extCost:45,extRate:.8,extOut:.4,lv:.16,mk:[1,1.6,2.4,3.4],mkCost:[0,.8,1.4,2.1],burrowEvery:42,burrowHp:240,burrowGrow:22,gapMin:14,gapFront:1.6,flankEase:.85,deep:3,scent:[2.6,2.2],need:[50,42],relayPay:.5,flank:.35,flankMax:.85,burrow:[1.5,2.5],maxFoes:230,
};
let ID=1;
export class Battle{
  constructor(op,planet,m,rng=R){
    this.op=op;this.planet=planet;this.m=m;this.rng=rng;
    this.n=op.sectors;this.len=(this.n)*SEC;
    this.t=0;this.over=null;this.supply=BAL.supply0+(m.hq-1)*25;
    this.bank={alloy:0,flux:0,intel:0};this.lost=0;this.kills=0;this.peak=0;
    this.friends=[];this.foes=[];this.shots=[];this.ev=[];this.pads=[];this.sectors=[];
    this.stance='hold';this.way=null;this.sqN=0;this.waveT=20;this.waveN=0;this.cds={};this.abil={orbital:0,overcharge:0};this.over_t=0;
    this.burrowT=BAL.burrowEvery*.5;this.tunnels=[];this.tr=6;
    this.reserves={...m.reserves};this.pods=[];this.pending=[];
    this.core=this.struct(0,'core','core',0,0,BAL.coreHp*(1+.18*(m.hq-1)),{r:3.4,sector:0});
    for(let k=0;k<=this.n;k++)this.mkSector(k);
    this.front=0;this.haulers=[];
    for(let i=0;i<2+m.haulers;i++)this.haulers.push({wait:2+i*3});
  }
  emit(type,o){this.ev.push({type,...o});}
  struct(side,cls,kind,s,u,hp,o){
    const e={id:ID++,side,cls,kind,s,u,hp,maxhp:hp,struct:1,armor:0,cdT:R(),ret:R()*.3,yaw:side?0:Math.PI,r:1.2,online:true,lvl:1,hit:0,recoil:0,...o};
    (side?this.foes:this.friends).push(e);return e;
  }
  mkSector(k){
    const s=k*SEC,op=this.op,sc={k,s,state:k===0?'held':k===this.n?'hive':'nest',obj:null,t:0,spines:[]};
    this.sectors.push(sc);
    if(k<this.n){
      const f=k%2?1:-1;
      const slots=k===0?[[8,-6.2],[8,6.2],[14,-7.4],[14,7.4]]:[[-7,-6.8*f],[-1.5,7.4*f],[4.5,-7.2*f],[9.5,6.6*f],[11,-6.4*f]];
      slots.forEach(([ds,u],i)=>this.pads.push({id:this.pads.length,sector:k,s:s+ds,u,b:null}));
      this.pads.push({id:this.pads.length,sector:k,s:s+(k===0?4:-5),u:k===0?8.6:8.8*f,ore:(k%3===1)?'flux':'alloy',b:null});
    }
    if(k>0){
      const d=op.diff,hive=k===this.n,hp=hive?BAL.hiveHp*(.7+.15*this.n):BAL.nestHp*(1+.16*(k-1));
      sc.obj=this.struct(1,hive?'hive':'nest',hive?'hive':'nest',s,0,hp*(.55+.45*d),{r:hive?3.6:2.3,sector:k});
      const ns=hive?3:Math.min(3,1+(k>>1));
      for(let i=0;i<ns;i++)sc.spines.push(this.spine(k,s-6+i*4.5+(hive?-3:0),(i%2?1:-1)*(4.6+i*.5)));
      const g=hive?8:3+k;for(let i=0;i<g;i++)this.spawn(this.pickFoe(4),s-3+R()*6,(R()-.5)*9,{guard:s});
      if(hive&&op.boss)this.spawn('herald',s-7,0,{guard:s});
    }
  }
  spine(k,s,u){const d=this.op.diff;return this.struct(1,'spine','spine',s,u,BAL.spineHp*(.55+.45*d),{r:1.1,sector:k,dmg:15*Math.pow(d,.8),rate:.75,range:12,fx:'acid',air:1});}
  /* ── helpers ── */
  /* the further out, the shorter the breather between swarms */
  get waveGap(){return Math.max(BAL.gapMin,BAL.waveEvery-BAL.gapFront*this.front);}
  get burrows(){return this.foes.filter(e=>e.cls==='burrow'&&e.hp>0);}
  get threat(){return 1+this.front*.9+this.t/200;}
  /* supply per second: the lander, plus every sector you hold */
  get income(){let v=BAL.regen+.12*(this.m.hq-1)+.9*(this.core.lvl-1);for(let k=1;k<=this.front;k++)v+=BAL.relayPay*(this.sectors[k].obj?.lvl||0);return v;}
  /* how much turret a held sector needs to look after itself, and how close it is (1 = covered) */
  need(){return BAL.need[0]+BAL.need[1]*this.front;}
  guard(k){return this.front<1||k>=this.front?1:this.strength(k)/this.need();}
  relay(k){const sc=this.sectors[k];return k===0?this.core:sc.obj;}
  linked(k){return k<=this.front;}
  goal(){ // where troops are ordered to be
    const f=this.front;if(this.stance==='way'&&this.way)return this.way.s;
    if(this.stance==='advance'&&f<this.n)return (f+1)*SEC;
    return f*SEC+(f===0?11:7);
  }
  towerCost(k){return Math.round(TOWERS[k].cost*(1-this.m.towerCost)*(1+.06*Math.max(0,this.friends.filter(e=>e.cls==='tower').length-6))/5)*5;}
  mkCost(e){ // price of the next field upgrade, for anything you own
    if(e.lvl>=(e.cls==='tower'?4:3))return 0;if(e.cls==='core')return [0,120,220][e.lvl];if(e.cls==='relay')return [0,70,130][e.lvl];if(e.cls==='extractor')return [0,50,95][e.lvl];
    if(e.cls==='troop')return Math.round(TROOPS[e.kind].cost*[0,.6,1][e.lvl]/5)*5;
    return Math.round(TOWERS[e.kind].cost*(1-this.m.towerCost)*BAL.mkCost[e.lvl]/5)*5;
  }
  tstat(e){ // resolve a turret's live numbers
    if(e.cls==='extractor'){const f=e.hp/e.maxhp;e.maxhp=320*(1+.4*(e.lvl-1));e.hp=e.maxhp*f;return;}
    if(e.cls==='relay'){const g=e.lvl-1+(this.m.relayGun?1:0);if(g){e.dmg=9*g*(1+this.m.towerDmg);e.rate=3;e.range=12;e.air=e.ground=1;e.fx='tracer';}return;}
    const T=TOWERS[e.kind],l=this.m.lv[e.kind]||1,L=1+BAL.lv*(l-1),g=L*BAL.mk[e.lvl-1],q=e.sp?T.spec[e.sp-1]:{},x=(k,v)=>v*(q.x?.[k]||1)+(q.a?.[k]||0);
    for(const k of ['air','ground','fx','min','chain','pulse','slow','cone','salvo','drones','pierce','splash','taunt'])if(T[k]!==undefined)e[k]=x(k,T[k])||T[k];if(q.set)Object.assign(e,q.set);
    e.dmg=x('dmg',T.dmg||0)*g*(1+this.m.towerDmg);e.burn=x('burn',T.burn||0)*g*(1+this.m.towerDmg);e.heal=x('heal',T.heal||0)*g;e.rate=x('rate',T.rate);e.range=x('range',T.range)*(1+this.m.towerRange)*(1+.04*(e.lvl-1));e.armor=x('armor',T.armor||1)+(e.lvl-1);
    const mh=x('hp',T.hp)*L*(1+.45*(e.lvl-1)),f=e.maxhp?e.hp/e.maxhp:1;e.maxhp=mh;e.hp=mh*f;
  }
  /* ── player orders ── */
  canPad(p){return p.b===null&&this.linked(p.sector)&&!this.over;}
  build(p,k){
    const c=this.towerCost(k);if(!this.canPad(p)||p.ore||this.supply<c)return false;
    this.supply-=c;const e=this.struct(0,'tower',k,p.s,p.u,1,{r:1.3,sector:p.sector,pad:p,rise:0});
    this.tstat(e);p.b=e;e.spent=c;this.emit('build',{e});return e;
  }
  mine(p){
    if(!p.ore||!this.canPad(p)||this.supply<BAL.extCost)return false;
    this.supply-=BAL.extCost;const e=this.struct(0,'extractor',p.ore,p.s,p.u,320,{r:1.4,sector:p.sector,pad:p,rise:0,store:0,cap:40});
    p.b=e;e.spent=BAL.extCost;this.emit('build',{e});return e;
  }
  /* at Mk II the next step is a choice: sp 1 or 2 */
  mark(e,sp){const c=this.mkCost(e);if(e.cls==='tower'&&e.lvl===2&&!sp)return false;if(!c||this.supply<c||!this.linked(e.sector))return false;this.supply-=c;e.lvl++;if(sp)e.sp=sp;
    if(e.cls==='core'||e.cls==='relay'){const g=e.cls==='core'?1.3:1.5;e.maxhp*=g;e.hp=Math.min(e.maxhp,e.hp*g+e.maxhp*.35);if(e.cls==='relay')this.tstat(e);this.emit('build',{e,up:1});return true;}
    e.spent+=c;this.tstat(e);e.rise=.4;this.emit('build',{e,up:1});return true;}
  /* raise every turret in a sector that has a plain next step */
  sectorSet(k){return this.friends.filter(e=>e.cls==='tower'&&e.sector===k&&e.hp>0&&(e.lvl===1||e.lvl===3));}
  sectorCost(k){return this.sectorSet(k).reduce((a,e)=>a+this.mkCost(e),0);}
  fortify(k){const c=this.sectorCost(k);if(!c||this.supply<c||!this.linked(k))return false;for(const e of this.sectorSet(k))this.mark(e);return true;}
  /* how well a sector could look after itself */
  strength(k){return this.friends.reduce((a,e)=>a+(e.sector===k&&e.hp>0?(e.cls==='tower'?TOWERS[e.kind].cost*BAL.mk[e.lvl-1]:e.cls==='relay'?40*(e.lvl-1):0):0),0);}
  sell(e){this.supply+=Math.round(e.spent*.6*(e.hp/e.maxhp));e.pad.b=null;e.hp=0;e.gone=1;this.emit('sell',{e});}
  /* ── squads: everyone who deployed together ── */
  squadOf(e){return this.friends.filter(o=>o.sq===e.sq&&o.cls==='troop'&&o.hp>0);}
  promote(e){const c=this.mkCost(e);if(!c||this.supply<c||this.over)return false;this.supply-=c;for(const o of this.squadOf(e)){o.lvl++;o.spent=(o.spent||0)+c/TROOPS[o.kind].count;o.maxhp*=1.4;o.hp=o.maxhp;o.dmg*=1.35;}this.emit('promote',{e});return true;}
  refund(e){return this.squadOf(e).reduce((a,o)=>a+(TROOPS[o.kind].cost/TROOPS[o.kind].count+(o.spent||0))*.6*o.hp/o.maxhp,0);}
  recall(e){const L=this.squadOf(e);this.supply=Math.min(999,this.supply+Math.round(this.refund(e)));for(const o of L){o.hp=0;o.gone=1;this.emit('sell',{e:o});}return true;}
  /* ── waypoints: go there, fighting on the way, then hold ── */
  clampWay(s,u){return {s:Math.max(4,Math.min(Math.min(this.n,this.front+1)*SEC+3,s)),u:Math.max(-8.5,Math.min(8.5,u))};}
  order(st){this.stance=st;this.way=null;for(const e of this.friends)e.way=null;}
  waypoint(s,u,who){const w=this.clampWay(s,u);if(who)for(const o of this.squadOf(who))o.way=w;else{this.order('way');this.way=w;}this.emit('way',w);return w;}
  rebuild(k){
    const sc=this.sectors[k];if(sc.state!=='ruin'||this.supply<BAL.rebuild||k>this.front+1)return false;
    this.supply-=BAL.rebuild;sc.state='deploy';sc.t=BAL.deployT;this.emit('beam',{s:sc.s,u:0,k});return true;
  }
  deploy(k){
    const T=TROOPS[k];if((this.cds[k]||0)>0||this.supply<T.cost||this.over)return false;
    this.supply-=T.cost;this.cds[k]=T.cd*(1-this.m.cd);this.squad(k,5,0);this.emit('deploy',{kind:k});return true;
  }
  squad(k,s,u=0,way=null){const T=TROOPS[k];this.sqN++;for(let i=0;i<T.count;i++){const e=this.troop(k,s-i*.8+R(),u+((i%2?1:-1)*(1.2+(i>>1)*1.5))+(R()-.5));e.sq=this.sqN;e.way=way;}}
  drop(k,at){ // reserves arrive by pod: at the front, or on a chosen spot, where they hold
    if(!(this.reserves[k]>0)||this.over)return false;
    this.reserves[k]--;const w=at&&this.clampWay(at.s,at.u),s=w?Math.min(w.s,this.front*SEC+16):this.front*SEC+(this.front?9:12),u=w?w.u:(R()-.5)*6;
    this.pods.push({k,s,u,t:1.5,way:w});this.emit('pod',{s,u,t:1.5});return true;
  }
  orbital(s,u){
    if(this.abil.orbital>0||this.over)return false;
    this.abil.orbital=42*(1-this.m.orbital);this.pending.push({t:1.1,s,u});this.emit('orbital',{s,u,t:1.1});return true;
  }
  overcharge(){if(!this.m.overcharge||this.abil.overcharge>0)return false;this.abil.overcharge=50;this.over_t=8;this.emit('overcharge',{});return true;}
  /* ── spawning ── */
  troop(k,s,u){
    const T=TROOPS[k],l=this.m.lv[k]||1,g=1+BAL.lv*(l-1);
    const e={id:ID++,side:0,cls:'troop',kind:k,s,u,hp:T.hp*g*(1+this.m.troopHp),dmg:T.dmg*g*(1+this.m.troopDmg),rate:T.rate,range:T.range,armor:(T.armor||0),
      splash:T.splash,speed:T.speed*(1+this.m.troopSpeed),r:T.r,fly:T.fly,air:T.air,ground:1,fx:T.fx,cdT:R()*.4,ret:R()*.3,yaw:Math.PI,walk:R()*6,hit:0,recoil:0,slot:(R()-.5)*12,lag:R()*7,tgt:null,lvl:1,way:null};
    e.maxhp=e.hp;this.friends.push(e);return e;
  }
  spawn(k,s,u,o){
    const F=FOES[k],d=this.op.diff,h=Math.pow(d,.85);
    const e={id:ID++,side:1,cls:'foe',kind:k,s,u,hp:F.hp*h*(F.boss?.55+.12*d:1),dmg:F.dmg*Math.pow(d,.75),rate:F.rate,range:F.range,armor:F.armor||0,splash:F.splash,speed:F.speed*(.92+R()*.16),
      r:F.r,fly:F.fly,air:1,ground:1,fx:F.fx||'bite',suicide:F.suicide,brood:F.brood,broodT:4,cdT:R(),ret:R()*.4,yaw:0,walk:R()*6,hit:0,recoil:0,slot:(R()-.5)*15,boss:F.boss,tgt:null,slowT:0,rise:0,...o};
    if(F.dig&&this.front>0&&e.guard===undefined&&!e.nodig){const k=R()*this.front|0,T=this.friends.filter(o=>o.struct&&o.sector===k&&o.cls!=='core');const q=T[R()*T.length|0]||this.relay(k);e.dig={k,s:q.s+(q.cls==='core'?7:2.5),u:q.u*.7};}
    e.maxhp=e.hp;this.foes.push(e);return e;
  }
  pickFoe(maxc){
    const lv=this.front+1+this.op.op,pool=this.planet.foes.filter(f=>FOES[f].c<=maxc&&(f==='skitter'||FOES[f].c<=2.2+lv*2.6));
    let w=pool.map(f=>f==='skitter'?2.4:1),x=R()*w.reduce((a,b)=>a+b,0);
    for(let i=0;i<pool.length;i++){x-=w[i];if(x<=0)return pool[i];}return 'skitter';
  }
  surge(budget,from,why){
    this.waveN++;const s=from*SEC;let n=0;
    while(budget>.5&&this.foes.length<BAL.maxFoes){
      const k=this.pickFoe(budget+.5),c=FOES[k].c;budget-=c;
      const pack=k==='skitter'?Math.min(4,1+Math.max(0,Math.floor(budget/2))):1;budget-=(pack-1)*c;
      const u=(R()-.5)*13;for(let i=0;i<pack;i++){this.spawn(k,s+R()*7-2,u+(R()-.5)*3,{delay:n*.07});n++;}
    }
    this.emit('surge',{n,s,why});
  }
  waveSize(){return (BAL.wave0+BAL.waveFront*Math.min(this.front,BAL.deep+(this.front-BAL.deep)*.5))*(1+BAL.waveTime*this.t/10)*(.8+.2*this.op.diff);}
  /* ── the tick ── */
  step(dt){
    if(this.over){this.t+=dt;this.moveShots(dt);this.friends=this.friends.filter(e=>e.hp>0);this.foes=this.foes.filter(e=>e.hp>0);return;}
    this.t+=dt;const m=this.m;
    this.supply=Math.min(999,this.supply+this.income*dt);
    for(const k in this.cds)if(this.cds[k]>0)this.cds[k]-=dt;
    for(const k in this.abil)if(this.abil[k]>0)this.abil[k]-=dt;
    if(this.over_t>0)this.over_t-=dt;
    this.waveT-=dt;
    if(this.waveT<=0){this.waveT=this.waveGap;const w=this.waveSize(),q=Math.min(BAL.flankMax,BAL.flank*(Math.min(BAL.deep,this.front)-1));this.surge(w*(1-Math.max(0,q)*BAL.flankEase),Math.min(this.n,this.front+2),'wave');if(q>0)this.flank(w*q);}
    this.stepRear(dt);
    this.pods=this.pods.filter(p=>{p.t-=dt;if(p.t>0)return true;this.squad(p.k,p.s,p.u*.8,p.way);this.blast(0,p.s,p.u,3.4,70*(1+BAL.lv*((m.lv[p.k]||1)-1)));this.emit('land',{s:p.s,u:p.u});return false;});
    this.pending=this.pending.filter(p=>{p.t-=dt;if(p.t>0)return true;this.blast(0,p.s,p.u,5.6,340*(1+.12*(m.hq-1)));this.emit('strike',{s:p.s,u:p.u});return false;});
    this.stepSectors(dt);this.stepHaulers(dt);
    for(const e of this.friends)if(e.struct)this.stepStruct(e,dt);else if(e.cls==='troop')this.stepTroop(e,dt);else if(e.cls==='drone')this.stepDrone(e,dt);
    for(const e of this.foes)if(e.struct){if(e.burnT>0){e.burnT-=dt;e.hp-=e.burn*dt;if(e.hp<=0){this.died(e);continue;}}this.fire(e,dt);if(e.cls==='burrow')this.stepBurrow(e,dt);}else this.stepFoe(e,dt);
    this.separate(this.foes,dt);this.separate(this.friends,dt);
    this.moveShots(dt);
    this.friends=this.friends.filter(e=>e.hp>0);this.foes=this.foes.filter(e=>e.hp>0);
  }
  /* ── pressure behind the line ── once you push out, the Thrum never quite stop, and they dig */
  stepRear(dt){
    const f=this.front,d=.8+.2*this.op.diff;if(f<1){this.burrowT=Math.max(this.burrowT,BAL.burrowEvery*.5);return;}
    this.tr-=dt;if(this.tr<=0&&this.foes.length<BAL.maxFoes){this.tr=Math.max(2.4,8.5-1.1*f);const u=(R()-.5)*12,n=1+(R()*(.6+f*.45)|0);for(let i=0;i<n;i++)this.spawn('skitter',Math.min(this.n,f+1)*SEC+R()*5,u+i,{});}
    this.burrowT-=dt;
    if(this.burrowT<=0){
      if(this.burrows.length+this.tunnels.length>=Math.min(4,1+Math.floor(f*.6))){this.burrowT=5;return;}
      this.burrowT=BAL.burrowEvery/(1+.32*(f-1))*(.8+R()*.4);
      const k=this.soft();let s,u,n=0;do{s=k*SEC+(k?3:15)+R()*(k?14:5);u=(R()<.5?-1:1)*(2.6+R()*5.4);}while(n++<30&&this.pads.some(p=>Math.hypot(p.s-s,p.u-u)<3));
      const t=this.m.seismic?8:4.5;this.tunnels.push({s,u,k,t});this.emit('rumble',{s,u,k,t});}
    this.tunnels=this.tunnels.filter(q=>{q.t-=dt;if(q.t>0)return true;const e=this.struct(1,'burrow','burrow',q.s,q.u,BAL.burrowHp*(.7+.4*Math.min(BAL.deep,f))*(.55+.45*this.op.diff)*(this.m.seismic?.6:1),{r:1.7,sector:q.k,rise:0,sp:.8});this.emit('burrow',{e,k:q.k,s:q.s,u:q.u});return false;});
  }
  /* where they come up: usually the sector least able to stop them */
  soft(){const f=this.front;let k=R()*f|0;if(R()<.6)for(let i=0;i<f;i++)if(this.strength(i)<this.strength(k))k=i;return k;}
  /* part of a swarm goes under the line and surfaces together in a rear sector */
  flank(b){
    /* they go where it is easy: a bare sector draws far more of them than a fortified one */
    const k=this.soft();b*=BAL.scent[0]-BAL.scent[1]*Math.min(1,this.guard(k));const s=k*SEC+(k?6:16)+R()*(k?9:4),u=(R()<.5?-1:1)*(1+R()*4),s0=Math.min(this.n,this.front+1)*SEC;let n=0;
    while(b>.5&&this.foes.length<BAL.maxFoes){const t=this.pickFoe(Math.min(b+.4,12));b-=FOES[t].c;this.spawn(t,s0+R()*4,u+(R()-.5)*4,{delay:.3+n*.1,raid:this.relay(k),nodig:1,dig:{k,s:s+(R()-.5)*4,u:u+(R()-.5)*4}});n++;}
    if(n)this.emit('flank',{k,s,u,n});
  }
  stepBurrow(e,dt){
    /* left alone it widens: more of them, and worse */
    e.age=(e.age||0)+dt;const st=Math.min(3,1+Math.floor(e.age/BAL.burrowGrow));if(st>e.lvl){e.lvl=st;e.maxhp*=1.35;e.hp=Math.min(e.maxhp,e.hp*1.35+e.maxhp*.15);this.emit('widen',{e});}
    e.sp-=dt;if(e.sp>0||this.foes.length>=BAL.maxFoes)return;e.sp=Math.max(3.6,7.5-.5*this.front);
    let b=(BAL.burrow[0]+BAL.burrow[1]*Math.min(BAL.deep,this.front))*(.8+.2*this.op.diff)*(.55+.45*e.lvl);while(b>.5){const k=this.pickFoe(Math.min(b+.4,6)),c=FOES[k].c;b-=c;if(FOES[k].dig&&b>0)continue;this.spawn(k,e.s+(R()-.5)*2,e.u+(R()-.5)*2,{raid:this.relay(e.sector),rise:0,nodig:1});}
    this.emit('spew',{e});
  }
  /* drones: untouchable, tied to their hangar */
  stepDrone(e,dt){
    const h=e.home;if(h.hp<=0||h.gone){e.hp=0;e.gone=1;return;}e.recoil=Math.max(0,e.recoil-dt*8);e.dmg=h.dmg;e.rate=h.rate*(h.online?1:.5)*(this.over_t>0?2:1);
    if((e.look=(e.look||0)-dt)<=0||!e.go||e.go.hp<=0){e.look=.5+R()*.3;let b=null,bs=1e9;for(const o of this.foes){if(o.hp<=0||o.delay>0)continue;const d=dist(h,o)-o.r;if(d>h.range)continue;const q=dist(e,o)+(o.cls==='burrow'?-3:o.struct?6:0)+R()*4;if(q<bs){bs=q;b=o;}}e.go=b;}
    const a=e.id*2.1+this.t*1.4,t=e.go,s=t?t.s-3.4*Math.cos(a*.5):h.s+Math.sin(a)*2.6,u=t?t.u+3*Math.sin(a*.7):h.u+Math.cos(a)*2.6,ds=s-e.s,du=u-e.u,L=Math.hypot(ds,du)||1,v=Math.min(L*3,11)*dt;
    e.s+=ds/L*v;e.u+=du/L*v;if(t){e.range=7;e.tgt=t;e.ret=1;this.fire(e,dt);}else if(L>.5)turn(e,Math.atan2(du,-ds),dt*6);
  }
  stepSectors(dt){
    let f=0;for(let k=1;k<this.n;k++){if(this.sectors[k].state==='held')f=k;else break;}
    this.front=f;this.peak=Math.max(this.peak,f);
    for(const sc of this.sectors){
      if(sc.state==='deploy'){sc.t-=dt;if(sc.t<=0){
        sc.state='held';sc.obj=this.struct(0,'relay','relay',sc.s,0,BAL.relayHp*(1+this.m.relayHp)*(1+.06*(this.m.hq-1)),{r:1.9,sector:sc.k,rise:0,armor:2});this.tstat(sc.obj);
        if(!sc.taken){sc.taken=1;this.bank.intel+=1;this.supply=Math.min(999,this.supply+40);
          this.surge(BAL.answer*(1+.55*sc.k)*(.8+.2*this.op.diff),Math.min(this.n,sc.k+1),'answer');this.waveT=Math.max(this.waveT,16);}
        this.emit('capture',{k:sc.k,s:sc.s});}}
      else if(sc.state==='ruin'){sc.t-=dt;if(sc.t<=0){sc.state='nest';sc.obj=this.struct(1,'nest','nest',sc.s,0,BAL.nestHp*.6*(.55+.45*this.op.diff),{r:2.3,sector:sc.k,rise:0});this.emit('regrow',{k:sc.k,s:sc.s});}}
    }
  }
  stepHaulers(dt){
    const m=this.m,ex=this.friends.filter(e=>e.cls==='extractor'&&this.linked(e.sector));
    for(const e of ex)e.store=Math.min(e.cap*(1+.25*e.sector)*(1+.4*(e.lvl-1)),e.store+(1+.5*(e.lvl-1))*BAL.extRate*(1+BAL.extOut*e.sector)*(1+m.yield)*dt);
    for(const h of this.haulers){
      if(!h.e){h.wait-=dt;if(h.wait<=0&&ex.length){
          const free=ex.filter(e=>!this.haulers.some(o=>o!==h&&o.to===e));const pool=free.length?free:ex;
          h.to=pool.reduce((a,b)=>b.store>a.store?b:a);
          h.e={id:ID++,side:0,cls:'hauler',kind:'hauler',s:3,u:2.4,hp:150*(1+.1*(m.hq-1)),r:.9,armor:1,speed:7*(1+m.haulSpeed),yaw:Math.PI,cargo:0,ore:null,hit:0,walk:0,recoil:0};
          h.e.maxhp=h.e.hp;this.friends.push(h.e);}
        continue;}
      const e=h.e;
      if(e.hp<=0){h.e=null;h.to=null;h.wait=9;continue;}
      if(!e.cargo){
        if(!h.to||h.to.hp<=0||!this.linked(h.to.sector)){h.to=null;e.cargo=.01;continue;}
        if(this.drive(e,h.to.s,h.to.u*.72,dt)){e.load=(e.load||0)+dt;if(e.load>.7){e.load=0;e.cargo=Math.max(.01,h.to.store);e.ore=h.to.kind;h.to.store=0;}}
      }else if(this.drive(e,3,-2.4,dt)){
        const c=e.cargo;if(c>1){this.supply=Math.min(999,this.supply+c*.9);if(e.ore==='flux')this.bank.flux+=c*.42;else this.bank.alloy+=c*.95;this.emit('cargo',{s:0,u:0,ore:e.ore,amt:Math.round(c)});}
        e.hp=0;e.gone=1;h.e=null;h.to=null;h.wait=1.2;
      }
    }
  }
  drive(e,s,u,dt){
    const ds=s-e.s,lane=Math.abs(ds)>5?(ds>0?2.7:-2.7):u,sp=e.speed*dt;
    if(Math.abs(ds)<.3&&Math.abs(u-e.u)<.4)return true;
    const ms=Math.sign(ds)*Math.min(Math.abs(ds),sp),mu=Math.sign(lane-e.u)*Math.min(Math.abs(lane-e.u),sp*.6);
    e.s+=ms;e.u+=mu;e.walk+=sp;if(Math.abs(ms)+Math.abs(mu)>1e-4)turn(e,Math.atan2(mu,-ms),dt*6);return false;
  }
  stepStruct(e,dt){
    e.hit=Math.max(0,e.hit-dt*5);e.recoil=Math.max(0,e.recoil-dt*7);if(e.rise!==undefined&&e.rise<1)e.rise=Math.min(1,e.rise+dt*1.6);
    const on=this.linked(e.sector);e.online=on;
    if(on&&e.hp<e.maxhp&&e.cls!=='core')e.hp=Math.min(e.maxhp,e.hp+e.maxhp*(.006+(e.regen||0))*dt);
    if(e.rallyT>0)e.rallyT-=dt;if(e.cls==='relay'){if(e.dmg&&e.rise>=1)this.fire(e,dt);return;}
    if(e.cls!=='tower'||e.rise<1)return;
    if(e.kind==='aegis'){
      e.cdT-=dt*(on||this.m.tether?1:.45);if(e.cdT>0)return;e.cdT=1;let n=0;
      for(const o of this.friends)if(o!==e&&o.hp<o.maxhp&&dist(e,o)<e.range){o.hp=Math.min(o.maxhp,o.hp+e.heal*(o.struct?1.6:1));n++;if(n<9)this.emit('heal',{a:e,b:o});}
      if(e.rally)for(const o of this.friends)if(o.cls==='tower'&&o!==e&&dist(e,o)<e.range){o.rallyT=1.5;o.rallyK=e.rally;}
      return;
    }
    if(e.drones){e.dr=(e.dr||[]).filter(d=>d.hp>0);if(e.dr.length<e.drones&&(e.dT=(e.dT||0)-dt)<=0){e.dT=1.4;const q={id:ID++,side:0,cls:'drone',kind:'drone',s:e.s,u:e.u,hp:1,maxhp:1,r:.5,fly:1,air:1,ground:1,fx:'tracer',armor:0,yaw:e.yaw,cdT:R(),ret:0,hit:0,recoil:0,walk:0,home:e,range:7,dmg:e.dmg,rate:e.rate};e.dr.push(q);this.friends.push(q);this.emit('launch',{e:q});}return;}
    this.fire(e,dt*(on||this.m.tether?1:.45)*(this.over_t>0?2:1)*(e.rallyT>0?1+e.rallyK:1));
  }
  /* aim, wait for the cooldown, shoot */
  fire(e,dt){
    if(e.side){e.hit=Math.max(0,e.hit-dt*5);e.recoil=Math.max(0,e.recoil-dt*4);if(e.rise!==undefined&&e.rise<1)e.rise=Math.min(1,e.rise+dt*.6);}
    if(!e.dmg)return false;
    e.cdT-=dt;e.ret-=dt;
    const T=e;
    if(e.ret<=0||!e.tgt||e.tgt.hp<=0||dist(e,e.tgt)>e.range+e.tgt.r+.5){e.ret=.25+R()*.15;e.tgt=this.find(e,e.range,T);}
    const t=e.tgt;if(!t)return false;
    if(!T.pulse)turn(e,Math.atan2(t.u-e.u,-(t.s-e.s)),dt*9);
    if(e.cdT<=0){e.cdT=1/e.rate;this.shoot(e,t,T);}
    return true;
  }
  chill(o,t,k){if(o.slowT>0&&o.slow>k)return;o.slowT=t;o.slow=k;}
  find(e,range,T){
    const list=e.side?this.friends:this.foes;let best=null,bs=1e9;
    for(const o of list){
      if(o.hp<=0||o.delay>0||o.cls==='drone')continue;if(o.fly&&!T.air)continue;
      const d=dist(e,o)-o.r;if(d>range||(T.min&&d<T.min))continue;
      let sc=d;
      if(!e.side){if(o.struct)sc+=7;}                       // clear the swarm before the walls
      else{if(o.cls==='core')sc+=2;if(o.taunt)sc-=o.taunt;if(e.kind==='wisp')sc-=o.cls==='hauler'?9:o.cls==='extractor'?5:0;}
      if(T.splash&&!e.side)sc-=R()*3;
      if(sc<bs){bs=sc;best=o;}
    }
    return best;
  }
  shoot(e,t,T){
    e.recoil=1;const fx=T.fx||e.fx;
    if(T.pulse){for(const o of this.foes)if(!o.struct&&!(o.delay>0)&&dist(e,o)<e.range+o.r){this.chill(o,1.6,e.slow);this.hurt(o,e.dmg,e);}this.emit('pulse',{e});return;}
    if(e.cone){const a=Math.atan2(t.u-e.u,-(t.s-e.s));for(const o of this.foes){if(o.hp<=0||o.delay>0||o.fly)continue;const d=dist(e,o);if(d>e.range+o.r)continue;let q=Math.atan2(o.u-e.u,-(o.s-e.s))-a;q=Math.abs(Math.atan2(Math.sin(q),Math.cos(q)));if(q<e.cone+o.r/Math.max(1,d)){this.hurt(o,e.dmg,e);if(o.hp>0){o.burnT=3;o.burn=Math.max(e.burn,o.burnT>0?o.burn||0:0);}}}this.emit('flame',{e,a});return;}
    if(e.salvo){const L=this.foes.filter(o=>o.hp>0&&!(o.delay>0)&&dist(e,o)-o.r<e.range).sort((a,b)=>dist(e,a)-dist(e,b)).slice(0,e.salvo*2);
      for(let i=0;i<e.salvo;i++){const o=L[i<L.length?i:R()*L.length|0]||t,d=dist(e,o);this.shots.push({fx:'missile',a:e,t:o,s0:e.s,u0:e.u,s1:o.s,u1:o.u,k:-i*.16,dur:Math.max(.45,d/19),dmg:e.dmg,splash:e.splash,side:0,h0:2.6,w:(i%2?1:-1)*(1.5+R()*2.5),up:2.5+R()*3});}this.emit('salvo',{e,n:e.salvo});return;}
    if(e.shells>1){for(let i=0;i<e.shells;i++){const s=t.s+(i?(R()-.5)*7:0),u=t.u+(i?(R()-.5)*7:0),d=Math.hypot(e.s-s,e.u-u);this.shots.push({fx:'shell',a:e,t,s0:e.s,u0:e.u,s1:s,u1:u,k:0,dur:Math.max(.05,d/17),dmg:e.dmg,splash:e.splash,side:0,h0:2.4});this.emit('shot',{e,t,fx:'shell',s,u});}return;}
    if(fx==='flak'){this.blast(0,t.s,t.u,e.splash,e.dmg);this.emit('flak',{e,t});return;}
    if(T.chain){
      const hit=[e];let cur=t,d=e.dmg;
      for(let i=0;i<T.chain&&cur;i++){hit.push(cur);if(e.stun&&!cur.struct&&!cur.boss)this.chill(cur,e.stun,.95);this.hurt(cur,d,e);d*=.87;let b=null,bd=5.5;for(const o of this.foes)if(o.hp>0&&!(o.delay>0)&&!hit.includes(o)){const q=dist(cur,o);if(q<bd){bd=q;b=o;}}cur=b;}
      this.emit('chain',{pts:hit.map(h=>({s:h.s,u:h.u,h:h===e?3.4:h.fly?3.4:.7}))});return;
    }
    if(T.pierce){
      const a0=Math.atan2(t.u-e.u,t.s-e.s);
      for(const da of e.beams>1?[-.2,0,.2]:[0]){const x=Math.cos(a0+da),y=Math.sin(a0+da);
        for(const o of this.foes){const a=(o.s-e.s)*x+(o.u-e.u)*y,b=Math.abs((o.s-e.s)*y-(o.u-e.u)*x);if(a>0&&a<e.range+2&&b<o.r+.6)this.hurt(o,e.dmg,e);}
        this.emit('lance',{e,s:e.s+x*(e.range+2),u:e.u+y*(e.range+2)});}
      return;
    }
    if(e.suicide){this.blast(1,e.s,e.u,e.splash,e.dmg);this.emit('boom',{s:e.s,u:e.u,r:e.splash,foe:1});e.hp=0;this.died(e);return;}
    if(fx==='bite'||fx==='slam'){this.hurt(t,e.dmg,e);this.emit(fx,{a:e,b:t});return;}
    const d=dist(e,t),v={tracer:70,rail:140,cannon:42,shell:17,acid:17}[fx]||30;
    this.shots.push({fx,a:e,t,s0:e.s,u0:e.u,s1:t.s,u1:t.u,k:0,dur:Math.max(.05,d/v),dmg:e.dmg,splash:e.splash||T.splash,side:e.side,h0:e.cls==='tower'?2.4:e.fly?3.6:e.kind==='herald'?4.5:e.kind==='spine'?3.6:1.1});
    this.emit('shot',{e,t,fx});
  }
  moveShots(dt){
    for(const p of this.shots){
      p.k+=dt/p.dur;if(p.t.hp>0&&p.fx!=='shell'){p.s1=p.t.s;p.u1=p.t.u;}
      if(p.k>=1){if(p.splash){this.blast(p.side,p.s1,p.u1,p.splash,p.dmg,p.a);this.emit('boom',{s:p.s1,u:p.u1,r:p.splash,foe:p.side});}
        else if(p.t.hp>0){this.hurt(p.t,p.dmg,p.a);this.emit('hit',{e:p.t,fx:p.fx});}}
    }
    this.shots=this.shots.filter(p=>p.k<1);
  }
  blast(side,s,u,r,dmg,a){for(const o of (side?this.friends:this.foes)){if(o.hp<=0||o.delay>0)continue;const d=Math.hypot(o.s-s,o.u-u)-o.r;if(d<r)this.hurt(o,dmg*(1-.5*Math.max(0,d)/r),a);}}
  hurt(o,d,a){
    if(o.hp<=0||this.over||o.delay>0||o.cls==='drone')return;if(o.struct&&o.side&&a)d*=1+(a.vs||0)+(a.cls==='troop'?this.m.tunnel:0);o.hp-=a&&a.ap?d:Math.max(d*.25,d-(o.armor||0));o.hit=1;o.guard=undefined;
    if(o.hp<=0)this.died(o);
  }
  died(o){
    this.emit('die',{e:o});
    if(o.side){this.kills++;
      if(o.cls==='foe')this.supply=Math.min(999,this.supply+Math.min(24,FOES[o.kind].c*.45));
      if(o.cls==='nest'){const sc=this.sectors[o.sector];sc.state='deploy';sc.t=BAL.deployT;sc.obj=null;this.bank.alloy+=14*o.sector;this.emit('beam',{s:sc.s,u:0,k:sc.k});}
      if(o.cls==='burrow'){this.supply=Math.min(999,this.supply+25);this.bank.alloy+=6;this.burrowT=Math.max(this.burrowT,9);this.emit('sealed',{s:o.s,u:o.u,k:o.sector});}
      if(o.cls==='hive'){this.bank.intel+=2;this.end(true);}
    }else{
      if(o.pad)o.pad.b=null;
      if(o.cls==='relay'){const sc=this.sectors[o.sector];sc.state='ruin';sc.t=BAL.ruinT;sc.obj=null;this.lost++;(this.lostAt||(this.lostAt=[])).push(this.front-sc.k);this.emit('severed',{k:sc.k,s:sc.s});}
      if(o.cls==='core')this.end(false);
    }
  }
  end(win,withdrew){
    if(this.over)return;const c=Math.max(0,this.core.hp/this.core.maxhp);
    this.over={win,withdrew,stars:win?1+(c>=.7?1:0)+(this.lost===0?1:0):0,bank:this.bank,reserves:this.reserves,kills:this.kills,time:this.t,peak:this.peak};
    this.emit('end',{win});
  }
  stepTroop(e,dt){
    e.hit=Math.max(0,e.hit-dt*5);e.recoil=Math.max(0,e.recoil-dt*8);
    const near=this.fire(e,dt);e.moving=false;
    // field repairs beside any live relay
    if(e.hp<e.maxhp){const rs=this.front*SEC;if(Math.abs(e.s-rs)<9||e.s<10)e.hp=Math.min(e.maxhp,e.hp+e.maxhp*.035*dt);}
    const w=e.way||(this.stance==='way'?this.way:null),g=w?w.s:this.goal(),adv=!w&&this.stance==='advance';
    if(near&&(adv||e.s<=g+4)){if(e.range<4||e.tgt.struct){const t=e.tgt,d=dist(e,t)-t.r;if(d>e.range*.85)this.walk(e,t.s,t.u,dt);}return;}
    if(!near&&adv||!near&&e.range<4){ // close with anything a little out of reach
      const t=this.find(e,e.range+(e.range<4?7:5),e);if(t&&(adv||t.s<g+6)){this.walk(e,t.s,t.u,dt);return;}
    }
    const tg=w?g-e.lag*.45+(e.range<4?2.5:0):adv?g:g-e.lag+(e.range<4?4:0),du=w?Math.max(-9,Math.min(9,w.u+e.slot*.42)):e.slot;
    if(Math.abs(tg-e.s)>1||Math.abs(du-e.u)>.8)this.walk(e,tg,du,dt);
  }
  stepFoe(e,dt){
    if(e.dig&&!(e.delay>.2)){ // tunnelling under the line: nothing can touch it until it surfaces
      const q=e.dig,ds=q.s-e.s,du=q.u-e.u,L=Math.hypot(ds,du);if(L<.6||!this.linked(q.k)){e.dig=null;e.delay=0;e.rise=0;this.emit('emerge',{e});}else{const v=Math.min(L,8.5*dt);e.s+=ds/L*v;e.u+=du/L*v;e.delay=.1;return;}}
    if(e.delay>0){e.delay-=dt;return;}
    if(e.burnT>0){e.burnT-=dt;e.hp-=e.burn*dt;if(e.hp<=0){this.died(e);return;}}
    if(e.rise<1)e.rise=Math.min(1,e.rise+dt*2.5);
    if(e.slowT>0)e.slowT-=dt;const k=e.slowT>0?1-e.slow:1;
    if(e.brood){e.broodT-=dt;if(e.broodT<=0&&this.foes.length<BAL.maxFoes&&e.guard===undefined){e.broodT=7;for(let i=0;i<e.brood;i++)this.spawn('skitter',e.s-1.5,e.u+(R()-.5)*3);this.emit('brood',{e});}}
    if(e.boss&&e.guard!==undefined&&(this.front>=this.n-1&&(this.bossT=(this.bossT||0)+dt)>18))e.guard=undefined;
    e.moving=false;
    if(this.fire(e,dt*k)){const t=e.tgt;if(dist(e,t)-t.r<e.range*.9)return;this.walk(e,t.s,t.u,dt*k);return;}
    if(e.guard!==undefined){
      const t=this.find(e,e.range+9,e);if(t){e.guard=undefined;}
      else{if(Math.abs(e.s-e.guard)>9||R()<.004)e.slot=(R()-.5)*10;const gs=e.guard-4+Math.sin(e.id)*5;if(Math.abs(gs-e.s)>1.5)this.walk(e,gs,e.slot,dt*.5);return;}
    }
    if((e.look=(e.look||0)-dt)<=0){e.look=.4+R()*.3;e.seek=this.find(e,e.range+(e.kind==='wisp'?14:6.5),e);}
    const t=e.seek;if(t&&t.hp>0)this.walk(e,t.s,t.u,dt*k);else if(e.raid&&e.raid.hp>0)this.walk(e,e.raid.s,e.raid.u+e.slot*.15,dt*k);else this.walk(e,-1,e.s>14?e.slot:e.slot*.4,dt*k);
  }
  walk(e,s,u,dt){
    const ds=s-e.s,du=u-e.u,L=Math.hypot(ds,du)||1,sp=Math.min(L,e.speed*dt);
    // steer sideways early, forward always
    let x=ds/L,y=du/L;if(Math.abs(ds)>4){y=Math.max(-.45,Math.min(.45,du*.22));x=Math.sign(ds)*Math.sqrt(1-y*y);}
    e.s+=x*sp;e.u+=y*sp;e.walk+=sp;e.moving=true;turn(e,Math.atan2(y,-x),dt*7);
  }
  separate(list,dt){
    const a=list,n=a.length;a.sort((p,q)=>p.s-q.s);
    for(let i=0;i<n;i++){const p=a[i];if(p.hp<=0)continue;
      for(let j=i+1;j<n&&a[j].s-p.s<4.5;j++){const q=a[j];
        if((p.struct&&q.struct)||!!p.fly!==!!q.fly||p.cls==='hauler'||q.cls==='hauler'||p.cls==='drone'||q.cls==='drone'||p.dig||q.dig)continue;
        const dx=q.s-p.s,dy=q.u-p.u,r=(p.r+q.r)*.92,d2=dx*dx+dy*dy;if(d2>=r*r)continue;
        const d=Math.sqrt(d2)||.01,push=Math.min(.5,(r-d)*dt*7),nx=dx/d,ny=dy/d||(R()-.5);
        const wp=p.struct?0:q.struct?1:q.r/(p.r+q.r),wq=q.struct?0:p.struct?1:p.r/(p.r+q.r);
        p.s-=nx*push*wp;p.u-=ny*push*wp;q.s+=nx*push*wq;q.u+=ny*push*wq;
        if(p.struct&&!q.struct)q.u+=(q.u>=p.u?1:-1)*push*.7;if(q.struct&&!p.struct)p.u+=(p.u>=q.u?1:-1)*push*.7;}
      if(!p.struct)p.u=Math.max(-9.5,Math.min(9.5,p.u));}
  }
}
export const dist=(a,b)=>Math.hypot(a.s-b.s,a.u-b.u);
/* yaw 0 faces the Core (+z); PI faces the hive */
function turn(e,a,k){let d=a-e.yaw;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;e.yaw+=d*Math.min(1,k);}
