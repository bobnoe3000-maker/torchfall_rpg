/* The non-combat 3D: home base diorama and the star map (also the title backdrop). */
import {T,clock,lin,envFrom,noiseTex} from './engine.js';
import {Lane,terrain,sky,makeRng} from './terrain.js';
import {Fx} from './fx.js';
import {kitMat} from './build.js';
import * as M from './models.js';
import {PLANETS} from '../data/data.js';
import {reduced} from './battleview.js';
const SPOT={hq:[0,0,0,1],barracks:[-8.6,3.4,.5,.95],foundry:[8.6,3.2,-.5,.95],lab:[-7.6,-7.6,.4,.98],refinery:[7.8,-7.8,-.3,.95],starport:[0,12.2,0,.95]};
export class BaseView{
  constructor(eng,planet){
    this.eng=eng;const S=this.scene=new T.Scene(),pal=planet.pal;this.lane=new Lane(5,40);this.lane.cx=()=>0;
    const h0=this.lane.h.bind(this.lane);this.lane.h=(s,u)=>{const d=Math.hypot(s-3,u*1.05);const k=Math.min(1,Math.max(0,(d-17.5)/6));return (1-k)*0+k*(1.6+this.lane.n(u*.6,s*.6)*2.6+(d-20)*.32);};
    S.fog=new T.Fog(lin(pal.fog),50,130);S.environment=envFrom(eng,pal.sky,pal.fog,pal.rock);S.environmentIntensity=.7;
    this.ter=terrain(this.lane,pal,planet.glow,{lava:0});this.ter.u.front.value=999;S.add(this.ter.mesh);this.sky=sky(pal,{planet:planet.p.atm,dir:[-.32,.22,-.9],size:.22});S.add(this.sky.mesh);
    S.add(new T.HemisphereLight(lin(pal.amb),lin(pal.rock),1.25));const sun=new T.DirectionalLight(lin(pal.sun),4.3);sun.position.set(24,34,-16);sun.castShadow=true;sun.shadow.mapSize.set(eng.shadow,eng.shadow);sun.shadow.normalBias=.05;sun.shadow.bias=-.0006;const c=sun.shadow.camera;c.left=c.bottom=-28;c.right=c.top=28;c.far=110;S.add(sun);this.sun=sun;
    this.mat=kitMat(pal.sun,{rk:.1});this.mp=kitMat(pal.sky,{rk:.06,rough:.9,env:.4});
    const deck=new T.Mesh(new T.CylinderGeometry(15.6,16.4,.36,48),new T.MeshStandardMaterial({color:lin('#5f5a51'),roughness:.88,metalness:.05}));deck.position.set(0,-.02,-2.2);deck.receiveShadow=true;S.add(deck);
    const nz=noiseTex();deck.material.onBeforeCompile=s=>{s.uniforms.nz={value:nz};s.uniforms.t=this.ter.u.t;s.vertexShader='varying vec3 q;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nq=position;');s.fragmentShader='varying vec3 q;uniform sampler2D nz;uniform float t;\n'+s.fragmentShader.replace('#include <color_fragment>',`vec2 g=abs(fract(q.xz*.42)-.5);float ln=smoothstep(.47,.495,max(g.x,g.y));float n=texture2D(nz,q.xz*.06).g;float n2=texture2D(nz,q.xz*.31).g,ck=texture2D(nz,q.xz*.13).b,rr=length(q.xz),an=atan(q.z,q.x);diffuseColor.rgb*=(.35+n*.75+n2*.35)*(1.-ln*.7)*mix(.5,1.,smoothstep(.0,.05,ck));float hz=smoothstep(.34,.28,abs(rr-14.7))*smoothstep(.3,.45,n2);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.03),vec3(.34,.2,.035),step(.5,fract(an*14.))),hz*.85);float oil=smoothstep(.62,.72,n);diffuseColor.rgb*=1.-oil*.5;`);};
    this.spots={};for(const k in SPOT){const [x,z,ry,sc]=SPOT[k],m=this.mesh(M.BASE[k](),this.mat);m.position.set(x,.16,z-2.2);m.rotation.y=ry;m.scale.setScalar(sc);this.spots[k]={m,h:{hq:13,barracks:6.6,foundry:6.4,lab:7,refinery:7,starport:5.4}[k]};}
    this.ship=this.mesh(M.BASE.ship(),this.mat);this.haul=[0,1,2].map(()=>this.mesh(M.TROOP.hauler(),this.mat));this.guards=[...Array(8)].map(()=>this.mesh(M.TROOP.rifle(),this.mat));this.jet=this.mesh(M.TROOP.valkyrie(),this.mat);
    const r=makeRng(9),PR=M.PROPS[planet.flora](pal).map(f=>f());M.WORKS.forEach((f,i)=>{const g=f(),n=[10,8,12,4,0][i];for(let j=0;j<n;j++){const a=(j+.5*(i%2))/n*6.283+i*.2,d=[13.6,17.6,16.7,12.6][i],m=this.mesh(g,this.mat);m.position.set(Math.sin(a)*d,i===1||i===2?0:.16,Math.cos(a)*d-2.2);m.rotation.y=i===3?0:a;}});for(let i=0;i<54;i++){const a=r()*6.28,d=20+r()*18,m=this.mesh(PR[i%3],this.mp),x=Math.sin(a)*d,z=Math.cos(a)*d-3;m.position.set(x,this.lane.h(-z,x)-.2,z);m.rotation.y=r()*6;m.scale.setScalar(.8+r()*1.8);}
    this.fx=new Fx(S);this.cam=new T.PerspectiveCamera(44,1,.5,600);this.yaw=.0;this.ty=0;this.v=new T.Vector3();this.resize();this.k=1;
  }
  mesh(g,m){const o=new T.Mesh(g,m.m);o.customDepthMaterial=m.dm;o.castShadow=o.receiveShadow=true;this.scene.add(o);return o;}
  resize(){const w=this.eng.w,h=this.eng.h;this.land=w>h;this.cam.aspect=w/h;this.cam.fov=this.land?34:46;this.cam.updateProjectionMatrix();}
  pan(dx){this.ty+=dx*.005;}
  frame(dt){
    const t=clock.t;this.k=Math.max(0,this.k-dt*.7);const e=this.k*this.k;this.yaw+=(this.ty-this.yaw)*(1-Math.exp(-dt*6));const y=this.yaw+(reduced?0:Math.sin(t*.09)*.14)+e*.8,p=(this.land?.44:.55)-e*.2,d=(this.land?50:70)*(1-e*.25);
    const cx=this.land?0:0,cy=this.land?1.8:1;this.cam.position.set(cx+Math.sin(y)*Math.cos(p)*d,cy+Math.sin(p)*d,-2.2+Math.cos(y)*Math.cos(p)*d);this.cam.lookAt(cx,cy,-1.6);
    this.mat.u.t.value=this.mp.u.t.value=t;this.ter.u.t.value=this.sky.u.t.value=t;
    const sp=this.spots.starport.m.position;this.ship.position.set(sp.x,.75+Math.sin(t*.8)*.05,sp.z);this.ship.rotation.y=.6;this.ship.scale.setScalar(.95);
    this.haul.forEach((m,i)=>{const a=t*.13+i*2.094,r=11.9;const x=Math.sin(a)*r,z=Math.cos(a)*r*.98-2.2;m.position.set(x,.16,z);m.rotation.y=a+1.571;m.scale.setScalar(.72);});
    this.guards.forEach((m,i)=>{const q=i%4,x=-5.4+q*.95-(i>3?.3:0),z=6.2-2.2+(i>3?1.1:0)+.6;m.position.set(x-1.2,.16,z);m.rotation.y=.25+Math.sin(t*.5+i)*.12;m.scale.setScalar(.85);});
    {const a=t*.22;this.jet.position.set(Math.sin(a)*21,11+Math.sin(t*.5)*1.2,Math.cos(a)*17-4);this.jet.rotation.set(0,a+1.571,-.3,'YXZ');}
    if(dt>0&&!reduced){if(Math.random()<.35){const f=this.spots.foundry.m;this.v.set(1.75,4,-1+1.7*(Math.random()>.5)).applyMatrix4(f.matrixWorld);this.fx.smoke([this.v.x,this.v.y,this.v.z],[.4,1.6,-.2],3.4,.45,2.2,[.09,.085,.08]);}
      if(Math.random()<.3){const f=this.spots.foundry.m;this.v.set(.6,2.3,1.6).applyMatrix4(f.matrixWorld);this.fx.burst([this.v.x,this.v.y,this.v.z],3,4,[1,.6,.25],2,1,.06);}
      if(Math.random()<.2)this.fx.glow([(Math.random()-.5)*30,Math.random()*6,(Math.random()-.5)*30],[.5,.3,0],3,.045,.035,[.6,.5,.4],.5);}
    this.fx.step(dt);
  }
  label(k){const s=this.spots[k];this.v.set(s.m.position.x,s.h*(this.land?(k==='hq'?1.02:.68):1),s.m.position.z).project(this.cam);return {x:(this.v.x*.5+.5)*this.eng.w,y:(.5-this.v.y*.5)*this.eng.h};}
  ping(k){const p=this.spots[k].m.position;for(let i=0;i<14;i++){const a=i*.449;this.fx.smoke([p.x+Math.cos(a)*2.5,.5,p.z+Math.sin(a)*2.5],[Math.cos(a)*4,1,Math.sin(a)*4],1.4,.7,2,[.34,.29,.24]);}for(let i=0;i<16;i++){const a=i/16*6.28;this.fx.spark([p.x+Math.cos(a)*3,.6,p.z+Math.sin(a)*3],[Math.cos(a)*2,6,Math.sin(a)*2],.7,.08,[1,.6,.25],2.4);}}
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
    const sg=M.BASE.ship();this.ships=[0,1,2,3,4].map(i=>{const m=new T.Mesh(sg,this.mat.m);S.add(m);return m;});this.fx=new Fx(S);
    this.cam=new T.PerspectiveCamera(42,1,.1,900);this.sel=0;this.f=0;this.mode='title';this.tk=1;this.resize();this.spin=0;
  }
  resize(){this.cam.aspect=this.eng.w/this.eng.h;this.land=this.eng.w>this.eng.h;this.cam.fov=this.land?36:44;this.cam.updateProjectionMatrix();this.su.px.value=this.eng.r.getPixelRatio();}
  infect(i,k){this.P[i].u.inf.value=k;}
  frame(dt){
    const t=clock.t;this.f+=(this.sel-this.f)*(1-Math.exp(-dt*3.2));this.tk+=((this.mode==='title'?1:0)-this.tk)*(1-Math.exp(-dt*2.4));const k=this.tk;
    const i=Math.floor(this.f),q=this.f-i,A=this.P[i].G.position,B=this.P[Math.min(this.P.length-1,i+1)].G.position,x=A.x+(B.x-A.x)*q,y=A.y+(B.y-A.y)*q,z=A.z+(B.z-A.z)*q,arc=Math.sin(Math.PI*Math.min(1,q))*(this.sel%1?0:1);
    const L=this.land,d=(L?19:25)+arc*8;
    const px=x+(L?-3.6:0)*(1-k)+k*(L?-7.5:-3.2)+arc*7,py=y+(L?.4:-2.7)*(1-k)+k*(L?2.6:4.3),pz=z+d-k*(L?8.4:12.6);
    this.cam.position.set(px+(reduced?0:Math.sin(t*.13)*.3),py+(reduced?0:Math.cos(t*.17)*.2),pz);this.cam.lookAt(px+k*(L?3.2:1.7),py-(k*(L?.9:1.7)),z-14*k);
    for(const p of this.P){p.m.rotation.y=t*.025+p.i;p.m.rotation.z=.2;p.u.t.value=t;}this.nu.t.value=t;this.mat.u.t.value=t;
    this.ships.forEach((m,j)=>{const a=j===0?0:1,c=((t*.16+j*.2)%1.6);const lx=px+(L?1.4:.35)+(j-2)*.75*(1+a*.2)+Math.sin(t*.5+j)*.05,ly=py-(L?1.3:1.55)-Math.abs(j-2)*.12+Math.sin(t*.7+j*2)*.05,lz=pz-7.5-(2-Math.abs(j-2))*1.2;m.visible=k>.02;m.position.set(lx,ly+(1-k)*-4,lz+(1-k)*3);m.rotation.set(.12,2.75,-.12+Math.sin(t*.6+j)*.04,'YXZ');m.scale.setScalar(j===2?.24:.17);
      if(dt>0&&k>.5){const v=new T.Vector3((Math.random()>.5?1:-1)*.62,1.6,-3.6).applyMatrix4(m.matrixWorld);this.fx.glow([v.x,v.y,v.z],[-.5,.05,1.4],.3,.07,.02,[1,.5,.2],1.6);}});
    this.fx.step(dt);
  }
  render(dt){this.eng.render(this.scene,this.cam,dt);}
}
