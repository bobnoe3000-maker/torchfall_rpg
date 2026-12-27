/* The non-combat 3D: home base diorama and the star map (also the title backdrop). */
import {T,clock,lin,envFrom,noiseTex} from './engine.js';
import {makeRng} from './terrain.js';
import {Fx} from './fx.js';
import {kitMat} from './build.js';
import * as M from './models.js';
import {PLANETS} from '../data/data.js';
import {reduced} from './battleview.js';
/* where each module sits on the hull, and how the camera frames it: [x,y,z, yaw,pitch,dist, lookUp] */
const MOD={hq:[0,1.9,17.4,.62,.36,31,4.2],barracks:[-3.25,1,-.4,-.62,.66,21,1.2],foundry:[3.25,1,8.2,.72,.56,21,1.6],lab:[3.25,1,-.4,.66,.52,22,2],refinery:[-3.25,1,8.2,-.72,.54,22,2],starport:[0,1.25,-11.6,-.5,.62,26,1]};
/* the whole starship as one group */
export function starship(mat){const G=new T.Group();const add=(g,p)=>{const m=new T.Mesh(g,mat.m);m.customDepthMaterial=mat.dm;m.castShadow=m.receiveShadow=true;m.position.set(...p);G.add(m);return m;};add(M.BASE.hull(),[0,0,0]);const mods={};for(const k in MOD)mods[k]=add(M.BASE[k](),MOD[k].slice(0,3));
  // drive plumes
  G.u={t:{value:0},k:{value:1}};const pm=new T.ShaderMaterial({uniforms:G.u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexShader:'varying vec3 o,n,e;void main(){o=position;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 o,n,e;uniform float t,k;void main(){float q=o.y+.5,f=abs(dot(normalize(n),normalize(e)));float a=pow(max(0.,1.-q),2.2)*pow(f,1.8)*(.85+.15*sin(t*31.+q*20.));gl_FragColor=vec4(mix(vec3(1.,.36,.1),vec3(1.,.8,.55),pow(max(0.,1.-q),4.)*f)*a*k*1.5,1.);}'});
  for(const [x,y,r] of [[0,-.8,2.3],[4.9,-.2,1.75],[-4.9,-.2,1.75],[2.5,-3.4,1.1],[-2.5,-3.4,1.1]]){const L=r*6,m=new T.Mesh(new T.CylinderGeometry(r*.25,r*.82,1,24,1,true),pm);m.scale.y=L;m.rotation.x=1.571;m.position.set(x,y,32.4+L/2);G.add(m);}
  return {G,mods};}
/* orbit seen from the ship: planet, haze, stars, all in one ray-traced backdrop */
const ORB=`varying vec3 d;uniform vec3 a,b,c,g,atm,L;uniform float t,lava,bd,sd;uniform sampler2D nz;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(d),C=vec3(0.,-985.,0.),oc=cameraPosition-C;float R=900.,q=dot(oc,n),e=dot(oc,oc)-R*R,D=q*q-e;vec3 k;
if(D>0.&&q<0.){float s=-q-sqrt(D);vec3 N=(oc+n*s)/R;vec2 u=N.xz/N.y*1.5+vec2(sd*.37,t*.0035+sd*.11);
  vec4 w=texture2D(nz,u*.55);vec2 v=u+(w.rg-.5)*.34;vec4 n1=texture2D(nz,v),n2=texture2D(nz,v*2.9+.3),n3=texture2D(nz,v*8.3),n4=texture2D(nz,v*23.);
  float f=n1.r*.55+n2.r*.3+n3.g*.15,dt=n2.g*.45+n3.g*.35+n4.g*.3;f=mix(f,.5+.5*sin(v.y*9.+n1.r*7.+n2.g*2.),bd*.6);
  k=mix(a,b,smoothstep(.36,.62,f));k=mix(k,c,smoothstep(.56,.40,dt)*.7);
  float rl=(texture2D(nz,v*2.9+.3+L.xz*.012).g-n2.g)*2.2+(texture2D(nz,v*8.3+L.xz*.02).g-n3.g)*1.5;float day=smoothstep(-.05,.75,dot(N,L)*1.35);k*=(.55+dt*.75)*(1.+clamp(rl,-.6,.8));k*=day*1.05;
  k+=vec3(1.,.3,.06)*lava*smoothstep(.09,.0,n2.b)*smoothstep(.4,.6,n1.g)*.9;
  float inf=smoothstep(.50,.62,w.g*.6+n1.g*.5);k=mix(k,k*.35+g*.02,inf*.75);k+=g*smoothstep(.10,.0,n3.b)*inf*(.09+.1*sin(t*1.2+n1.r*20.));
  vec2 cu=u*1.15+vec2(t*.0016,.4);cu+=(texture2D(nz,cu*.8).rg-.5)*.3;float cl=texture2D(nz,cu).r*.6+texture2D(nz,cu*3.1).g*.3+texture2D(nz,cu*9.).g*.16;vec2 cs=cu+L.xz*.014;float sh=texture2D(nz,cs).r*.6+texture2D(nz,cs*3.1).g*.3+.08;
  k*=1.-smoothstep(.57,.74,sh)*.55;float cm=smoothstep(.58,.80,cl);k=mix(k,vec3(.95,.93,.9)*(.3+.75*day)*(.62+cl*.6),cm*mix(.72,.35,lava));
  float fr=pow(1.-max(0.,-dot(N,n)),3.5);k=mix(k,atm*(.35+.9*day),clamp(fr*1.15,0.,.92));}
else{vec3 s3=floor(n*230.);float s=step(.9965,h(s3));k=vec3(s)*(.12+pow(h(s3+3.),6.)*2.2)*mix(vec3(1.,.8,.6),vec3(.7,.85,1.),h(s3+7.));float x=texture2D(nz,n.xz*.7).r*texture2D(nz,n.xy*1.3+.4).g;k+=mix(vec3(.05,.03,.025),vec3(.03,.04,.05),n.x*.5+.5)*smoothstep(.12,.5,x)*1.3+.004;
  float H=sqrt(max(0.,dot(oc,oc)-q*q))-R;if(q<0.)k+=atm*(exp(-H/9.)*1.1+exp(-H/2.2)*.9)*(.35+.65*smoothstep(-.4,.6,dot(n,L)));}
gl_FragColor=vec4(k,1.);}`;
export class BaseView{
  constructor(eng,planet){
    this.eng=eng;const S=this.scene=new T.Scene(),pal=planet.pal,p=planet.p;this.sunD=new T.Vector3(-.62,.62,-.48).normalize();
    this.ou={a:{value:lin(p.a)},b:{value:lin(p.b)},c:{value:lin(p.c)},g:{value:lin(planet.glow)},atm:{value:lin(p.atm)},L:{value:this.sunD},t:{value:0},lava:{value:p.lava||0},bd:{value:p.bands},sd:{value:p.seed},nz:{value:noiseTex()}};
    const sk=new T.Mesh(new T.SphereGeometry(500,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:this.ou,vertexShader:'varying vec3 d;void main(){d=position;vec4 q=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=q.xyww;}',fragmentShader:ORB}));sk.frustumCulled=false;sk.renderOrder=-10;S.add(sk);
    S.environment=envFrom(eng,'#4a5866','#20262c',p.b);S.environmentIntensity=.85;S.add(new T.HemisphereLight('#8fa6b8',lin(p.b).lerp(lin('#6a6a6a'),.5),1.15));
    const sun=this.sun=new T.DirectionalLight('#ffe6c4',5.4);sun.position.copy(this.sunD).multiplyScalar(90);sun.castShadow=true;sun.shadow.mapSize.set(eng.shadow,eng.shadow);sun.shadow.normalBias=.05;sun.shadow.bias=-.0005;const c=sun.shadow.camera;c.left=-40;c.right=40;c.top=34;c.bottom=-34;c.near=20;c.far=170;S.add(sun);const rim=new T.DirectionalLight(lin(p.atm),1.6);rim.position.set(50,8,40);S.add(rim);
    this.mat=kitMat('#cfe0ee',{rk:.05,panel:2.3});this.mt=kitMat('#cfe0ee',{rk:.05});const H=starship(this.mat);this.ship=H;S.add(H.G);this.spots=H.mods;
    const L=M.TOWER.core(),mk=(g,s)=>{const m=new T.Mesh(g,this.mt.m);m.customDepthMaterial=this.mt.dm;m.castShadow=m.receiveShadow=true;m.scale.setScalar(s);S.add(m);return m;};
    this.docked=[mk(L,.5),mk(L,.5)];this.docked.forEach((m,i)=>m.position.set(0,2.08,-11.6+(i?3.2:-3.2)));this.shuttle=mk(L,.42);
    const rf=M.TROOP.rifle();this.guards=[...Array(12)].map((_,i)=>{const m=mk(rf,.3),q=i%6;m.position.set(i<6?-3.3:3.3,2.05,-15.6+q*1.05);m.rotation.y=i<6?1.57:-1.57;return m;});
    this.esc=[[-34,-9,-26,.62],[31,-13,-44,.62],[44,-20,6,.5]].map(([x,y,z,s])=>{const m=mk(M.BASE.ship(),s*2.2);m.position.set(x,y,z);m.rotation.y=3.1416;m.castShadow=false;m.o=[x,y,z];return m;});
    this.fx=new Fx(S);this.cam=new T.PerspectiveCamera(40,1,2,900);this.v=new T.Vector3();this.ty=0;this.yw=0;this.foc=null;this.inset=[0,0];this.in=[0,0];this.c=null;this.k=1;this.resize();
  }
  resize(){const w=this.eng.w,h=this.eng.h;this.land=w>h;this.cam.aspect=w/h;this.cam.fov=this.land?30:40;this.cam.updateProjectionMatrix();this.eng.aoR=1.8;}
  pan(dx){this.ty+=dx*.005;}
  focus(k){this.foc=k;this.ty=0;}
  frame(dt){
    const t=clock.t,L=this.land,f=this.foc&&MOD[this.foc];this.eng.aoR=f?1.1:2.2;this.k=Math.max(0,this.k-dt*.55);const e=reduced?0:this.k*this.k;
    const W=f?[f[0],f[1]+f[6],f[2],f[3],f[4],f[5]*(L?1.5:1.36)]:[0,0,L?3:1.5,L?-.92:-.4,L?.44:.66,L?98:88];
    if(!this.c)this.c=[...W];const q=1-Math.exp(-dt*4.2);for(let i=0;i<6;i++)this.c[i]+=(W[i]-this.c[i])*q;this.yw+=(this.ty-this.yw)*(1-Math.exp(-dt*6));for(let i=0;i<2;i++)this.in[i]+=(this.inset[i]-this.in[i])*q;
    const [x,y,z,yy,pp,dd]=this.c,a=yy+this.yw+(reduced?0:Math.sin(t*.11)*.07)+e*.7,p=pp+(reduced?0:Math.sin(t*.083)*.02)-e*.18,D=dd*(1-e*.3);
    this.cam.position.set(x+Math.sin(a)*Math.cos(p)*D,y+Math.sin(p)*D,z+Math.cos(a)*Math.cos(p)*D);this.cam.lookAt(x,y,z);const w=this.eng.w,h=this.eng.h;this.cam.setViewOffset(w,h,this.in[0]*w,this.in[1]*h,w,h);
    this.mat.u.t.value=this.mt.u.t.value=t;this.ou.t.value=t;this.ship.G.u.t.value=t;
    this.esc.forEach((m,i)=>{m.position.set(m.o[0]+Math.sin(t*.13+i)*1.2,m.o[1]+Math.sin(t*.21+i*2)*.5,m.o[2]+Math.sin(t*.07+i)*3);m.rotation.z=Math.sin(t*.2+i)*.03;});
    {const c=(t*.045)%1,m=this.shuttle,u=c*2-1;m.position.set(-46*u-4,7-26*u*u-(1-Math.abs(u))*2,-16-30*Math.abs(u)*(u<0?1:.6));m.rotation.set(0,1.75-u*.5,u*.35,'YXZ');if(dt>0){const v=this.v.set(1.1*.78*(Math.random()>.5?1:-1),2.1,4.7).applyMatrix4(m.matrixWorld);this.fx.glow([v.x,v.y,v.z],[0,0,0],.5,.5,.08,[1,.5,.2],1.6);}}
    if(dt>0&&!reduced){if(Math.random()<.35){const v=this.v.set((Math.random()-.5)*3,2.7,.9).applyMatrix4(this.spots.foundry.matrixWorld);this.fx.glow([v.x,v.y,v.z],[(Math.random()-.5)*.6,1.1+Math.random(),(Math.random()-.5)*.6],1.1,.07,.02,[1,.5,.18],2);}
      if(Math.random()<.1){const v=this.v.set(-.8,2.4,2.6).applyMatrix4(this.spots.foundry.matrixWorld);this.fx.burst([v.x,v.y,v.z],5,3,[1,.65,.3],2.2,.6,.05);}
      if(Math.random()<.12){const x=(Math.random()>.5?1:-1)*(5+Math.random()*2);this.fx.smoke([x,1.4,-14+Math.random()*34],[x*.05,1.5,.6],1.6,.15,.9,[.2,.21,.22]);}}
    this.fx.step(dt);
  }
  spot(k){const s=this.spots[k].position;this.v.set(s.x,s.y+2,s.z).project(this.cam);return {x:(this.v.x*.5+.5)*this.eng.w,y:(.5-this.v.y*.5)*this.eng.h};}
  label(k){const s=this.spots[k].position,h={hq:1.5,barracks:5.6,foundry:6.4,lab:5,refinery:5,starport:2.4}[k],ox=k==='hq'?0:(s.x>1?66:s.x<-1?-70:0)*(this.land?.9:1);this.v.set(s.x,s.y+h,s.z).project(this.cam);return {x:(this.v.x*.5+.5)*this.eng.w+ox,y:(.5-this.v.y*.5)*this.eng.h};}
  ping(k){const p=this.spots[k].position;for(let i=0;i<34;i++){const a=i*.61,r=2+Math.random()*1.5;this.fx.spark([p.x+Math.cos(a)*r,p.y+1.5,p.z+Math.sin(a)*r],[Math.cos(a)*2,4+Math.random()*4,Math.sin(a)*2],.8,.06,[1,.65,.3],2.4);}for(let i=0;i<8;i++){const a=i*.785;this.fx.smoke([p.x+Math.cos(a)*2.6,p.y+1.2,p.z+Math.sin(a)*2.6],[Math.cos(a)*2,1,Math.sin(a)*2],1.2,.4,1.4,[.3,.3,.3]);}}
  render(dt){this.eng.render(this.scene,this.cam,dt);}
  dispose(){this.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});this.scene.environment?.free();this.sun.shadow.dispose();}
}
const PV='varying vec3 n,w,o;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
const NO=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=vn(p)*w;p=p*2.07+1.7;w*=.5;}return a;}`;
export class GalaxyView{
  constructor(eng){
    this.eng=eng;const S=this.scene=new T.Scene();this.sun=new T.Vector3(.62,.42,.66).normalize();this.P=[];
    PLANETS.forEach((p,i)=>{
      const u={a:{value:lin(p.p.a)},b:{value:lin(p.p.b)},c:{value:lin(p.p.c)},g:{value:lin(p.glow)},atm:{value:lin(p.p.atm)},sd:{value:p.p.seed},bd:{value:p.p.bands},lava:{value:p.p.lava||0},inf:{value:1},t:{value:0},L:{value:this.sun}};
      const G=new T.Group(),m=new T.Mesh(new T.SphereGeometry(5,72,48),new T.ShaderMaterial({uniforms:u,vertexShader:PV,fragmentShader:`varying vec3 n,w,o;uniform vec3 a,b,c,g,atm,L;uniform float sd,bd,lava,inf,t;${NO}
        void main(){vec3 q=o*.42+sd;vec3 wq=q+vec3(fb(q*1.3),fb(q*1.3+4.),fb(q*1.3+8.))*1.4;float f=fb(wq*1.25),d=fb(wq*3.7+3.);float lat=o.y*.55+f*1.5;float ba=mix(f,.5+.5*sin(lat*3.2+d*1.5),bd);
        vec3 k=mix(a,b,smoothstep(.3,.68,ba));k=mix(k,c,smoothstep(.52,.34,d)*.75*(1.-lava));float e=fb(wq*3.7+3.03+L*.12)-d;k*=1.+e*3.2;
        vec3 N=normalize(n);float nl=dot(N,L),day=smoothstep(-.08,.5,nl);vec3 V=normalize(cameraPosition-w);
        float cl=smoothstep(.5,.72,fb(o*.6+vec3(t*.02,sd*2.,0.)+fb(o*1.1+sd)*.9));k=mix(k,vec3(1.)*mix(.9,.55,lava),cl*.5);
        vec3 col=k*day*mix(1.75,.95,smoothstep(.45,.95,dot(b,vec3(.33))))+k*atm*.045;
        float cr=abs(fb(wq*2.3+9.)-.5);col+=vec3(1.,.3,.05)*lava*smoothstep(.028,.0,cr)*1.5*(1.-cl);
        // the Thrum: glowing lattice, thickest on the night side; where cleared, city lights
        float ms=smoothstep(inf+.06,inf-.06,fb(o*.35+sd*3.)*.9+.05);float vein=smoothstep(.03,.0,abs(fb(wq*3.1+5.)-.5))*(.6+.6*sin(t*1.4+f*18.));
        col=mix(col,col*.4,ms*.55*(1.-day*.6));col=mix(col,g*.1+vec3(.02,.008,.01),ms*smoothstep(.09,.0,abs(fb(wq*3.1+5.)-.5))*.6*(.3+day));col+=g*vein*ms*(.05+.75*(1.-day));
        vec3 ct=floor(o*7.5);float li=step(.72,h3(ct+3.))*step(.42,f)*smoothstep(.45,.1,length(fract(o*7.5)-.5));col+=vec3(1.,.62,.25)*li*(1.-ms)*(1.-day)*1.5;
        float fr=pow(1.-max(0.,dot(N,V)),2.6);col+=atm*fr*(.03+.62*smoothstep(-.2,.5,nl));gl_FragColor=vec4(col,1.);}`}));
      const at=new T.Mesh(new T.SphereGeometry(5.75,48,32),new T.ShaderMaterial({uniforms:u,vertexShader:PV,transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,fragmentShader:'varying vec3 n,w,o;uniform vec3 atm,L;void main(){vec3 V=normalize(cameraPosition-w);float f=max(0.,-dot(normalize(n),V));f=pow(smoothstep(0.,.62,f),3.2);gl_FragColor=vec4(atm*f*(.02+.5*smoothstep(-.45,.55,dot(normalize(n),L))),1.);}'}));
      G.add(m,at);if(i===2){const g=new T.RingGeometry(6.6,10.4,96,1);const r=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:PV,fragmentShader:'varying vec3 n,w,o;uniform vec3 b,L;'+NO+'void main(){float r=length(o.xy);float a=fb(vec3(r*3.2,1.,2.))*smoothstep(6.6,7.1,r)*smoothstep(10.4,9.6,r);a*=.35+.8*smoothstep(.4,.55,vn(vec3(r*7.,4.,4.)));gl_FragColor=vec4(b*.7,a*.85);}'}));r.rotation.set(1.25,.25,0);G.add(r);}
      G.position.set(Math.sin(i*1.35)*7*(i?1:0),Math.cos(i*1.8)*2.2-(i?0:2.2),-i*34);S.add(G);this.P.push({G,m,u,i});
    });
    const N=2600,A=new Float32Array(N*3),C=new Float32Array(N*4),r=makeRng(3);for(let i=0;i<N;i++){const a=r()*6.283,y=(r()-.5)*2,q=Math.sqrt(1-y*y);A.set([Math.cos(a)*q*380,y*380,Math.sin(a)*q*380-70],i*3);const h=r();C.set([.7+h*.3,.8+r()*.1,1-h*.3,.5+r()*r()*r()*5],i*4);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(A,3));g.setAttribute('k',new T.BufferAttribute(C,4));this.su={px:{value:2}};
    S.add(new T.Points(g,new T.ShaderMaterial({uniforms:this.su,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'attribute vec4 k;uniform float px;varying vec3 c;void main(){c=k.rgb*(.4+k.w*.5);gl_PointSize=(1.+k.w*.55)*px;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 c;void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(c*exp(-dot(p,p)*18.),1.);}'})));
    this.nu={t:{value:0},g:{value:lin('#ff2f62')}};const neb=new T.Mesh(new T.SphereGeometry(390,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:this.nu,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;uniform float t;uniform vec3 g;${NO}
      void main(){vec3 n=normalize(d);float f=fb(n*2.6+fb(n*3.+t*.004)*1.5),e=fb(n*6.+2.);float o=smoothstep(.35,-.9,n.z);vec3 k=vec3(.008,.008,.009)+vec3(.05,.062,.06)*smoothstep(.42,.8,f)*(1.-o)*1.3+mix(vec3(.085,.05,.032),vec3(.2,.055,.022),e*e)*smoothstep(.42,.85,f)*o*1.15;gl_FragColor=vec4(k*(.6+e*.8),1.);}`}));neb.renderOrder=-5;S.add(neb);
    this.mat=kitMat('#ffd8a8',{rk:.12});S.environment=envFrom(eng,'#59605e','#2b2a28','#3a2418');const sl=new T.DirectionalLight('#ffe2b8',5);sl.position.copy(this.sun).multiplyScalar(30);S.add(sl,new T.AmbientLight('#8a8478',.9));
    this.mh=kitMat('#ffd8a8',{rk:.06,panel:2.3});this.hero=starship(this.mh).G;this.hero.traverse(o=>{o.castShadow=o.receiveShadow=false;});S.add(this.hero);
    const sg=M.BASE.ship();this.ships=[0,1,2].map(i=>{const m=new T.Mesh(sg,this.mat.m);S.add(m);return m;});this.lander=new T.Mesh(M.TOWER.core(),this.mat.m);this.lander.visible=false;S.add(this.lander);this.la=-1;this.fx=new Fx(S);
    this.cam=new T.PerspectiveCamera(42,1,.1,900);this.sel=0;this.f=0;this.mode='title';this.tk=1;this.resize();this.spin=0;
  }
  resize(){this.cam.aspect=this.eng.w/this.eng.h;this.land=this.eng.w>this.eng.h;this.cam.fov=this.land?36:44;this.cam.updateProjectionMatrix();this.su.px.value=this.eng.r.getPixelRatio();}
  launch(){this.la=0;}
  infect(i,k){this.P[i].u.inf.value=k;}
  frame(dt){
    const t=clock.t;this.f+=(this.sel-this.f)*(1-Math.exp(-dt*3.2));this.tk+=((this.mode==='title'?1:0)-this.tk)*(1-Math.exp(-dt*2.4));const k=this.tk;
    const i=Math.floor(this.f),q=this.f-i,A=this.P[i].G.position,B=this.P[Math.min(this.P.length-1,i+1)].G.position,x=A.x+(B.x-A.x)*q,y=A.y+(B.y-A.y)*q,z=A.z+(B.z-A.z)*q,arc=Math.sin(Math.PI*Math.min(1,q))*(this.sel%1?0:1);
    const L=this.land,d=(L?19:25)+arc*8;
    const px=x+(L?4.4:0)*(1-k)+k*(L?-7.5:-3.2)+arc*7,py=y+(L?.4:-2.7)*(1-k)+k*(L?2.6:4.3),pz=z+d-k*(L?8.4:12.6);
    this.cam.position.set(px+(reduced?0:Math.sin(t*.13)*.3),py+(reduced?0:Math.cos(t*.17)*.2),pz);this.cam.lookAt(px+k*(L?3.2:1.7),py-(k*(L?.9:1.7)),z-14*k);
    for(const p of this.P){p.m.rotation.y=t*.025+p.i;p.m.rotation.z=.2;p.u.t.value=t;}this.nu.t.value=t;this.mat.u.t.value=t;
    this.mh.u.t.value=t;this.hero.u.t.value=t;this.eng.aoR=.5;
    {const m=this.hero,o=L?[1.75,-.35,-5.4]:[.5,-.35,-5.2];m.visible=k>.02;m.position.set(px+o[0]+Math.sin(t*.3)*.02,py+o[1]+Math.sin(t*.43)*.02-(1-k)*4,pz+o[2]+(1-k)*2);m.rotation.set(.34,L?3.85:3.72,-.05+Math.sin(t*.37)*.012,'YXZ');m.scale.setScalar(L?.036:.027);this.hero.u.k.value=.45;}
    this.ships.forEach((m,j)=>{const o=[[-1.9,.5,-15],[3.4,1.1,-19],[-3.4,-.6,-22]][j];m.visible=k>.02;m.position.set(px+o[0]+(L?3.5:0)+Math.sin(t*.4+j)*.06,py+o[1]+Math.sin(t*.6+j*2)*.06-(1-k)*4,pz+o[2]);m.rotation.set(.16,3.1416+.5,.03*Math.sin(t*.5+j),'YXZ');m.scale.setScalar(.15);
      if(dt>0&&k>.5){const v=new T.Vector3((Math.random()>.5?1:-1)*.62,1.6,-3.6).applyMatrix4(m.matrixWorld);this.fx.glow([v.x,v.y,v.z],[0,0,.6],.25,.09,.03,[1,.5,.2],1.4);}});
    // a lander leaving for the surface
    if(this.la>=0){this.la+=dt;const q=Math.min(1,this.la/1.25),e=q*q*(3-2*q),m=this.lander;m.visible=true;const X=this.P[Math.round(this.f)].G.position;m.position.set(px+1.6*(1-e)*(L?2:.7)+(X.x-px)*e*.86,py-1.6*(1-e)+(X.y-py)*e*.86,pz-5+(X.z+3.5-pz+5)*e*.86);m.rotation.set(-.25,.25*(1-e),-.35*(1-e),'YXZ');m.scale.setScalar(.17);
      for(const x of [-.86,.86]){const v=new T.Vector3(x,2.15,4.5).applyMatrix4(m.matrixWorld);this.fx.glow([v.x,v.y,v.z],[0,0,1],.35,.2,.04,[1,.55,.22],2.2);}}
    this.fx.step(dt);
  }
  render(dt){this.eng.render(this.scene,this.cam,dt);}
}
