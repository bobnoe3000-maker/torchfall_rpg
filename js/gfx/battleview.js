/* Draws a Battle: owns the scene, camera rig, and the translation of sim events into light and sound. */
import {T,clock,lin,envFrom} from './engine.js';
import {Lane,terrain,sky,makeRng,SEC} from './terrain.js';
import {Fx,Marks} from './fx.js';
import {Pool,kitMat} from './build.js';
import * as M from './models.js';
import {PASS,forkF} from '../sim/battle.js';
import {sfx} from '../core/audio.js';
const US=[1,.66,.28],WARM=[1,.55,.2],HOT=[1,.36,.08],PALE=[1,.78,.46],ICE=[.62,.76,.84],GRN=[.62,.74,.36],VIO=[.6,.46,.78],DUST=[.34,.29,.24],SOOT=[.075,.068,.06];
const FLY=3.4,R=Math.random;
export const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
export class BattleView{
  constructor(eng,b){
    this.eng=eng;this.b=b;const p=b.planet,pal=p.pal,low=eng.maxDpr<=1;this.low=low;
    const S=this.scene=new T.Scene();this.lane=new Lane(b.op.seed,b.len,b.fork);this.glow=lin(p.glow).toArray();{const f=lin(pal.flesh);this.blood=[f.r*.42+.012,f.g*.3,f.b*.3];}
    this.fogc=lin(pal.fog);S.fog=new T.Fog(this.fogc,46,150);S.environment=envFrom(eng,pal.sky,pal.fog,pal.rock);S.environmentIntensity=.7;
    this.ter=terrain(this.lane,pal,p.glow,{low,lava:p.id==='pyrrha'?1:0});S.add(this.ter.mesh);
    this.sky=sky(pal,{planet:p.p.atm,dir:[-.3,.2,-.93],size:.17,sun:[.45,.4,-.7]});S.add(this.sky.mesh);
    S.add(new T.HemisphereLight(lin(pal.amb),lin(pal.rock),1.6));
    const sun=this.sun=new T.DirectionalLight(lin(pal.sun),4.3);sun.castShadow=true;sun.shadow.mapSize.set(eng.shadow,eng.shadow);sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;const c=sun.shadow.camera;c.left=-34;c.right=34;c.top=40;c.bottom=-40;c.near=5;c.far=140;S.add(sun,sun.target);
    const rim=new T.DirectionalLight(lin(pal.sky),1.5);rim.position.set(-20,14,-60);S.add(rim);
    this.mu=kitMat(pal.sun,{rk:.1});this.mf=kitMat(pal.sky,{rk:.22,rough:.6,env:.9,org:1});this.mp=kitMat(pal.sky,{rk:.06,rough:.9,env:.4});
    this.pool={};const mk=(k,g,m,n)=>this.pool[k]=new Pool(S,g,m,n);
    const cap={rifle:90,bulwark:50,skimmer:40,mantis:24,crawler:16,valkyrie:16,hauler:8};
    for(const k in M.TROOP)mk(k,M.TROOP[k](),this.mu,cap[k]);for(const k in M.TOWER)mk(k,M.TOWER[k](),this.mu,k==='core'?2:k==='relay'?14:40);
    const F=M.foes(p.glow,pal.flesh,pal.plate),fc={skitter:240,spitter:110,wisp:90,burster:60,stalker:60,burrow:6,carapace:44,matron:14,herald:2,spine:34,nest:10,hive:1,mirror:50,ashhide:60,shrike:60};for(const k in F)mk(k,F[k](),this.mf,fc[k]);
    for(const k in M.JOB)mk('job_'+k,M.JOB[k](),this.mu,12);if(b.ark)mk('ark',M.ark(),this.mu,1);this.th=b.fork.map(k=>({k,s:k*SEC,side:1,v:0}));this.aids=[];this.bombs=[];this.up=0;this.fg=0;
    mk('pod',M.pod(),this.mu,6);mk('drone',M.drone(),this.mu,60);mk('rocket',M.rocket(),this.mu,90);mk('chunk',M.chunk(),this.mu,70);mk('clod',M.clod(pal.rock),this.mp,90);this.deb=[];this.dirt=lin(pal.low).multiplyScalar(.8).toArray();mk('flag',M.WORKS[3](),this.mu,16);for(const k in M.PLOT)mk(k,M.PLOT[k](),this.mu,48);
    this.fx=new Fx(S);this.fx.u.gy.value=.12;this.marks=new Marks(S);
    this.scenery(p,pal);
    this.cam=new T.PerspectiveCamera(50,1,.5,600);
    this.f={s:4,u:0,z:1,ts:4,tu:0,tz:1};this.shake=0;this.slow=0;this.front=0;this.intro=0;this.sel=null;this.order=0;this.aimAt=null;this.dust=0;this.drop=0;this.lift=-1;this.wayAt=null;this.inset=0;this.in=0;
    this.v=new T.Vector3();this.v2=new T.Vector3();this.ray=new T.Raycaster();this.resize();
  }
  scenery(p,pal){
    const r=makeRng(this.b.op.seed*7+3),L=this.b.len,O=new T.Object3D();
    const sets0=M.PROPS[p.flora](pal).map(f=>f()),gr=M.growth(p.glow,pal.flesh,pal.plate).map(f=>f()),n=this.low?.6:1;
    const list=[...sets0.map((g,i)=>({g,m:this.mp,n:[70,90,120][i]*n*(.5+L/130),k:0,i})),...M.CLUTTER(pal).map((f,i)=>({g:f(),m:i===2?this.mu:this.mp,n:[90,150,12][i]*n*(.4+L/130),k:0,i:i+3})),...gr.map((g,i)=>({g,m:this.mf,n:[70,44,90][i]*n*(L/130),k:1,i})),...M.WORKS.map((f,i)=>({g:f(),m:this.mu,n:Math.ceil(this.b.n*[5,6,7,2.4,2][i]),k:i===4?0:2,w:i+1}))];
    this.scn=[];
    for(const q of list){
      const N=q.n|0,m=new T.InstancedMesh(q.g,q.m.m,N);m.customDepthMaterial=q.m.dm;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;const A=new Float32Array(N*4),B=new Float32Array(N*4),D=[];
      for(let j=0;j<N;j++){let s,u,sc,ry=r()*6.28;
        if(q.w){const e=j%2?1:-1;s=(q.w===5?20:6)+(j+.5+(r()-.5)*.6)*(L-10)/N;u=e*(q.w===1?4.7:q.w===4?5.1:q.w===5?9.5+r()*3:9.4+r()*2);sc=q.w===5?.9+r()*.3:1;{const f=forkF(this.b.fork,s);u+=e*f*(q.w===1||q.w===4?PASS:5.6);}ry=q.w===1?1.57:q.w===3?(r()-.5)*.9:q.w===4?0:r()*6.28;if(q.w!==1&&this.b.pads.some(p=>Math.hypot(p.s-s,p.u-u)<2.3)||this.nearJob(s,u))u=e*(12.6+r()+5.6*forkF(this.b.fork,s));}
        else{s=q.k?8+r()*(L+30):-26+r()*(L+76);const e=11+r()*r()*20;u=(r()<.5?1:-1)*(q.i===2?9.6+r()*8:e);sc=q.k?(.7+r()*1.1):(.6+r()*r()*1.7);if(q.k&&r()<.25&&q.i===2)u*=.55;if(q.i>2&&!q.k){u=(r()-.5)*25;if(Math.abs(u)<3.4&&q.i>4)u+=Math.sign(u)*4;sc=.7+r()*.7;}else u+=Math.sign(u)*5.6*forkF(this.b.fork,s);
          {const f=forkF(this.b.fork,s);if(Math.abs(u)<12+f*4&&this.b.pads.some(p=>Math.hypot(p.s-s,p.u-u)<2.4))u=Math.sign(u)*(12.4+f*5.6+r()*3);if(q.i<3&&f>.2&&Math.abs(Math.abs(u)-PASS)<5&&!q.k)u=Math.sign(u)*(17.6+r()*4);}if(s<9&&s>-9&&Math.abs(u)<13)u=Math.sign(u)*(14+r()*6);}
        const w=this.lane.w(s,u);O.position.set(w[0],w[1]-.1,w[2]);O.rotation.set((r()-.5)*.16,ry,(r()-.5)*.16);O.scale.setScalar(sc);O.updateMatrix();m.setMatrixAt(j,O.matrix);A.set([0,0,0,1],j*4);B.set([0,0,3,1],j*4);D.push({s,u,w,m:O.matrix.clone()});if(q.w===5)(this.wrecks||(this.wrecks=[])).push([w[0],w[1]+1.2,w[2]]);}
      m.geometry.setAttribute('iA',new T.InstancedBufferAttribute(A,4));m.geometry.setAttribute('iB',new T.InstancedBufferAttribute(B,4));this.scene.add(m);if(q.k)this.scn.push({m,D,k:q.k});
    }
    this.scnF=-99;
  }
  nearJob(s,u){return this.b.sectors.some(q=>q.k&&q.k<this.b.n&&[q,...this.b.alts.filter(a=>a.k===q.k)].some(a=>{const j=this.b.jobAt({sc:a,s:a.s,sector:a.k});return Math.hypot(j.s-s,j.u-u)<2.6;}));}
  /* enemy growth withers behind the front; supply pylons rise there */
  growScenery(){
    const sg=this.front+this.th.reduce((a,q)=>a+q.v*3,0);if(Math.abs(this.scnF-sg)<.04)return;this.scnF=sg;const thorn=d=>{for(const q of this.th)if(q.v>.01&&d.u*q.side>1&&Math.abs(d.s-q.s)<11)return q.v;return 0;};const X=new T.Matrix4(),Z=new T.Matrix4();
    for(const q of this.scn){q.D.forEach((d,j)=>{const e=d.s-this.front,h=thorn(d),k=q.k===1?Math.max(h,Math.min(1,Math.max(.001,(e+1)/5))):Math.min(1-h*.999,Math.max(.001,(-e+.5)/3));if(d.last===k)return;d.last=k;Z.makeScale(k*.4+.6*(k>.01?1:0)+.001,k,k*.4+.6*(k>.01?1:0)+.001);X.multiplyMatrices(d.m,Z);q.m.setMatrixAt(j,X);});q.m.instanceMatrix.needsUpdate=true;}
  }
  resize(){const w=this.eng.w,h=this.eng.h;this.land=w>h;this.cam.aspect=w/h;this.cam.fov=this.land?34:46;this.cam.updateProjectionMatrix();}
  setInset(){this.resize();}
  jump(s,z,u=0){this.f.ts=s;this.f.tu=u;if(z)this.f.tz=z;}
  pan(dx,dy){const k=this.dist*Math.tan(this.cam.fov*Math.PI/360)*2/this.eng.h;const a=this.az;const x=-dx*k,y=dy*k/Math.sin(this.pitch);
    // screen axes → world → lane
    const wx=Math.cos(a)*x-Math.sin(a)*y,wz=-Math.sin(a)*x-Math.cos(a)*y;this.f.ts=Math.max(-2,Math.min(this.b.len+4,this.f.ts-wz));{const m=7+4*this.fg;this.f.tu=Math.max(-m,Math.min(m,this.f.tu+wx));}this.f.s+=(this.f.ts-this.f.s)*.6;this.f.u+=(this.f.tu-this.f.u)*.6;}
  zoom(k){this.f.tz=Math.max(.5,Math.min(1.75,this.f.tz*k));}
  camera(dt){
    const f=this.f,k=1-Math.exp(-dt*7);{let g=0;for(const q of this.b.fork)g=Math.max(g,Math.min(1,Math.max(0,(25-Math.abs(f.ts+5-q*SEC))/11)));this.fg+=(g*g*(3-2*g)-this.fg)*(1-Math.exp(-dt*3));}f.s+=(f.ts-f.s)*k;f.u+=(f.tu-f.u)*k;f.z+=(f.tz-f.z)*k;
    const L=this.land,z=f.z,io=this.intro>0?this.intro:0;
    const ie=io*io*(3-2*io);this.az=(L?1.2:0)+ie*(L?-.5:.62);this.pitch=(L?.80:.84)*(1-.38*Math.max(0,1-z))-ie*.5+.1*Math.max(0,z-1);this.dist=(L?42:49)*z*(1-ie*(L?.32:.36))*(1+(L?.2:.42)*this.fg);
    const s=f.s+5*(1-ie)+(this.lift>=0?-3:0),x=this.lane.cx(s)*(L?.6:.85)+f.u,y=.5+ie*(2.5+Math.min(26,this.drop*.62))+(this.lift>=0?Math.min(12,this.drop*.4):0);
    const cp=Math.cos(this.pitch),sh=reduced?0:this.shake;this.shake*=Math.exp(-dt*5);
    const n=t=>Math.sin(t*1.7)+Math.sin(t*2.9+1);
    this.cam.position.set(x+Math.sin(this.az)*cp*this.dist+n(clock.t*21)*sh*.24,y+Math.sin(this.pitch)*this.dist+n(clock.t*19+4)*sh*.24,-s+Math.cos(this.az)*cp*this.dist);
    this.v.set(x,y,-s);this.cam.lookAt(this.v);this.in+=(this.inset*(1-ie)-this.in)*k;this.cam.setViewOffset(this.eng.w,this.eng.h,0,this.in*this.eng.h,this.eng.w,this.eng.h);this.eng.aoR=1.1;
    this.sun.target.position.set(x,0,-s-5);this.sun.position.set(x+26,46,-s-28);
    this.scene.fog.near=this.dist*(1.1+io*1.6);this.scene.fog.far=this.dist*(L?3.4:3.1)+70*io;
  }
  pick(x,y){const v=new T.Vector2(x/this.eng.w*2-1,1-y/this.eng.h*2);this.ray.setFromCamera(v,this.cam);const o=this.ray.ray.origin,d=this.ray.ray.direction;if(d.y>-.01)return null;const k=(.2-o.y)/d.y;return this.lane.inv(o.x+d.x*k,o.z+d.z*k);}
  screen(s,u,y=0){const p=this.lane.w(s,u,y);this.v2.set(...p).project(this.cam);return {x:(this.v2.x*.5+.5)*this.eng.w,y:(.5-this.v2.y*.5)*this.eng.h,ok:this.v2.z<1};}
  seen(s,u){const p=this.screen(s,u);return p.ok&&p.x>-60&&p.x<this.eng.w+60&&p.y>-60&&p.y<this.eng.h+60;}
  at(e,y=0){return this.lane.w(e.s,e.u,y+(e.fly?FLY:0));}
  gun(e){const h=e.cls==='tower'?({sentinel:1.7,mortar:2.9,lance:2,arc:2.7,bastion:2.3,pyre:1.7,salvo:2.5,warden:2}[e.kind]||2):({rifle:1.15,skimmer:.8,mantis:2.2,crawler:3.1,valkyrie:-.3,spitter:1.7,spine:4,matron:2.3,herald:3.9,wisp:0}[e.kind]??1);
    const l=e.cls==='tower'?({sentinel:1.7,lance:2.4,mortar:.9,bastion:1.3,pyre:1.95,salvo:.8}[e.kind]||0):({rifle:1.2,skimmer:1.9,mantis:1.8,crawler:2.5,valkyrie:1.8,spitter:1.5,herald:1}[e.kind]??.8);const p=this.at(e,h);p[0]+=Math.sin(e.yaw)*l;p[2]+=Math.cos(e.yaw)*l;return p;}
  mid(e){return this.at(e,e.fly?0:e.struct?(e.r>3?3.5:1.6):Math.min(2.6,.5+e.r*.8));}
  /* ── events ── */
  shell(p,S,U,t){const X=this.fx,l=this.lane.w(S,U,.2);X.fire(p,[0,3,0],.35,.5,1.2,1.2);X.bolt(p,l,t,.14,WARM,2,5+t*2.4);X.glow(p,[0,1,0],.2,1.5,.6,PALE,2.4);for(let i=0;i<4;i++)X.smoke(p,[(R()-.5)*3,1+R()*2,(R()-.5)*3],.8+R()*.5,.3,1.1,[.3,.28,.26]);X.aim(this.lane.w(S,U),2.2,t,WARM.map(c=>c*.5));this.shake+=.12;}
  events(dt=0){
    const b=this.b,X=this.fx,G=this.glow,E=b.ev;this.bombs=this.bombs.filter(q=>{q.t-=dt;if(q.t>0)return true;E.push({type:'strike',s:q.s,u:q.u});return false;});let sp=0;
    for(const v of E){const e=v.e;
      switch(v.type){
        case 'shot':{const p=this.gun(e),q=this.mid(v.t),d=1;if(!this.seen(e.s,e.u)&&!this.seen(v.t.s,v.t.u))break;
          if(v.fx==='rail'){p[1]+=.9;const g=[p[0]+Math.sin(e.yaw),p[1],p[2]+Math.cos(e.yaw)];X.line(g,q,.3,.085,[.45,.62,.95],.9);X.line(g,q,.1,.035,[.9,.95,1],1.8);X.glow(g,[0,0,0],.12,1.1,.4,[.6,.76,1],2);for(let i=1;i<7;i++){const k=i/7;X.smoke([g[0]+(q[0]-g[0])*k,g[1]+(q[1]-g[1])*k,g[2]+(q[2]-g[2])*k],[0,.4,0],.8,.1,.4,[.4,.42,.46]);}sfx('rail',.6);this.shake+=.05;}
          else if(v.fx==='tracer'){if(e.kind==='sentinel'||e.kind==='skimmer'||e.kind==='valkyrie'){const k=(e.alt=!e.alt)?.55:-.55;p[0]+=Math.cos(e.yaw)*k;p[2]-=Math.sin(e.yaw)*k;}X.bolt(p,q,Math.max(.05,Math.hypot(q[0]-p[0],q[2]-p[2])/70),.05,PALE,2);X.glow(p,[0,0,0],.05,.55,.25,WARM,1.5);if(e.cls!=='drone')X.line(p,[p[0]+Math.sin(e.yaw)*.95,p[1],p[2]+Math.cos(e.yaw)*.95],.05,.24,HOT,1.6);if(e.kind==='sentinel'&&R()<.5)X.spark([p[0]-Math.sin(e.yaw)*1.8,p[1],p[2]-Math.cos(e.yaw)*1.8],[Math.cos(e.yaw)*2.4,2.4,-Math.sin(e.yaw)*2.4],.5,.05,[.8,.55,.25],.8);if(R()<.3)X.smoke(p,[(R()-.5)*.6,.7,(R()-.5)*.6],.7,.12,.45,[.3,.28,.26]);sfx('gun',.5);}
          else if(v.fx==='cannon'){const k=(e.alt=!e.alt)?.9:-.9;p[0]+=Math.cos(e.yaw)*k;p[2]-=Math.sin(e.yaw)*k;X.bolt(p,q,Math.hypot(q[0]-p[0],q[2]-p[2])/42,.11,WARM,2.2);X.glow(p,[0,0,0],.1,1,.4,WARM,2);X.smoke(p,[0,.9,0],1,.3,1,[.3,.28,.26]);sfx('cannon',.6);}
          else if(v.fx==='shell'){const S=v.s??v.t.s,U=v.u??v.t.u;this.shell(p,S,U,Math.max(.05,Math.hypot(S-e.s,U-e.u)/17));sfx('mortar',.8);}
          else{const t=Math.max(.05,Math.hypot(v.t.s-e.s,v.t.u-e.u)/17);X.bolt(p,q,t,e.r>1.5?.26:.15,G,1.1,1.6);X.splat(p,.35,this.blood);sfx('acid',.4);}
          break;}
        case 'battery':{const j=b.jobAt(e),p=this.lane.w(j.s,j.u,4.7),y=e.bYaw;p[0]+=Math.sin(y)*2.7;p[2]+=Math.cos(y)*2.7;this.shell(p,v.s,v.u,v.t);sfx('mortar',1);break;}
        case 'job':{const j=b.jobAt(e),p=this.lane.w(j.s,j.u);e.jr=0;X.wave(p,4,.6,DUST,1.4);for(let i=0;i<12;i++){const a=i/12*6.28;X.spark([p[0]+Math.cos(a)*1.4,p[1]+.5,p[2]+Math.sin(a)*1.4],[Math.cos(a)*3,3+R()*3,Math.sin(a)*3],.5,.07,WARM,2.2);X.smoke([p[0]+Math.cos(a)*1.5,p[1]+.2,p[2]+Math.sin(a)*1.5],[Math.cos(a)*3,.7,Math.sin(a)*3],1.2,.5,1.5,DUST);}sfx('build',.9);break;}
        case 'mend':{const q=this.mid(v.b);if(!this.seen(v.b.s,v.b.u))break;X.burst(q,3,3,PALE,2,1,.06);X.glow(q,[0,1.2,0],.5,.18,.05,GRN,1.5);break;}
        case 'aid':this.aids.push({e,t:1});sfx('beam',.7);break;
        case 'linked':{const p=this.at(e);X.wave(p,14,1.2,DUST,2);this.shake+=.8;sfx('capture',1);break;}
        case 'relief':for(let i=0;i<14;i++)this.bombs.push({t:.1+i*.2+R()*.1,s:b.front*SEC+6+R()*26,u:(R()-.5)*18});this.shake+=1;sfx('beam',1);break;
        case 'flame':{e.fl=.3;if(R()<.3){const p=this.gun(e),a=v.a+(R()-.5)*e.cone,d=R()*e.range;X.scorch([p[0]+Math.sin(a)*d,this.lane.h(e.s,e.u),p[2]+Math.cos(a)*d],1);}sfx('flame',.5);break;}
        case 'flak':{const p=this.gun(e),q=this.mid(v.t);for(let i=0;i<5;i++)X.bolt(p,[q[0]+(R()-.5)*2.6,q[1]+(R()-.5),q[2]+(R()-.5)*2.6],.08,.07,WARM,2);X.fire(p,[Math.sin(e.yaw)*5,.6,Math.cos(e.yaw)*5],.24,.3,.9,1.3);X.glow(p,[0,0,0],.08,1.3,.5,WARM,2);X.smoke(p,[Math.sin(e.yaw)*2,1,Math.cos(e.yaw)*2],1.1,.4,1.3,[.3,.28,.26]);X.burst(q,6,6,WARM,2,1,.07);X.wave([q[0],q[1]-.6,q[2]],e.splash,.25,DUST,1);sfx('flak',.7);this.shake+=.06;break;}
        case 'salvo':{const p=this.gun(e);X.glow(p,[0,0,0],.3,1.4,.4,WARM,1.8);for(let i=0;i<7;i++)X.smoke([p[0]-Math.sin(e.yaw)*1.6,p[1]-.4,p[2]-Math.cos(e.yaw)*1.6],[-Math.sin(e.yaw)*(3+R()*4)+(R()-.5)*3,.5+R(),-Math.cos(e.yaw)*(3+R()*4)+(R()-.5)*3],1.5,.4,1.7,[.42,.4,.38]);sfx('missile',.7);break;}
        case 'launch':{const p=this.gun(e.home);X.glow(p,[0,2,0],.3,.7,.2,[.6,.78,1],1.4);sfx('deploy',.3);break;}
        case 'rumble':{const p=this.lane.w(v.s,v.u);X.aim(p,2.6,v.t,HOT.map(c=>c*.7));sfx('rumble',.8);this.shake+=.25;break;}
        case 'burrow':{const p=this.at(e,.3);X.wave(p,7,.8,DUST,1.8);X.splat(p,2,this.blood);X.gore(this.at(e),3.6,this.blood);this.throw('clod',p,16,7);for(let i=0;i<14;i++){const a=i*.45;X.smoke([p[0]+Math.cos(a),p[1]+.3,p[2]+Math.sin(a)],[Math.cos(a)*5,2+R()*4,Math.sin(a)*5],1.6+R(),.7,2.4,this.dirt);}this.shake+=.9;sfx('roar',.7);sfx('boom',.5);break;}
        case 'widen':{const p=this.at(e,.6);X.splat(p,1.8,this.blood);this.throw('clod',p,8,5);X.wave(p,5,.6,DUST,1.4);sfx('roar',.45);break;}
        case 'spew':{const p=this.at(e,1);X.splat(p,.9,this.blood);for(let i=0;i<4;i++)X.smoke(p,[(R()-.5)*3,2+R()*2,(R()-.5)*3],1.2,.5,1.6,this.dirt);sfx('splat',.4);break;}
        case 'emerge':{const p=this.at(e,.2);this.throw('clod',p,4,4.5);for(let i=0;i<4;i++)X.smoke(p,[(R()-.5)*4,1.5+R()*2,(R()-.5)*4],1,.4,1.5,this.dirt);sfx('bite',.5);break;}
        case 'sealed':{const p=this.lane.w(v.s,v.u);X.wave(p,6,.8,DUST,1.6);sfx('upgrade',.4);break;}
        case 'hit':{const p=this.mid(e);if(sp++<16&&this.seen(e.s,e.u))if(e.side&&!e.struct){if(R()<.6)X.splat(p,.28,this.blood);}else X.burst(p,3,5,WARM,1.8,.8,.07);break;}
        case 'bite':if(sp++<16){const p=this.mid(v.b);p[0]+=(R()-.5)*v.b.r;p[2]+=(R()-.5)*v.b.r;X.burst(p,3,4,WARM,2,1,.09);sfx('bite',.3);}break;
        case 'slam':{const p=this.at(v.b,.2);X.wave(p,1.7,.3,DUST,1);X.splat(p,.5,v.b.struct?DUST:this.blood);sfx('slam',.5);break;}
        case 'boom':{const p=this.lane.w(v.s,v.u,.5);if(v.foe){X.explode(p,v.r*.34,G,this.blood,null);X.splat(p,v.r*.7,this.blood);X.gore(this.lane.w(v.s,v.u),v.r*.9,this.blood);sfx('splat',.6);}else{X.explode(p,v.r*.5,HOT,PALE,SOOT);X.scorch(this.lane.w(v.s,v.u),v.r*.85);sfx('boom',.35+v.r*.12);}this.shake+=v.r*.07;break;}
        case 'chain':{const P=v.pts.map(p=>this.lane.w(p.s,p.u,p.h));for(let i=1;i<P.length;i++){X.arc(P[i-1],P[i],[.62,.8,1],1.7,.08,.15);X.arc(P[i-1],P[i],[.5,.66,1],.9,.05,.1);X.glow(P[i],[0,0,0],.15,.6,.2,[.6,.78,1],1.2);X.burst(P[i],3,5,[.75,.85,1],1.8,1,.06);}X.glow(P[0],[0,0,0],.15,.9,.4,[.6,.78,1],1.4);sfx('arc',.55);break;}
        case 'lance':{const p=this.gun(e),q=this.lane.w(v.s,v.u,1);X.line(p,q,.4,.3,HOT,1.7);X.line(p,q,.18,.1,PALE,3);X.glow(p,[0,0,0],.2,1.5,.5,WARM,2);X.scorch(this.lane.w((e.s+v.s)/2,(e.u+v.u)/2),1.4);const n=9;for(let i=1;i<n;i++){const k=i/n;X.glow([p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k,p[2]+(q[2]-p[2])*k],[(R()-.5)*2,R()*2,(R()-.5)*2],.4+R()*.4,.3,.05,WARM,3);}this.shake+=.3;sfx('lance',.8);break;}
        case 'pulse':{const p=this.at(e,.2);for(let i=0;i<9;i++){const a=i*.7+R(),v=e.range*.95;X.smoke(this.at(e,.5),[Math.cos(a)*v,.3,Math.sin(a)*v],1.1,.7,2,[.52,.58,.62]);}for(let i=0;i<5;i++){const a=R()*6.28,r=R()*e.range*.8;X.glow(this.lane.w(e.s+Math.cos(a)*r,e.u+Math.sin(a)*r,.4),[0,1.6,0],.9,.08,.03,ICE,1.4);}sfx('cryo',.4);break;}
        case 'heal':{const p=this.gun(v.a);p[1]+=.4;const q=this.mid(v.b);X.burst(q,2,2.5,PALE,2,1,.06);X.glow(q,[0,1,0],.4,.14,.04,GRN,1.6);break;}
        case 'die':{const p=this.mid(e);if(e.gone)break;
          if(e.side){const r=e.r;if(e.cls==='foe'){X.splat(p,r*1.15,this.blood);X.gore(this.at(e),r*(1.3+R()*.9),this.blood);if(r>.9)X.splat(p,r*1.5,this.blood);if(r>1){this.shake+=r*.28;sfx('bigdie',.7);}else sfx('die',.35);if(e.boss){this.eng.fx.flash=.35;this.slow=.7;}}
            else{for(let i=0;i<(e.r>3?14:6);i++){const a=R()*6.28,d=R()*e.r*1.3;X.explode([p[0]+Math.cos(a)*d,p[1]+R()*e.r,p[2]+Math.sin(a)*d],e.r*(.4+R()*.5),HOT,PALE,SOOT);X.splat([p[0]+Math.cos(a)*d,p[1],p[2]+Math.sin(a)*d],e.r*.6,this.blood);}X.wave(this.at(e),e.r*6,1,DUST,1.6);X.gore(this.at(e),e.r*2.8,this.blood);X.scorch(this.at(e),e.r*2);this.shake+=e.r*.7;this.eng.fx.ca=1;sfx('collapse',1);if(e.r>3){this.eng.fx.flash=.9;this.slow=1.6;}else if(e.cls==='nest')this.slow=.35;}}
          else{X.explode(p,Math.min(3.4,e.r*(e.struct?1.3:1)),HOT,PALE,SOOT);if(e.r>.8){X.scorch(this.at(e),e.r*1.7);this.throw('chunk',p,3+e.r*4,5+e.r*2);}X.burst(p,6+e.r*6|0,8,WARM,2,1.4,.08);this.shake+=e.r*.35;sfx(e.r>.8?'boom':'die',.6);if(e.cls==='core'){this.eng.fx.flash=1;this.shake=3;this.slow=2;}}
          break;}
        case 'build':{const p=this.at(e);X.wave(p,3.4,.6,DUST,1.4);for(let i=0;i<12;i++){const a=i/12*6.28;X.spark([p[0]+Math.cos(a)*1.3,p[1]+.5,p[2]+Math.sin(a)*1.3],[Math.cos(a)*3,3+R()*3,Math.sin(a)*3],.5,.07,WARM,2.2);X.smoke([p[0]+Math.cos(a)*1.4,p[1]+.2,p[2]+Math.sin(a)*1.4],[Math.cos(a)*3,.7,Math.sin(a)*3],1.2,.5,1.5,DUST);}sfx(v.up?'upgrade':'build',.8);break;}
        case 'promote':{for(const o of b.squadOf(e)){const p=this.at(o,.4);for(let i=0;i<6;i++){const a=i*1.05;X.spark([p[0]+Math.cos(a)*.6,p[1],p[2]+Math.sin(a)*.6],[Math.cos(a),4+R()*2,Math.sin(a)],.5,.06,WARM,2.4);}}sfx('upgrade',.8);break;}
        case 'way':{const p=this.lane.w(v.s,v.u,.2);X.aim(p,2.4,.7,US);X.wave(p,3,.5,DUST,1.2);sfx('deploy',.7);break;}
        case 'sell':X.explode(this.at(e,1),1,WARM,PALE,DUST);sfx('sell',.6);break;
        case 'beam':{const p=this.lane.w(v.s,v.u);this.beamP={p,t:2.6};X.aim(p,3.4,2.6,US);sfx('beam',.9);break;}
        case 'capture':{const p=this.lane.w(v.s,v.u||0);X.explode([p[0],p[1]+.5,p[2]],2.2,WARM,PALE,DUST);X.wave(p,16,1.3,DUST,2);for(let i=0;i<16;i++){const a=i/16*6.28;X.smoke([p[0]+Math.cos(a)*2,p[1]+.3,p[2]+Math.sin(a)*2],[Math.cos(a)*12,.8,Math.sin(a)*12],1.8,.9,3,DUST);}this.eng.fx.flash=.2;this.shake+=1.1;sfx('capture',1);break;}
        case 'severed':this.eng.fx.hurt=1;this.shake+=1.4;sfx('alarm',1);break;
        case 'regrow':{const p=this.lane.w(v.s,v.u||0,1);X.splat(p,2.4,this.blood);X.gore(this.lane.w(v.s,v.u||0),4,this.blood);sfx('roar',.6);break;}
        case 'surge':this.surgeT=1.2;if(v.why==='answer'){sfx('roar',1);this.shake+=1;}else sfx('roar',.5);for(let i=0;i<10;i++)X.smoke(this.lane.w(v.s+R()*7-3,(R()-.5)*14,.3),[(R()-.5)*3,1.2,3+R()*2],1.8,.8,3,DUST);break;
        case 'brood':X.splat(this.mid(e),1.2,this.blood);sfx('splat',.6);break;
        case 'pod':{const p=this.lane.w(v.s,v.u);X.aim(p,2.6,v.t,US);break;}
        case 'land':{const p=this.lane.w(v.s,v.u,.3);X.explode(p,1.9,WARM,PALE,DUST);X.scorch(p,2.6);this.shake+=1;sfx('land',.9);break;}
        case 'orbital':X.aim(this.lane.w(v.s,v.u),5.8,v.t,[1,.7,.35]);sfx('charge',.9);break;
        case 'strike':{const p=this.lane.w(v.s,v.u,.2),h=[p[0]+7,p[1]+60,p[2]-10];X.line(h,p,.9,1.9,[1,.5,.2],1);X.line(h,p,.5,.6,PALE,2.6);X.explode(p,4.4,HOT,PALE,SOOT);for(let i=0;i<8;i++){const a=i/8*6.28;X.explode([p[0]+Math.cos(a)*3.8,p[1],p[2]+Math.sin(a)*3.8],1.2,HOT,PALE,SOOT);}X.wave(p,15,1,[1,.75,.45],1.6);X.scorch(p,5.5);this.eng.fx.flash=.5;this.eng.fx.ca=1;this.shake+=2.4;sfx('strike',1);break;}
        case 'overcharge':this.eng.fx.flash=.16;sfx('charge',.9);for(const t of b.friends)if(t.cls==='tower')X.wave(this.at(t),4,.7,WARM,1.4);break;
        case 'cargo':sfx('coin',.5);break;
        case 'deploy':sfx('deploy',.6);break;
      }
    }
  }
  /* wreckage and dirt that arcs, bounces once and lies there a moment */
  throw(k,p,n,v){for(let i=0;i<n&&this.deb.length<150;i++){const a=R()*6.28,q=v*(.35+R()*.65);this.deb.push({k,p:[p[0],p[1]+.3,p[2]],v:[Math.cos(a)*q*.7,q*(.7+R()*.7),Math.sin(a)*q*.7],r:R()*6,w:(R()-.5)*14,t:1.4+R()*1.6,s:.5+R()*.9,g:p[1]-.2});}}
  debris(dt){this.deb=this.deb.filter(d=>{d.t-=dt;if(d.t<=0)return false;d.v[1]-=15*dt;for(let i=0;i<3;i++)d.p[i]+=d.v[i]*dt;if(d.p[1]<d.g){d.p[1]=d.g;d.v[1]*=-.32;d.v[0]*=.5;d.v[2]*=.5;d.w*=.4;}d.r+=d.w*dt;this.pool[d.k].put(d.p[0],d.p[1],d.p[2],d.r,d.s*Math.min(1,d.t*3),[0,0,0,1],[0,0,1,1],d.r*.8,0);return true;});}
  /* the command lander coming down, or going home */
  lander(dt){
    const c=this.b.core,w=this.lane.w(c.s,c.u),X=this.fx,h=this.drop;if(this.lift>=0){this.lift+=dt;this.drop=this.lift*this.lift*7;}
    if(dt<=0||(h<=.02&&this.lift<0))return;
    for(const x of [-1,1])for(const z of [-2.5,2.9]){const p=[w[0]+x*2.65,w[1]+h+1,w[2]+z*.66];X.glow(p,[0,-9,0],.22,1.05,.35,WARM,2);X.glow(p,[0,-5,0],.12,.75,.3,PALE,2.6);if(R()<.4)X.smoke([p[0],p[1]-1.5,p[2]],[(R()-.5)*2,-4,(R()-.5)*2],1.1,.5,1.8,[.34,.32,.3]);}
    if(h<16)for(let i=0;i<2;i++){const a=R()*6.28,k=1-h/16,q=(4+R()*13)*(.6+k*.5),r=1.5+R()*3;X.smoke([w[0]+Math.cos(a)*r,w[1]+.5+R()*.8,w[2]+Math.sin(a)*r],[Math.cos(a)*q,.6+R()*1.6,Math.sin(a)*q],1+R()*.9,.7,2.2+R()*1.6,DUST);}
    this.shake=Math.max(this.shake,.12+.25*Math.max(0,1-h/20));
  }
  touchdown(){const c=this.b.core,w=this.lane.w(c.s,c.u),X=this.fx;this.drop=0;for(let i=0;i<26;i++){const a=i/26*6.28;const q=6+R()*12;X.smoke([w[0]+Math.cos(a)*3,w[1]+.6+R(),w[2]+Math.sin(a)*3],[Math.cos(a)*q,.8+R()*1.4,Math.sin(a)*q],1.4+R()*1.2,1,2.8+R()*1.6,DUST);}X.burst([w[0],w[1]+.5,w[2]],22,9,WARM,2.2,1,.07);X.scorch(w,5);this.shake=1.5;sfx('land',1);}
  /* ── one frame ── */
  frame(dt,sim){
    const b=this.b,X=this.fx,t=clock.t;
    this.events(dt||0);this.lander(dt||0);if(b.over?.win&&b.strand)this.up+=(dt||0)*(.6+this.up*.9);
    this.th.forEach((q,i)=>{const a=b.alts.find(a=>a.k===q.k&&(a.state==='nest')),on=a&&b.front>=q.k?1:0;if(a)q.side=a.side;q.v+=(on-q.v)*(1-Math.exp(-(dt||0)*1.4));this.ter.u.th.value[i].set(q.s,q.side,q.v);});
    const want=b.front*SEC+(b.front?12.5:6);this.front+=(want-this.front)*(1-Math.exp(-dt*1.5));this.ter.u.front.value=this.front;this.ter.u.t.value=this.sky.u.t.value=t;this.ter.u.over.value+=((b.over_t>0?1:0)-this.ter.u.over.value)*.1;this.growScenery();
    for(const m of [this.mu,this.mf,this.mp])m.u.t.value=t%1000;
    this.camera(dt);for(const k in this.pool)this.pool[k].begin();this.marks.begin(t);
    
    const put=(e)=>{
      const sd=e.kind==='strand',P=this.pool[sd?'core':e.kind];if(!P)return;const w=this.lane.w(e.s,e.u),fly=e.fly?FLY+Math.sin(t*2+e.id)*.25:0,hov=e.kind==='skimmer'?Math.sin(t*4+e.id)*.07:0;
      const on=e.struct&&!e.side?(e.online?1:.12+.1*(Math.sin(t*9+e.id)>.6)):1;let rx=sd?.1*(1-Math.min(1,this.up)):0,rz=sd?.17*(1-Math.min(1,this.up)):0,sc=e.cls==='core'?.84:sd?.7:e.cls==='troop'?1+.09*(e.lvl-1):e.cls==='burrow'?.72+.16*e.lvl:1;
      if(e.cls==='foe'&&e.rise<1)sc=.3+.7*e.rise;if(e.kind==='skimmer'||e.kind==='valkyrie'){const y=e.py??e.yaw;let d=e.yaw-y;rz=Math.max(-.4,Math.min(.4,-d*9));e.py=e.yaw;e.rz=(e.rz||0)+(rz-(e.rz||0))*.15;rz=e.rz;rx=e.moving?.12:0;}
      const st=e.struct&&e.cls!=='core'&&e.cls!=='relay'||0,wf=e.kind==='mantis'?1.7:e.boss?.9:e.r>1?1.5:e.side?3.1:2.6;
      P.put(w[0],w[1]+fly+hov-(e.struct?.06:0)+(e.cls==='core'?this.drop:sd?this.up*2.4-.55*(1-Math.min(1,this.up)):0),w[2],sd?.5:e.cls==='tower'||e.kind==='spine'?0:e.struct?(e.side?e.id:0):e.yaw,sc,[e.walk*wf||0,e.hit*(e.struct?.28:.5),e.recoil||0,e.rise===undefined?1:e.struct?e.rise:1],[e.cls==='tower'||e.kind==='spine'||e.cls==='relay'?e.yaw:e.id,e.moving||e.kind==='hauler'?1:.0,e.cls==='tower'?e.lvl+(e.sp||0)*10:e.cls==='relay'?Math.max(e.lvl,b.m.relayGun?2:1):1,on*(b.over_t>0&&e.cls==='tower'?1.8:1)],rx,rz);
      if(e.job&&e.rise>=1){const j=b.jobAt(e),q=this.lane.w(j.s,j.u);e.jr=Math.min(1,(e.jr??1)+(dt||0)*1.6);this.pool['job_'+e.job].put(q[0],q[1]-.05,q[2],0,1,[0,e.hit*.2,e.bRec||0,e.jr],[e.bYaw??Math.PI,0,1,on]);if(dt>0&&e.job==='repair'&&R()<.12){const z=[q[0]+1.3,q[1]+2.1,q[2]+1.3];X.burst(z,2,2.5,PALE,2,1,.05);X.glow(z,[0,0,0],.12,.4,.1,[.8,.9,1],1.6);}}
      if(sd&&dt>0){if(R()<.35)X.smoke([w[0]+(R()-.5)*3,w[1]+3+R()*2,w[2]+(R()-.5)*3],[.6+R()*.6,2.4,(R()-.5)*.5],3,.7,2.8,SOOT);if((e.lift||this.up>0)&&R()<.7){const a=R()*6.28;X.glow([w[0]+Math.cos(a)*1.6,w[1]+.6+this.up*2.4,w[2]+Math.sin(a)*1.6],[0,-4,0],.25,.7,.2,WARM,1.6);if(R()<.4)X.smoke([w[0],w[1]+.4,w[2]],[Math.cos(a)*7,.7,Math.sin(a)*7],1.4,.7,2.2,DUST);}}
      if(e.kind==='ark'&&dt>0&&R()<(e.moving?.4:.12)){const a=e.yaw;for(const x of [-.68,.68])X.smoke([w[0]+Math.cos(a)*x-Math.sin(a)*2.85,w[1]+3.8,w[2]-Math.sin(a)*x-Math.cos(a)*2.85],[(R()-.5)*.4,2,(R()-.5)*.4],1.5,.2,.9,SOOT);}
      if(e.hp<e.maxhp*(e.struct&&!e.side?.92:.995)&&!(e.cls==='foe'&&e.r<.7&&e.hit<=0)&&e.cls!=='core'){const h=sd?7:e.struct?(e.r>3?9:e.cls==='relay'?6:e.kind==='nest'?4.8:e.kind==='burrow'?3.4:e.kind==='spine'?5.2:3.8):e.r*1.7+1.1;this.marks.bar([w[0],w[1]+fly+h,w[2]],e.hp/e.maxhp,e.struct?1.4+e.r*.3:.45+e.r*.5,e.side);}
      // running lights, dust, status
      if(dt>0){if(e.kind==='skimmer'&&e.moving&&R()<.3)X.glow([w[0]-Math.sin(e.yaw)*1.2,w[1]+.7,w[2]-Math.cos(e.yaw)*1.2],[0,0,0],.2,.22,.05,WARM,1.2);
        if((e.kind==='hauler'||e.kind==='crawler'||e.r>1.6&&!e.struct)&&(e.moving||e.kind==='hauler')&&R()<.12)X.smoke([w[0],w[1]+.2,w[2]],[(R()-.5),.7,(R()-.5)],1.1,.3,1.2,this.dustC||(this.dustC=lin(this.b.planet.pal.low).toArray()));
        if(e.fl>0){e.fl-=dt;const p=this.gun(e),L=e.range*1.15;for(let i=0;i<2;i++){const a=e.yaw+(R()-.5)*e.cone*1.4,q=L*(1.7+R()*.7);X.fire([p[0]+Math.sin(a)*R()*.8,p[1]-.1,p[2]+Math.cos(a)*R()*.8],[Math.sin(a)*q,-1.1+R()*1.1,Math.cos(a)*q],.45+R()*.3,.2,1.1+R()*.6,.62);}X.glow(p,[Math.sin(e.yaw)*9,0,Math.cos(e.yaw)*9],.12,.35,.8,HOT,.8);}
        if(e.burnT>0&&R()<.3)X.fire([w[0]+(R()-.5)*e.r,w[1]+.3+R()*e.r,w[2]+(R()-.5)*e.r],[0,2.2,0],.4,.16+e.r*.12,.4+e.r*.2);
        if(e.slowT>0&&R()<.1)X.glow([w[0]+(R()-.5)*e.r,w[1]+fly+R()*1.2,w[2]+(R()-.5)*e.r],[0,.5,0],.6,.08,.02,ICE,1.4);
        if(e.struct&&!e.side&&e.hp<e.maxhp*.45&&R()<.12)X.smoke([w[0]+(R()-.5),w[1]+2,w[2]+(R()-.5)],[(R()-.5)*.5,2,(R()-.5)*.5],1.6,.4,1.4,SOOT);
        if(e.kind==='hauler'&&e.cargo>1&&R()<.2)X.glow([w[0],w[1]+1.5,w[2]],[0,.8,0],.5,.07,.02,e.ore==='flux'?VIO:WARM,1.6);
        if((e.kind==='hive'||e.kind==='nest'||e.kind==='burrow')&&R()<.25)X.smoke([w[0]+(R()-.5)*e.r*2,w[1]+1,w[2]+(R()-.5)*e.r*2],[(R()-.5),1.4+R(),(R()-.5)],2,.4,1.7,[this.blood[0]*1.4+.03,this.blood[1]+.03,this.blood[2]+.03]);}
    };
    for(const e of b.friends)put(e);for(const e of b.foes){if(!(e.delay>0))put(e);else if(e.dig&&e.delay<.2&&dt>0&&R()<.35){const w=this.lane.w(e.s,e.u,.1);X.smoke(w,[(R()-.5)*2,1.2+R(),(R()-.5)*2],.9,.3,1.1,this.dirt);if(R()<.25)this.throw('clod',w,1,2.5);}}
    for(const q of b.tunnels)if(dt>0&&R()<.6){const a=R()*6.28,r=R()*1.7,w=this.lane.w(q.s+Math.cos(a)*r,q.u+Math.sin(a)*r,.1);X.smoke(w,[(R()-.5),1+R()*2,(R()-.5)],1.1,.4,1.3,this.dirt);if(R()<.35)this.throw('clod',w,1,3.5);this.shake=Math.max(this.shake,.05);}
    for(const m of b.shots)if(m.fx==='missile'&&m.k>=0){const at=k=>{const s=m.s0+(m.s1-m.s0)*k,u=m.u0+(m.u1-m.u0)*k+Math.sin(3.14*k)*m.w,w=this.lane.w(s,u),y1=m.t.fly?FLY:.7;w[1]+=m.h0+(y1-m.h0)*k+Math.sin(3.14*Math.pow(k,.75))*m.up;return w;};const w=at(m.k),q=at(Math.min(1,m.k+.03)),dx=q[0]-w[0],dy=q[1]-w[1],dz=q[2]-w[2],L=Math.hypot(dx,dz);
      this.pool.rocket.put(w[0],w[1],w[2],Math.atan2(dx,dz),1,[0,0,0,1],[0,0,1,1],-Math.atan2(dy,L),0);if(dt>0){X.glow(w,[0,0,0],.12,.42,.1,WARM,2);X.smoke(w,[(R()-.5)*.4,.2,(R()-.5)*.4],.9,.13,.5,[.44,.42,.4]);}}
    this.debris(dt||0);
    for(const p of b.pods){const k=p.t/1.5,w=this.lane.w(p.s,p.u),h=k*46;this.pool.pod.put(w[0]+k*9,w[1]+h,w[2]-k*6,0,1.25,[0,0,0,1],[0,0,1,1],.1,-.18);if(dt>0){X.glow([w[0]+k*9,w[1]+h+1,w[2]-k*6],[0,3,0],.3,1.2,.2,WARM,2);X.smoke([w[0]+k*9,w[1]+h+2,w[2]-k*6],[0,2,0],1.4,.5,1.7,[.26,.24,.22]);}}
    if(this.beamP){const q=this.beamP;q.t-=dt;const k=Math.max(0,q.t/2.6);if(dt>0){const y=q.p[1]+k*k*50;X.glow([q.p[0],y,q.p[2]],[0,-6,0],.2,1.6,.5,WARM,1.8);X.smoke([q.p[0]+(R()-.5)*2,y+1,q.p[2]+(R()-.5)*2],[(R()-.5)*2,1,(R()-.5)*2],1.8,.7,2.4,[.3,.27,.24]);if(k<.4){const a=R()*6.28;X.smoke([q.p[0],q.p[1]+.2,q.p[2]],[Math.cos(a)*9,.5,Math.sin(a)*9],1.3,.6,2.2,DUST);}}this.pool.relay.put(q.p[0],q.p[1]+k*k*50,q.p[2],0,1,[0,0,0,1],[0,0,1,1]);if(q.t<=0)this.beamP=null;}
    // ground markers
    for(const p of b.pads)if(b.canPad(p)){const w=this.lane.w(p.s,p.u,.12),s=this.sel===p?1:0,af=p.ore?1:.75;this.pool[p.ore?(p.ore==='flux'?'oreF':'oreA'):'pad'].put(w[0],w[1]-.1,w[2],p.id*1.3,1,[0,s*.35,0,1],[0,0,1,1]);this.marks.mark([w[0],w[1]+.3,w[2]],1.75,1.75,p.ore==='flux'?VIO:US,(s?.75:.2)*af,p.ore?3:0,s?.6:.1,p.id);}
    const e=this.sel;if(e&&e.hp>0){const w=this.lane.w(e.s,e.u,.14);if(e.range)this.marks.mark(w,e.range,e.range,e.kind==='aegis'?GRN:US,.45,1);const a=e.kind==='pyre';if(a)this.marks.mark(w,1.7,1.7,WARM,.4,1);}
    else if(e&&e.ghost){const w=this.lane.w(e.s,e.u,.14);this.marks.mark(w,e.ghost,e.ghost,US,.5,1);}
    if(b.stance!=='way'){const g=b.goalPt(),w=this.lane.w(g.s,g.u,.13);this.marks.mark(w,g.u?5:8.6,1.1,b.stance==='advance'?WARM:US,b.stance==='advance'?.4:.2,2,1);}
    // selected squad, and a standard planted at every waypoint
    if(e&&e.cls==='troop')for(const o of b.squadOf(e)){const w=this.lane.w(o.s,o.u,.16);this.marks.mark(w,o.r*1.7+.35,o.r*1.7+.35,US,1,1);}
    {const seen=new Set();const fl=(q,k)=>{if(!q||seen.has(q))return;seen.add(q);const w=this.lane.w(q.s,q.u);this.pool.flag.put(w[0],w[1],w[2],.2,1.15,[0,0,0,1],[0,0,3,1]);this.marks.mark([w[0],w[1]+.18,w[2]],1.9,1.9,US,k,3,.5,3);};fl(b.way,.9);for(const o of b.friends)if(o.way)fl(o.way,e&&e.sq===o.sq?1:.55);if(this.wayAt)fl(this.wayAt,1);}
    if(this.picks)for(const q of this.picks){const w=this.lane.w(q.s,q.u,.2),a=q===this.pickOn;this.marks.mark(w,4.6,4.6,a?HOT:US,a?1:.4,a?3:1,a?.9:.1,a?4:0);}
    this.aids=this.aids.filter(q=>{q.t-=(dt||0);const k=Math.max(0,q.t),w=this.at(q.e,3);this.pool.pod.put(w[0]+k*7,w[1]+k*38,w[2]-k*5,0,1,[0,0,0,1],[0,0,1,1],.1,-.18);if(dt>0)X.glow([w[0]+k*7,w[1]+k*38+1,w[2]-k*5],[0,3,0],.3,1,.2,WARM,2);if(q.t>0)return true;X.burst(w,16,6,PALE,2.2,1,.07);for(let i=0;i<8;i++)X.glow([w[0]+(R()-.5)*3,w[1]-1+R(),w[2]+(R()-.5)*4],[0,1.5,0],.9,.2,.05,GRN,1.6);X.wave(this.at(q.e),5,.6,DUST,1.4);sfx('upgrade',.8);return false;});
    if(this.aimAt){const w=this.lane.w(this.aimAt.s,this.aimAt.u,.15);this.marks.mark(w,5.8,5.8,HOT,1,1);}
    for(const k in this.pool)this.pool[k].end();this.marks.end();
    // ash on the wind, embers off the wrecks
    if(dt>0){this.dust-=dt;if(this.dust<0){this.dust=.045;const q=this.f.s-8+R()*46,u=(R()-.5)*30;if(!reduced)X.glow(this.lane.w(q,u,1+R()*5),[1.6+R(),-.25,(R()-.5)],3.5,.045,.035,R()<.2?HOT:[.5,.46,.42],R()<.2?1.2:.45);
      if(this.wrecks&&R()<.7){const w=this.wrecks[R()*this.wrecks.length|0];if(Math.abs(-w[2]-this.f.s)<40){X.smoke([w[0]+(R()-.5),w[1],w[2]+(R()-.5)],[.8+R()*.6,2.2,(R()-.5)*.4],3.2,.5,2.6,SOOT);X.glow([w[0]+(R()-.5),w[1]-.3,w[2]+(R()-.5)],[.2,1.4,0],.6,.5,.12,HOT,1);}}
      if(R()<.25){const w=this.lane.w(this.f.s-10+R()*50,(R()-.5)*34,.4);X.smoke(w,[1.3,.12,0],5,2.2,5.5,this.haze||(this.haze=lin(this.b.planet.pal.fog).multiplyScalar(.55).toArray()));}}}
    X.step(dt);
  }
  render(dt){this.eng.render(this.scene,this.cam,dt);}
  dispose(){this.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){o.material.dispose();}if(o.dispose&&o.isInstancedMesh)o.dispose();});this.scene.environment?.free();this.sun.shadow.dispose();}
}
