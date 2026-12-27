/* Boot, screen router, input, frame loop. */
import {Engine,clock} from './gfx/engine.js';
import {BattleView} from './gfx/battleview.js';
import {BaseView,GalaxyView} from './gfx/metaview.js';
import {Battle,SEC} from './sim/battle.js';
import {OPS,PLANETS,MODES} from './data/data.js';
import * as Meta from './core/meta.js';
import {unlock,sfx,mood} from './core/audio.js';
import {thumbs} from './ui/thumbs.js';
import {Hud} from './ui/hud.js';
import * as Scr from './ui/screens.js';
import {el,ui,$} from './ui/dom.js';
const canvas=document.getElementById('gl');
const G=window.__salient={mode:null,b:null,view:null,scr:null,hud:null,paused:false,Meta};
let eng,gal;
const host={
  get eng(){return eng;},quality(q){eng.auto=q==='auto';eng.setQuality(q);G.view?.resize();},
  go(mode,arg){ // fade, swap, fade back
    if(G.sw)return;G.sw=1;const swap=()=>{leave();enter(mode,arg);G.sw=0;G.fadeTo=1;};
    if(!G.mode){swap();return;}
    if((G.mode==='title'&&mode==='galaxy')||(G.mode==='galaxy'&&mode==='title')){swap();return;}
    G.fadeTo=0;setTimeout(swap,260);
  },
};
function leave(){
  G.scr?.destroy();G.hud?.destroy();G.scr=G.hud=null;ui().innerHTML='';if(G.view&&G.view!==gal)G.view.dispose();G.view=null;G.b=null;G.paused=false;G.done=0;G.fin=0;
}
function enter(mode,arg){
  G.mode=mode;Meta.tick();const pl=PLANETS[OPS[Meta.nextOp()].planet];
  if(mode==='title'||mode==='galaxy'){gal??=new GalaxyView(eng);gal.resize();gal.mode=mode;G.view=gal;if(mode==='title'){gal.sel=OPS[Meta.nextOp()].planet;gal.f=gal.sel;gal.tk=1;}else gal.tk=Math.min(gal.tk,.6);G.scr=mode==='title'?Scr.title(host):Scr.galaxy(host,gal);mood(.2);}
  if(mode==='base'){G.view=new BaseView(eng,pl);G.scr=Scr.base(host,G.view,arg);mood(.1);}
  if(mode==='battle'){
    const op=G.op=OPS[arg],b=G.b=new Battle(op,PLANETS[op.planet],Meta.mods()),v=G.view=new BattleView(eng,b);v.intro=1;v.f.s=v.f.ts=0;v.drop=60;G.introT=4.2;G.hud=null;sfx('beam',.7);
    ui().append(el(`<div class="card0 shade"><b>${op.n}</b><span>${MODES[op.mode].n} on ${b.planet.n}</span><p>${MODES[op.mode].d}</p></div>`));mood(.5);
  }
  if(new URLSearchParams(location.search).has('debug'))console.log('enter',mode);
}
function startHud(){
  $('.card0')?.remove();G.introT=0;if(G.view.drop>0)G.view.touchdown();const b=G.b;G.view.jump(b.front?b.front*SEC-4:4);G.hud=new Hud(b,G.view,{teach:G.op.id===0&&Meta.M.cleared[0]===undefined,pause});
}
function pause(){
  if(G.paused||G.b.over)return;G.paused=true;const op=G.op;
  Scr.options(host,[['Withdraw with cargo',()=>{G.paused=false;G.b.end(false,true);}],['Resume',()=>{G.paused=false;},'go']],'Paused');
}
/* ── input ── */
const P=new Map();let pinch=0,moved=0,start=null;
canvas.addEventListener('pointerdown',e=>{unlock();try{canvas.setPointerCapture(e.pointerId);}catch(_){}P.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;start={x:e.clientX,y:e.clientY};if(P.size===2){const [a,b]=[...P.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);moved=99;if(G.view)G.view.aimAt=null;}else if(G.hud?.aim)G.view.aimAt=G.view.pick(e.clientX,e.clientY);});
canvas.addEventListener('pointermove',e=>{
  const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);
  if(G.mode==='battle'&&G.hud){if(P.size===2){const [a,b]=[...P.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)G.view.zoom(pinch/d);pinch=d;}else if(G.hud.aim)G.view.aimAt=G.view.pick(e.clientX,e.clientY);else if(moved>8)G.view.pan(dx,dy);}
  if(G.mode==='base'&&moved>6)G.view.pan(-dx);
});
const up=e=>{
  if(!P.has(e.pointerId))return;P.delete(e.pointerId);if(e.type==='pointercancel')return;
  if(G.mode==='battle'){if(!G.hud){if(G.introT>0&&G.introT<3.6)startHud();return;}
    if(G.hud.aim&&G.view.aimAt){const a=G.view.aimAt;G.b.orbital(a.s,Math.max(-15,Math.min(15,a.u)));G.hud.aim=false;G.view.aimAt=null;G.hud.close();}else if(moved<12&&!P.size)G.hud.tapAt(e.clientX,e.clientY);}
  if(G.mode==='base'&&moved<10&&!P.size)G.scr.tapAt(e.clientX,e.clientY);
  if(G.mode==='galaxy'&&start){const d=e.clientX-start.x,q=e.clientY-start.y;if(Math.abs(d)>40&&Math.abs(d)>Math.abs(q))G.scr.swipe(d<0?1:-1);}
};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
canvas.addEventListener('wheel',e=>{e.preventDefault();if(G.mode==='battle')G.view.zoom(Math.exp(e.deltaY*.001));},{passive:false});
document.addEventListener('pointerdown',unlock,{capture:true});document.addEventListener('touchmove',e=>{if(!e.target.closest?.('.body,.modal'))e.preventDefault();},{passive:false});document.addEventListener('gesturestart',e=>e.preventDefault());
addEventListener('keydown',e=>{if(G.mode!=='battle'||!G.hud)return;const k=e.key;if(k==='Escape'||k==='p')pause();if(k===' '){e.preventDefault();G.b.stance==='hold'?G.hud.advance():G.hud.stance('hold');}const n=+k;if(n&&G.b.m.troops[n-1])G.b.deploy(G.b.m.troops[n-1]);const d={ArrowUp:8,ArrowRight:8,w:8,ArrowDown:-8,ArrowLeft:-8,s:-8}[k];if(d)G.view.jump(Math.max(0,Math.min(G.b.len,G.view.f.ts+d)));});
document.addEventListener('visibilitychange',()=>{if(document.hidden){Meta.save();if(G.mode==='battle'&&G.hud&&!G.paused&&!G.b.over)pause();}});
let rz;const onSize=()=>{clearTimeout(rz);rz=setTimeout(()=>{eng.resize();G.view?.resize();},60);};addEventListener('resize',onSize);addEventListener('orientationchange',onSize);
/* ── loop ── */
let last=0;
export function frame(dt){
  clock.t+=dt;eng.settle(dt);const v=G.view;if(!v)return;const F=eng.fx,ft=G.fadeTo??1;F.fade+=(ft-F.fade)*(1-Math.exp(-dt*12));
  if(G.mode==='battle'){
    const b=G.b,h=G.hud;let k=G.paused?0:dt;
    if(!h){G.introT-=dt;const q=Math.max(0,G.introT-1)/3.2,was=v.drop;v.drop=q*q*60;if(was>0&&q<=0)v.touchdown();if(G.introT<=0)startHud();k=0;v.lander(dt);v.fx.step(dt);}else if(v.intro>0)v.intro=Math.max(0,v.intro-dt*1.1);
    if(v.slow>0){v.slow-=dt;k*=.28;}
    if(h){let q=k*h.speed;while(q>0){const s=Math.min(q,1/30);b.step(s);q-=s;}h.hear();if(!G.paused)h.frame(dt);}
    if(b.over&&!G.fin){ // the swarm dies with its hive
      if(b.over.win&&k>0)for(let i=0;i<2;i++){const j=b.foes.findIndex(e=>!e.struct||e.hp>0);if(j>=0&&Math.random()<.5){const e=b.foes[j];b.foes.splice(j,1);b.ev.push({type:'die',e});}}
      G.done+=k;if(G.done===k){h.root.style.display='none';if(b.over.win)v.jump({siege:b.front*SEC+8,convoy:b.len-5,rescue:b.len-6}[b.mode]??b.len-8,.9);}
      const home=b.over.win||b.over.withdrew;if(home&&v.lift<0&&G.done>2.4){v.lift=0;v.jump(1,.85);v.f.s=1;v.f.u=0;sfx('beam',.8);}
      if(G.done>(home?4.9:2.6)){G.fin=1;const g=Meta.settle(G.op,b.over);Scr.results(b,g,G.op,host);}
    }
    v.frame(k);b.ev.length=0;
  }else{v.frame(dt);G.scr?.frame(dt);}
  v.render(dt);
}
function loop(n){requestAnimationFrame(loop);const dt=Math.min(.05,(n-last)/1000||.016);last=n;if(!G.hold)frame(dt);}
G.frame=frame;G.host=host;
function boot(s){
  Meta.load();if(s&&s.v===1&&!Meta.clearedCount())Meta.adopt(s);
  try{eng=G.eng=new Engine(canvas,Meta.M.opts.quality);}catch(e){document.getElementById('boot').innerHTML='<p style="font:500 19px system-ui;letter-spacing:0;padding:24px;max-width:26em">This device could not start WebGL 2, which the game needs. Try updating the browser.</p>';return;}
  thumbs(eng);eng.fx.fade=0;host.go('title');
  const b=document.getElementById('boot');requestAnimationFrame(()=>{b.style.opacity=0;setTimeout(()=>b.remove(),650);});requestAnimationFrame(loop);
}
const hot=window.claude?.hot;hot?.snapshot?.(()=>Meta.M);if(hot?.ready)hot.ready(boot);else boot(hot?.data);
