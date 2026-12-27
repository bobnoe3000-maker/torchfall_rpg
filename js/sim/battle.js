/* The war itself. Works in lane space: s = distance out from the Core, u = sideways.
   Knows nothing about rendering — it only pushes events for the view and audio to read. */
import {TOWERS,TROOPS,FOES} from '../data/data.js';
export const SEC=26;                       // length of one sector
const R=Math.random;
export const BAL={
  supply0:150,regen:2.6,relayHp:900,coreHp:2400,nestHp:850,spineHp:340,hiveHp:3400,
  waveEvery:24,wave0:5,waveFront:4.6,waveTime:.010,answer:9,deployT:2.6,ruinT:32,rebuild:60,
  extCost:45,extRate:.8,extOut:.4,lv:.16,mk:[1,1.65,2.6],mkCost:[0,.8,1.4],maxFoes:230,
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
  get threat(){return 1+this.front*.9+this.t/200;}
  relay(k){const sc=this.sectors[k];return k===0?this.core:sc.obj;}
  linked(k){return k<=this.front;}
  goal(){ // where troops are ordered to be
    const f=this.front;if(this.stance==='way'&&this.way)return this.way.s;
    if(this.stance==='advance'&&f<this.n)return (f+1)*SEC;
    return f*SEC+(f===0?11:7);
  }
  towerCost(k){return Math.round(TOWERS[k].cost*(1-this.m.towerCost)*(1+.06*Math.max(0,this.friends.filter(e=>e.cls==='tower').length-6))/5)*5;}
  mkCost(e){ // price of the next field upgrade, for anything you own
    if(e.lvl>=3)return 0;if(e.cls==='core')return [0,120,220][e.lvl];if(e.cls==='relay')return [0,70,130][e.lvl];if(e.cls==='extractor')return [0,50,95][e.lvl];
    if(e.cls==='troop')return Math.round(TROOPS[e.kind].cost*[0,.6,1][e.lvl]/5)*5;
    return Math.round(TOWERS[e.kind].cost*(1-this.m.towerCost)*BAL.mkCost[e.lvl]/5)*5;
  }
  tstat(e){ // resolve a turret's live numbers
    if(e.cls==='extractor'){const f=e.hp/e.maxhp;e.maxhp=320*(1+.4*(e.lvl-1));e.hp=e.maxhp*f;return;}
    const T=TOWERS[e.kind],l=this.m.lv[e.kind]||1,g=(1+BAL.lv*(l-1))*BAL.mk[e.lvl-1];
    e.dmg=T.dmg*g*(1+this.m.towerDmg);e.heal=T.heal?T.heal*g:0;e.rate=T.rate;e.range=T.range*(1+this.m.towerRange)*(1+.05*(e.lvl-1));
    const mh=T.hp*(1+BAL.lv*(l-1))*(1+.4*(e.lvl-1)),f=e.maxhp?e.hp/e.maxhp:1;e.maxhp=mh;e.hp=mh*f;
  }
  /* ── player orders ── */
  canPad(p){return p.b===null&&this.linked(p.sector)&&!this.over;}
  build(p,k){
    const c=this.towerCost(k);if(!this.canPad(p)||p.ore||this.supply<c)return false;
    this.supply-=c;const e=this.struct(0,'tower',k,p.s,p.u,1,{r:1.3,sector:p.sector,pad:p,rise:0,armor:1});
    this.tstat(e);p.b=e;e.spent=c;this.emit('build',{e});return e;
  }
  mine(p){
    if(!p.ore||!this.canPad(p)||this.supply<BAL.extCost)return false;
    this.supply-=BAL.extCost;const e=this.struct(0,'extractor',p.ore,p.s,p.u,320,{r:1.4,sector:p.sector,pad:p,rise:0,store:0,cap:40});
    p.b=e;e.spent=BAL.extCost;this.emit('build',{e});return e;
  }
  mark(e){const c=this.mkCost(e);if(!c||this.supply<c||!this.linked(e.sector))return false;this.supply-=c;e.lvl++;
    if(e.cls==='core'||e.cls==='relay'){const g=e.cls==='core'?1.3:1.5;e.maxhp*=g;e.hp=Math.min(e.maxhp,e.hp*g+e.maxhp*.35);this.emit('build',{e,up:1});return true;}
    e.spent+=c;this.tstat(e);e.rise=.4;this.emit('build',{e,up:1});return true;}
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
  waveSize(){return (BAL.wave0+BAL.waveFront*this.front)*(1+BAL.waveTime*this.t/10)*(.8+.2*this.op.diff);}
  /* ── the tick ── */
  step(dt){
    if(this.over){this.t+=dt;this.moveShots(dt);this.friends=this.friends.filter(e=>e.hp>0);this.foes=this.foes.filter(e=>e.hp>0);return;}
    this.t+=dt;const m=this.m;
    this.supply=Math.min(999,this.supply+(BAL.regen+.12*(m.hq-1)+.9*(this.core.lvl-1))*dt);
    for(const k in this.cds)if(this.cds[k]>0)this.cds[k]-=dt;
    for(const k in this.abil)if(this.abil[k]>0)this.abil[k]-=dt;
    if(this.over_t>0)this.over_t-=dt;
    this.waveT-=dt;
    if(this.waveT<=0){this.waveT=BAL.waveEvery;this.surge(this.waveSize(),Math.min(this.n,this.front+2),'wave');}
    this.pods=this.pods.filter(p=>{p.t-=dt;if(p.t>0)return true;this.squad(p.k,p.s,p.u*.8,p.way);this.blast(0,p.s,p.u,3.4,70*(1+BAL.lv*((m.lv[p.k]||1)-1)));this.emit('land',{s:p.s,u:p.u});return false;});
    this.pending=this.pending.filter(p=>{p.t-=dt;if(p.t>0)return true;this.blast(0,p.s,p.u,5.6,340*(1+.12*(m.hq-1)));this.emit('strike',{s:p.s,u:p.u});return false;});
    this.stepSectors(dt);this.stepHaulers(dt);
    for(const e of this.friends)if(e.struct)this.stepStruct(e,dt);else if(e.cls==='troop')this.stepTroop(e,dt);
    for(const e of this.foes)if(e.struct)this.fire(e,dt);else this.stepFoe(e,dt);
    this.separate(this.foes,dt);this.separate(this.friends,dt);
    this.moveShots(dt);
    this.friends=this.friends.filter(e=>e.hp>0);this.foes=this.foes.filter(e=>e.hp>0);
  }
  stepSectors(dt){
    let f=0;for(let k=1;k<this.n;k++){if(this.sectors[k].state==='held')f=k;else break;}
    this.front=f;this.peak=Math.max(this.peak,f);
    for(const sc of this.sectors){
      if(sc.state==='deploy'){sc.t-=dt;if(sc.t<=0){
        sc.state='held';sc.obj=this.struct(0,'relay','relay',sc.s,0,BAL.relayHp*(1+this.m.relayHp)*(1+.06*(this.m.hq-1)),{r:1.9,sector:sc.k,rise:0,armor:2});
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
    if(on&&e.hp<e.maxhp&&e.cls!=='core')e.hp=Math.min(e.maxhp,e.hp+e.maxhp*.006*dt);
    if(e.cls!=='tower'||e.rise<1)return;
    if(e.kind==='aegis'){
      e.cdT-=dt*(on||this.m.tether?1:.45);if(e.cdT>0)return;e.cdT=1;let n=0;
      for(const o of this.friends)if(o!==e&&o.hp<o.maxhp&&dist(e,o)<e.range){o.hp=Math.min(o.maxhp,o.hp+e.heal*(o.struct?1.6:1));n++;if(n<9)this.emit('heal',{a:e,b:o});}
      return;
    }
    this.fire(e,dt*(on||this.m.tether?1:.45)*(this.over_t>0?2:1));
  }
  /* aim, wait for the cooldown, shoot */
  fire(e,dt){
    if(e.side){e.hit=Math.max(0,e.hit-dt*5);e.recoil=Math.max(0,e.recoil-dt*4);if(e.rise!==undefined&&e.rise<1)e.rise=Math.min(1,e.rise+dt*.6);}
    if(!e.dmg)return false;
    e.cdT-=dt;e.ret-=dt;
    const T=e.cls==='tower'?TOWERS[e.kind]:e;
    if(e.ret<=0||!e.tgt||e.tgt.hp<=0||dist(e,e.tgt)>e.range+e.tgt.r+.5){e.ret=.25+R()*.15;e.tgt=this.find(e,e.range,T);}
    const t=e.tgt;if(!t)return false;
    if(!T.pulse)turn(e,Math.atan2(t.u-e.u,-(t.s-e.s)),dt*9);
    if(e.cdT<=0){e.cdT=1/e.rate;this.shoot(e,t,T);}
    return true;
  }
  find(e,range,T){
    const list=e.side?this.friends:this.foes;let best=null,bs=1e9;
    for(const o of list){
      if(o.hp<=0||o.delay>0)continue;if(o.fly&&!T.air)continue;
      const d=dist(e,o)-o.r;if(d>range||(T.min&&d<T.min))continue;
      let sc=d;
      if(!e.side){if(o.struct)sc+=7;}                       // clear the swarm before the walls
      else{if(o.cls==='core')sc+=2;if(e.kind==='wisp')sc-=o.cls==='hauler'?9:o.cls==='extractor'?5:0;}
      if(T.splash&&!e.side)sc-=R()*3;
      if(sc<bs){bs=sc;best=o;}
    }
    return best;
  }
  shoot(e,t,T){
    e.recoil=1;const fx=T.fx||e.fx;
    if(T.pulse){for(const o of this.foes)if(!o.struct&&dist(e,o)<e.range+o.r){o.slowT=1.6;o.slow=T.slow;this.hurt(o,e.dmg,e);}this.emit('pulse',{e});return;}
    if(T.chain){
      const hit=[e];let cur=t,d=e.dmg;
      for(let i=0;i<T.chain&&cur;i++){hit.push(cur);this.hurt(cur,d,e);d*=.85;let b=null,bd=5.5;for(const o of this.foes)if(o.hp>0&&!hit.includes(o)){const q=dist(cur,o);if(q<bd){bd=q;b=o;}}cur=b;}
      this.emit('chain',{pts:hit.map(h=>({s:h.s,u:h.u,h:h===e?3.4:h.fly?3.4:.7}))});return;
    }
    if(T.pierce){
      const ds=t.s-e.s,du=t.u-e.u,L=Math.hypot(ds,du)||1,x=ds/L,y=du/L;
      for(const o of this.foes){const a=(o.s-e.s)*x+(o.u-e.u)*y,b=Math.abs((o.s-e.s)*y-(o.u-e.u)*x);if(a>0&&a<e.range+2&&b<o.r+.6)this.hurt(o,e.dmg,e);}
      this.emit('lance',{e,s:e.s+x*(e.range+2),u:e.u+y*(e.range+2)});return;
    }
    if(e.suicide){this.blast(1,e.s,e.u,e.splash,e.dmg);this.emit('boom',{s:e.s,u:e.u,r:e.splash,foe:1});e.hp=0;this.died(e);return;}
    if(fx==='bite'||fx==='slam'){this.hurt(t,e.dmg,e);this.emit(fx,{a:e,b:t});return;}
    const d=dist(e,t),v={tracer:70,cannon:42,shell:17,acid:17}[fx]||30;
    this.shots.push({fx,a:e,t,s0:e.s,u0:e.u,s1:t.s,u1:t.u,k:0,dur:Math.max(.05,d/v),dmg:e.dmg,splash:e.splash||T.splash,side:e.side,h0:e.cls==='tower'?2.4:e.fly?3.6:e.kind==='herald'?4.5:e.kind==='spine'?3.6:1.1});
    this.emit('shot',{e,t,fx});
  }
  moveShots(dt){
    for(const p of this.shots){
      p.k+=dt/p.dur;if(p.t.hp>0&&p.fx!=='shell'){p.s1=p.t.s;p.u1=p.t.u;}
      if(p.k>=1){if(p.splash){this.blast(p.side,p.s1,p.u1,p.splash,p.dmg);this.emit('boom',{s:p.s1,u:p.u1,r:p.splash,foe:p.side});}
        else if(p.t.hp>0){this.hurt(p.t,p.dmg,p.a);this.emit('hit',{e:p.t,fx:p.fx});}}
    }
    this.shots=this.shots.filter(p=>p.k<1);
  }
  blast(side,s,u,r,dmg){for(const o of (side?this.friends:this.foes)){if(o.hp<=0||o.delay>0)continue;const d=Math.hypot(o.s-s,o.u-u)-o.r;if(d<r)this.hurt(o,dmg*(1-.5*Math.max(0,d)/r));}}
  hurt(o,d){
    if(o.hp<=0||this.over)return;o.hp-=Math.max(d*.25,d-(o.armor||0));o.hit=1;o.guard=undefined;
    if(o.hp<=0)this.died(o);
  }
  died(o){
    this.emit('die',{e:o});
    if(o.side){this.kills++;
      if(o.cls==='foe')this.supply=Math.min(999,this.supply+Math.min(24,FOES[o.kind].c*.45));
      if(o.cls==='nest'){const sc=this.sectors[o.sector];sc.state='deploy';sc.t=BAL.deployT;sc.obj=null;this.bank.alloy+=14*o.sector;this.emit('beam',{s:sc.s,u:0,k:sc.k});}
      if(o.cls==='hive'){this.bank.intel+=2;this.end(true);}
    }else{
      if(o.pad)o.pad.b=null;
      if(o.cls==='relay'){const sc=this.sectors[o.sector];sc.state='ruin';sc.t=BAL.ruinT;sc.obj=null;this.lost++;this.emit('severed',{k:sc.k,s:sc.s});}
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
      const t=this.find(e,e.range+(e.range<4?7:5),TROOPS[e.kind]);if(t&&(adv||t.s<g+6)){this.walk(e,t.s,t.u,dt);return;}
    }
    const tg=w?g-e.lag*.45+(e.range<4?2.5:0):adv?g:g-e.lag+(e.range<4?4:0),du=w?Math.max(-9,Math.min(9,w.u+e.slot*.42)):e.slot;
    if(Math.abs(tg-e.s)>1||Math.abs(du-e.u)>.8)this.walk(e,tg,du,dt);
  }
  stepFoe(e,dt){
    if(e.delay>0){e.delay-=dt;return;}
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
    const t=e.seek;if(t&&t.hp>0)this.walk(e,t.s,t.u,dt*k);else this.walk(e,-1,e.s>14?e.slot:e.slot*.4,dt*k);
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
        if((p.struct&&q.struct)||!!p.fly!==!!q.fly||p.cls==='hauler'||q.cls==='hauler')continue;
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
