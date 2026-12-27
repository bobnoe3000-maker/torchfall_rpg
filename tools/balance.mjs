/* Headless war: a simple bot plays each operation so tuning is measured, not guessed.
   node tools/balance.mjs [runs] */
import {OPS,PLANETS,TROOPS,TOWERS,TECH} from '../js/data/data.js';
import * as Meta from '../js/core/meta.js';
import {Battle} from '../js/sim/battle.js';
const RUNS=+process.argv[2]||1,TO=+process.argv[3]||14,DT=1/15,T0=Date.now(),LIMIT=(+process.argv[4]||50)*1000;
function play(op,skill=1){
  const b=new Battle(op,PLANETS[op.planet],Meta.mods());let think=0;
  while(!b.over&&b.t<900){
    b.step(DT);b.ev.length=0;think-=DT;if(think>0)continue;think=1/skill;
    const f=b.front,near=b.foes.filter(e=>!e.struct&&e.s<f*26+16).length;
    const ruin=b.sectors.findIndex(s=>s.state==='ruin');if(ruin>0&&near<4)b.rebuild(ruin);
    const ore=b.pads.find(p=>p.ore&&b.canPad(p));if(ore&&b.t>12)b.mine(ore);
    const nT=k=>b.friends.filter(e=>e.cls==='tower'&&e.sector===k).length;
    const pads=b.pads.filter(p=>!p.ore&&b.canPad(p)&&(p.sector>=f-1));
    const want=nT(f)<3;
    if(want&&pads.length){const p=pads[pads.length-1-Math.floor(Math.random()*Math.min(3,pads.length))];const ks=b.m.towers;const k=ks[Math.floor(Math.random()*ks.length)];b.build(p,k);}
    else{const up=b.friends.find(e=>e.cls==='tower'&&e.sector===f&&e.lvl<3);if(up&&b.supply>170)b.mark(up);}
    if(!want||b.supply>140){for(const k of [...b.m.troops].reverse())if(b.supply>TROOPS[k].cost+20&&Math.random()<.5){b.deploy(k);break;}}
    const tr=b.friends.filter(e=>e.cls==='troop'),pw=tr.reduce((a,e)=>a+e.hp*e.dmg*e.rate,0);
    const g=b.sectors[Math.min(b.n,f+1)];
    if(b.stance==='hold'&&tr.filter(e=>e.s>f*26-4).length>=7+f*2&&near<4){b.stance='advance';for(const k in b.reserves)if(b.reserves[k]&&f>1)b.drop(k);}
    if(b.stance==='advance'&&tr.length<4+f)b.stance='hold';
    if(b.abil.orbital<=0){const t=b.stance==='advance'&&g.obj&&tr.some(e=>e.s>g.s-12)?g.obj:null;const c=t||(near>10?b.foes.find(e=>!e.struct&&e.s<f*26+16):null);if(c)b.orbital(c.s,c.u);}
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
const agg=OPS.map(()=>({tries:0,time:0,win:0,stars:0,foes:0,lv:0,n:0}));
for(let r=0;r<RUNS;r++){
  Meta.adopt({});
  for(const op of OPS){let won=false;if(op.id>TO||Date.now()-T0>LIMIT)break;
    for(let a=0;a<6&&!won&&Date.now()-T0<LIMIT;a++){shop();const b=play(op);const g=agg[op.id];g.tries++;g.time+=b.over.time;Meta.settle(op,b.over);won=b.over.win;if(won){g.win++;g.stars+=b.over.stars;}}
    const g=agg[op.id];g.n++;g.lv+=Object.keys(Meta.mods().lv).reduce((a,k)=>a+Meta.mods().lv[k],0)/12;
    if(!won)break;}
}
for(const op of OPS){const g=agg[op.id];if(g.n)console.log(op.n.padEnd(14),'sectors',op.sectors,'diff',op.diff.toFixed(1),'| win',g.win+'/'+g.n,'tries',(g.tries/g.n).toFixed(1),'avg',Math.round(g.time/g.tries)+'s','stars',(g.stars/Math.max(1,g.win)).toFixed(1),'avgLv',(g.lv/g.n).toFixed(1));}
