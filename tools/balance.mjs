/* Headless war: a simple bot plays each operation so tuning is measured, not guessed.
   node tools/balance.mjs [runs] [maxOp] [seconds]
   OP=5 LV=2 node tools/balance.mjs 6    one mission, everything at that level; NOREAR=1 ignores the rear,
   NOJOB=1 leaves supply landers idle, ONLY=sentinel,bastion limits the turrets it may build */
import {OPS,PLANETS,TROOPS,TOWERS,TECH} from '../js/data/data.js';
import * as Meta from '../js/core/meta.js';
import {Battle,BAL} from '../js/sim/battle.js';
const RUNS=+process.argv[2]||1,TO=+process.argv[3]||14,DT=1/15,T0=Date.now(),LIMIT=(+process.argv[4]||50)*1000;

if(process.env.BAL)Object.assign(BAL,JSON.parse(process.env.BAL)); // try other tuning without editing the game
function play(op,skill=1){
  const b=new Battle(op,PLANETS[op.planet],Meta.mods());let think=0;if(process.env.ONLY)b.m.towers=process.env.ONLY.split(',');
  while(!b.over&&b.t<900){
    b.step(DT);b.ev.length=0;think-=DT;if(think>0)continue;think=1/skill;
    const f=b.front,near=b.foes.filter(e=>!e.struct&&e.s<f*26+16).length;
    if(!process.env.NOJOB)for(const q of b.held())if(!q.obj.job){const has=new Set(b.held().map(x=>x.obj.job)),free=['battery','depot','muster','repair'].filter(j=>!has.has(j)),L=free.length?free:['depot','repair','battery'];b.setJob(q.obj,L[Math.random()*L.length|0]);}
    const big=b.ark||b.strand;if(big&&big.hp<big.maxhp*.55&&b.supply>90)b.aid();
    const ruin=b.sectors.findIndex(s=>s.state==='ruin');if(ruin>0&&near<4)b.rebuild(ruin);
    const ore=b.pads.find(p=>p.ore&&b.canPad(p));if(ore&&b.t>(b.mode==='siege'?4:12))b.mine(ore);
    const nT=k=>b.friends.filter(e=>e.cls==='tower'&&e.sector===k).length;
    const pads=b.pads.filter(p=>!p.ore&&b.canPad(p)&&(p.sector>=f-1));
    /* keep every sector behind the front able to look after itself */
    const rear=[];for(let k=0;k<f;k++)rear.push([b.strength(k),k]);rear.sort((x,y)=>x[0]-y[0]);const weak=!process.env.NOREAR&&rear.length&&rear[0][0]<b.need()?rear[0][1]:-1;
    const good=['pyre','bastion','sentinel','arc','warden','salvo'].filter(k=>b.m.towers.includes(k)&&(!b.adapt||TOWERS[k].wk!==b.adapt)),spec=u=>b.mark(u,u.lvl===2?1+(Math.random()*2|0):0);
    if(weak>=0&&nT(f)>=2&&b.supply>90){const n=nT(weak),u=b.friends.filter(e=>e.cls==='tower'&&e.sector===weak&&e.lvl<4).sort((a,c)=>a.lvl-c.lvl)[0],p=b.pads.find(p=>!p.ore&&p.sector===weak&&b.canPad(p));if(p&&n<3&&good.length)b.build(p,good[Math.random()*good.length|0]);else if(u)spec(u);}
    const want=nT(f)<3;
    if(want&&pads.length){const p=pads[pads.length-1-Math.floor(Math.random()*Math.min(3,pads.length))];let ks=b.m.towers.filter(k=>!b.adapt||TOWERS[k].wk!==b.adapt);if(!ks.length)ks=b.m.towers;const k=ks[Math.floor(Math.random()*ks.length)];b.build(p,k);}
    else{const up=b.friends.find(e=>e.cls==='tower'&&e.sector===f&&e.lvl<4);if(up&&b.supply>170)b.mark(up,up.lvl===2?1+(Math.random()*2|0):0);}
    if(!want||b.supply>140){for(const k of [...b.m.troops].reverse())if(b.supply>TROOPS[k].cost+20&&Math.random()<.5){b.deploy(k);break;}}
    const tr=b.friends.filter(e=>e.cls==='troop'),pw=tr.reduce((a,e)=>a+e.hp*e.dmg*e.rate,0);
    const g=b.pushAt(),sit=b.mode==='siege'&&!process.env.PUSH&&f>1;
    if(g&&!sit&&b.stance==='hold'&&tr.filter(e=>e.s>f*26-4).length>=7+f*2&&near<4){b.stance='advance';for(const k in b.reserves)if(b.reserves[k]&&f>1)b.drop(k);}
    if(b.stance==='advance'&&(!g||tr.length<4+f))b.stance='hold';
    if(b.abil.orbital<=0){const t=b.stance==='advance'&&g?.obj&&tr.some(e=>e.s>g.s-12)?g.obj:null;const hole=!process.env.NOREAR&&b.burrows.find(e=>e.lvl>1);const c=t||hole||(near>10?b.foes.find(e=>!e.struct&&e.s<f*26+16):null);if(c)b.orbital(c.s,c.u);}
  }
  if(!b.over)b.end(false,true);
  return b;
}
function shop(){ // spend like a sensible player: balanced upgrades, research when affordable
  for(let i=0;i<60;i++){
    const t=TECH.filter(t=>Meta.techOpen(t)&&Meta.can(Meta.techCost(t))).sort((a,b)=>a.i-b.i)[0];if(t){Meta.research(t);continue;}
    const c=[];for(const k in TROOPS)if(Meta.unlocked('troops',k))c.push(['troops',k]);for(const k in TOWERS)if(Meta.unlocked('towers',k))c.push(['towers',k]);
    c.sort((a,b)=>Meta.level(...a)-Meta.level(...b)||Math.random()-.5);
    if(Meta.M.bld.hq<Math.min(8,1+Meta.clearedCount()/2)&&Meta.buildUp('hq'))continue;
    if(!c.some(x=>Meta.upgrade(...x)))break;
  }
}
if(process.env.OP){
  const op={...OPS[+process.env.OP]};op.diff*=+process.env.DIFF||1;const L=+process.env.LV||1,r=[];for(let i=0;i<RUNS&&Date.now()-T0<LIMIT;i++){
    Meta.adopt({cleared:Object.fromEntries(OPS.slice(0,op.id).map(o=>[o.id,2])),troops:Object.fromEntries(Object.keys(TROOPS).map(k=>[k,L])),towers:Object.fromEntries(Object.keys(TOWERS).map(k=>[k,L])),tech:Object.fromEntries(TECH.filter(t=>t.r<L).map(t=>[t.id,1]))});Meta.M.bld={...Meta.M.bld,hq:Math.min(8,1+op.id/2|0)};
    const b=play(op);r.push(b);}
  const m=f=>(r.reduce((a,b)=>a+f(b),0)/r.length).toFixed(1);
  console.log(op.n.padEnd(14),op.mode.padEnd(6),process.env.NOREAR?'rear ignored':'rear held   ','runs',r.length,'win',m(b=>+!!b.over.win*100)+'%','time',m(b=>b.t)+'s','relays lost',m(b=>b.lost),'stars',m(b=>b.over.stars),'peak',m(b=>b.over.peak),'losses',JSON.stringify(r.filter(b=>!b.over.win).reduce((a,b)=>{const k=(b.over.why||(b.over.withdrew?'timeout':'lander'))+'@'+b.front+(b.hold>0?'+hold':'');a[k]=(a[k]||0)+1;return a;},{})),'relays lost behind the front',m(b=>(b.lostAt||[]).filter(x=>x>0).length),'lander',m(b=>b.core.hp/b.core.maxhp*100)+'%');process.exit(0);
}
const agg=OPS.map(()=>({tries:0,time:0,win:0,stars:0,foes:0,lv:0,n:0}));
for(let r=0;r<RUNS;r++){
  Meta.adopt({});
  for(const op of OPS){let won=false;if(op.id>TO||Date.now()-T0>LIMIT)break;
    for(let a=0;a<6&&!won&&Date.now()-T0<LIMIT;a++){shop();const b=play(op);const g=agg[op.id];g.tries++;g.time+=b.over.time;Meta.settle(op,b.over);won=b.over.win;if(won){g.win++;g.stars+=b.over.stars;}}
    const g=agg[op.id];g.n++;g.lv+=Object.keys(Meta.mods().lv).reduce((a,k)=>a+Meta.mods().lv[k],0)/Object.keys(Meta.mods().lv).length;
    if(!won)break;}
}
for(const op of OPS){const g=agg[op.id];if(g.n)console.log(op.n.padEnd(14),op.mode.padEnd(6),'sectors',op.sectors,'diff',op.diff.toFixed(1),'| win',g.win+'/'+g.n,'tries',(g.tries/g.n).toFixed(1),'avg',Math.round(g.time/g.tries)+'s','stars',(g.stars/Math.max(1,g.win)).toFixed(1),'avgLv',(g.lv/g.n).toFixed(1));}
