/* Campaign state: what persists between operations. No DOM or graphics in here. */
import {TOWERS,TROOPS,TECH,UNLOCK,OPS,BUILDINGS} from '../data/data.js';
const KEY='salient-save-v1';
const fresh=()=>({v:1,alloy:180,flux:60,intel:2,cleared:{},tech:{},troops:{},towers:{},reserves:{},queue:[],
  bld:{hq:1,barracks:1,foundry:1,lab:1,refinery:1,starport:1},stamp:Date.now(),seen:{},opts:{sound:true,quality:'auto'}});
export let M=fresh();
export function load(){
  try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&d.v===1){const f=fresh();M={...f,...d,bld:{...f.bld,...d.bld},opts:{...f.opts,...d.opts}};}}catch(e){}
  return M;
}
export function save(){try{localStorage.setItem(KEY,JSON.stringify(M));}catch(e){}}
export function reset(){const o=M.opts;M=fresh();M.opts=o;save();}
export const adopt=s=>{M={...fresh(),...s};};
export const clearedCount=()=>Object.keys(M.cleared).length;
export const unlocked=(kind,id)=>clearedCount()>=UNLOCK[kind][id];
export const opOpen=id=>id===0||M.cleared[id-1]!==undefined;
export const nextOp=()=>{const o=OPS.find(o=>M.cleared[o.id]===undefined);return o?o.id:OPS.length-1;};
export const level=(kind,id)=>M[kind][id]||1;
export const MAXLV=10;
const can=c=>(M.alloy>=(c.alloy||0))&&(M.flux>=(c.flux||0))&&(M.intel>=(c.intel||0));
const pay=c=>{M.alloy-=c.alloy||0;M.flux-=c.flux||0;M.intel-=c.intel||0;};
export {can};
export const upCost=(kind,id)=>{
  const l=level(kind,id),base=(kind==='troops'?TROOPS:TOWERS)[id].cost,k=Math.pow(1.4,l-1);
  return {alloy:Math.round(base*1.1*k/5)*5,flux:Math.round(base*.38*k/5)*5};
};
export function upgrade(kind,id){const c=upCost(kind,id);if(level(kind,id)>=MAXLV||!can(c))return false;pay(c);M[kind][id]=level(kind,id)+1;save();return true;}
export const techCost=t=>({intel:t.i,flux:t.f});
export const techOpen=t=>!M.tech[t.id]&&(!t.req||M.tech[t.req]);
export function research(t){if(!techOpen(t)||!can(techCost(t)))return false;pay(techCost(t));M.tech[t.id]=1;save();return true;}
export const bldCost=id=>({alloy:Math.round(140*Math.pow(1.75,M.bld[id]-1)/10)*10,flux:Math.round(35*Math.pow(1.75,M.bld[id]-1)/5)*5});
export function buildUp(id){const c=bldCost(id);if(M.bld[id]>=BUILDINGS[id].max||!can(c))return false;pay(c);M.bld[id]++;save();return true;}
/* training: squads take real seconds; the queue keeps running while the app is closed */
export const reserveCap=()=>4+M.bld.barracks*2;
export const reserveCount=()=>Object.values(M.reserves).reduce((a,b)=>a+b,0)+M.queue.length;
export const trainCost=id=>({alloy:Math.round(TROOPS[id].cost*.7)});
export const trainTime=id=>Math.round(TROOPS[id].cost*.28*Math.pow(.9,M.bld.barracks-1)*1000);
export function train(id){
  if(reserveCount()>=reserveCap()||!can(trainCost(id)))return false;
  pay(trainCost(id));
  const last=M.queue.length?M.queue[M.queue.length-1].end:Date.now();
  M.queue.push({id,start:Math.max(last,Date.now()),end:Math.max(last,Date.now())+trainTime(id)});save();return true;
}
export const refineryRate=()=>({alloy:18*Math.pow(1.45,M.bld.refinery-1),flux:6*Math.pow(1.45,M.bld.refinery-1)}); // per hour ×10 below
/* settle anything that finished; returns true when something visible changed */
export function tick(now=Date.now()){
  let ch=false;
  while(M.queue.length&&M.queue[0].end<=now){const q=M.queue.shift();M.reserves[q.id]=(M.reserves[q.id]||0)+1;ch=true;}
  const dt=Math.min(8*3600e3,Math.max(0,now-M.stamp));
  if(dt>5000){const r=refineryRate(),h=dt/3600e3*10;M.alloy+=r.alloy*h;M.flux+=r.flux*h;M.stamp=now;ch=true;}
  if(ch)save();
  return ch;
}
/* flatten research + levels + buildings into the numbers one operation needs */
export function mods(){
  const m={haulSpeed:0,yield:0,haulers:0,relayHp:0,tether:0,troopHp:0,troopDmg:0,troopSpeed:0,cd:0,towerCost:0,towerRange:0,overcharge:0,orbital:0,towerDmg:0,relayGun:0,tunnel:0,seismic:0};
  for(const t of TECH)if(M.tech[t.id])for(const k in t.fx)m[k]+=t.fx[k];
  m.lv={};for(const k in TROOPS)m.lv[k]=level('troops',k);for(const k in TOWERS)m.lv[k]=level('towers',k);
  m.hq=M.bld.hq;
  m.troops=Object.keys(TROOPS).filter(k=>unlocked('troops',k));
  m.towers=Object.keys(TOWERS).filter(k=>unlocked('towers',k));
  m.reserves={...M.reserves};
  return m;
}
/* bank an operation's result */
export function settle(op,res){
  const keep=res.win?1:res.withdrew?1:.6,first=res.win&&M.cleared[op.id]===undefined;
  const g={alloy:Math.round(res.bank.alloy*keep),flux:Math.round(res.bank.flux*keep),intel:Math.floor(res.bank.intel*keep)};
  if(res.win){const k=first?1:.35;g.alloy+=Math.round(op.reward.alloy*k);g.flux+=Math.round(op.reward.flux*k);if(first)g.intel+=op.reward.intel;
    M.cleared[op.id]=Math.max(M.cleared[op.id]||0,res.stars);}
  M.alloy+=g.alloy;M.flux+=g.flux;M.intel+=g.intel;M.reserves={...res.reserves};save();
  return {...g,first};
}
