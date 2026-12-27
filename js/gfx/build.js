/* Hard-surface and organic model kit: parts are merged into one geometry whose
   vertices carry colour, glow, metalness and a tiny rig, so a whole army is a few draw calls. */
import {T,clock,lin,noiseTex} from './engine.js';
/* rig types: 0 fixed · 1 leg (weight = towards foot) · 2 aims · 3 aims + recoils · 4 wing · 5 breathes · 6 spins
   for 0, 2, 3 and 6 the second number gates the part: 2-4 needs that Mk, 10 or 20 needs that specialisation */
const V=(a)=>new T.Vector3(...a);
export function cbox(w,h,d,c=.08,tx=1,tz=1){ // chamfered box, optional taper towards the top
  const P=[],F=[],E=[];c=Math.min(c,w*.45,h*.45,d*.45);
  const X=(i,j,k,f)=>{const t=j>0?tx:1,q=j>0?tz:1;return [i*(w/2*t-(f===0?0:c)),j*(h/2-(f===1?0:c)),k*(d/2*q-(f===2?0:c))];};
  const s=[-1,1];
  for(const a of s){F.push([X(a,-1,-1,0),X(a,1,-1,0),X(a,1,1,0),X(a,-1,1,0)],[X(-1,a,-1,1),X(1,a,-1,1),X(1,a,1,1),X(-1,a,1,1)],[X(-1,-1,a,2),X(1,-1,a,2),X(1,1,a,2),X(-1,1,a,2)]);
    for(const b of s)F.push([X(a,b,-1,0),X(a,b,1,0),X(a,b,1,1),X(a,b,-1,1)],[X(a,-1,b,0),X(a,1,b,0),X(a,1,b,2),X(a,-1,b,2)],[X(-1,a,b,1),X(1,a,b,1),X(1,a,b,2),X(-1,a,b,2)]);}
  for(const i of s)for(const j of s)for(const k of s)F.push([X(i,j,k,0),X(i,j,k,1),X(i,j,k,2)]);
  F.forEach((f,fi)=>{const big=f.length===4&&(fi<3||(fi>=9&&fi<12)),[a,b,q]=f,n=[(b[1]-a[1])*(q[2]-a[2])-(b[2]-a[2])*(q[1]-a[1]),(b[2]-a[2])*(q[0]-a[0])-(b[0]-a[0])*(q[2]-a[2]),(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])];
    const o=n[0]*a[0]+n[1]*a[1]+n[2]*a[2]<0?[...f].reverse():f;for(let i=1;i<o.length-1;i++){P.push(...o[0],...o[i],...o[i+1]);E.push(big?0:1,big?0:1,big?0:1);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('edge',new T.BufferAttribute(new Float32Array(E),1));g.computeVertexNormals();return g;
}
export const cyl=(a,b,h,n=12,open)=>new T.CylinderGeometry(a,b,h,n,1,!!open);
export const ball=(r,d=2)=>new T.IcosahedronGeometry(r,d);
export const ring=(r,t,n=24)=>new T.TorusGeometry(r,t,6,n).rotateX(Math.PI/2);
export function tube(pts,r0,r1,n=7,seg=8,pow=1){ // tapered tentacle / horn through points
  const c=new T.CatmullRomCurve3(pts.map(V)),fr=c.computeFrenetFrames(seg),P=[],N=[],I=[];
  for(let i=0;i<=seg;i++){const q=i/seg,p=c.getPointAt(q),r=r0+(r1-r0)*Math.pow(q,pow);
    for(let j=0;j<=n;j++){const a=j/n*6.2832,x=Math.cos(a),y=Math.sin(a),o=fr.normals[i],b=fr.binormals[i];const v=[o.x*x+b.x*y,o.y*x+b.y*y,o.z*x+b.z*y];P.push(p.x+v[0]*r,p.y+v[1]*r,p.z+v[2]*r);N.push(...v);
      if(i<seg&&j<n){const k=i*(n+1)+j;I.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(P),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(N),3));g.setIndex(I);return g;
}
export class Kit{
  constructor(){this.p=[];this.n=[];this.c=[];this.x=[];this.r=[];}
  /* o: p position, r rotation, s scale, c colour, e glow, m metal, rig [type, phase|minLevel, amp], w weight fn(x,y,z)→0..1 */
  add(g,o={}){
    if(g.index)g=g.toNonIndexed();const m=new T.Matrix4().compose(V(o.p||[0,0,0]),new T.Quaternion().setFromEuler(new T.Euler(...(o.r||[0,0,0]))),V(Array.isArray(o.s)?o.s:[o.s||1,o.s||1,o.s||1]));
    g.applyMatrix4(m);const P=g.attributes.position,N=g.attributes.normal,c=lin(o.c||'#fff'),q=o.rig||[0,0,0],E=g.attributes.edge,lit=(o.e||0)>.8;let y0=1e9,y1=-1e9;for(let i=0;i<P.count;i++){const y=P.getY(i);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);this.p.push(x,y,z);this.n.push(N.getX(i),N.getY(i),N.getZ(i));
      let v=o.v?1+(Math.sin(x*9.1+y*5.3+z*7.7))*o.v:1;if(!lit){v*=.52+.5*(y1-y0>.02?(y-y0)/(y1-y0):1)+.12*Math.max(0,N.getY(i));if(E&&E.getX(i))v=v*1.25+.05;}this.c.push(c.r*v,c.g*v,c.b*v);this.x.push(o.e||0,(o.m??.35)+(E&&E.getX(i)?2:0));this.r.push(q[0],q[1]||0,q[2]||0,o.w?o.w(x,y,z):1);}
    return this;
  }
  mir(g,o){const f=g.clone();this.add(g,o);const p=o.p||[0,0,0],r=o.r||[0,0,0],q=o.rig;this.add(f,{...o,p:[-p[0],p[1],p[2]],r:[r[0],-r[1],-r[2]],rig:q&&q[0]===1?[1,q[1]+Math.PI,q[2]]:q});return this;}
  limb(a,b,ra,rb,o={}){const A=V(a),B=V(b),d=B.clone().sub(A),L=d.length();const g=(o.sq?cbox(ra*2,L,ra*2,ra*.3,rb/ra,rb/ra):new T.CylinderGeometry(rb,ra,L,o.n||7,1));
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));return this.add(g,{...o,p:[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],r:[0,0,0]});}
  geo(s=1){const g=new T.BufferGeometry(),A=(n,a,k)=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),k));A('position',this.p,3);A('normal',this.n,3);A('color',this.c,3);A('aX',this.x,2);A('aRig',this.r,4);if(s!==1)g.scale(s,s,s);return g;}
}
/* material shared by all kit models; `foe` picks chitin or hull response */
const VH=`attribute vec2 aX;attribute vec4 aRig;uniform float t;varying vec2 vX;varying float vHit,vDim;varying vec3 vO,vNO;
#ifdef USE_INSTANCING
attribute vec4 iA,iB;
#endif
`,VB=`#ifndef USE_INSTANCING
vec4 iA=vec4(0.,0.,0.,1.),iB=vec4(0.,0.,3.,1.);
#endif
vX=aX;vO=position;vNO=normal;vHit=iA.y;vDim=iB.w;float rt=aRig.x,wt=aRig.w;
`,RN=`if(rt>1.5&&rt<3.5){float a=iB.x;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));objectNormal.xz=R*objectNormal.xz;}
if(rt>5.5){float a=t*aRig.z+iB.x;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));objectNormal.xz=R*objectNormal.xz;}
`,RP=`if(rt>.5&&rt<1.5){float ph=iA.x+aRig.y;transformed.z+=sin(ph)*aRig.z*wt*iB.y;transformed.y+=max(0.,cos(ph))*aRig.z*.75*wt*iB.y;}
else if(rt>1.5&&rt<3.5){if(rt>2.5)transformed.z-=iA.z*aRig.z;float a=iB.x;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));transformed.xz=R*transformed.xz;}
else if(rt>3.5&&rt<4.5)transformed.y+=sin(t*15.+aRig.y+iA.x)*aRig.z*wt;
else if(rt>4.5&&rt<5.5)transformed+=normal*(.5+.5*sin(t*2.6+aRig.y))*aRig.z*wt;
else if(rt>5.5){float a=t*aRig.z+iB.x;mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));transformed.xz=R*transformed.xz;}
if(rt<.5||(rt>1.5&&rt<3.5)||rt>5.5){float sp=floor(iB.z*.1+.01),lv=iB.z-sp*10.;if(aRig.y>9.5?abs(floor(aRig.y*.1+.01)-sp)>.5:aRig.y>lv+.5)transformed*=0.;}
transformed.y=mix(transformed.y-3.5*(1.-iA.w)*(iA.w<1.?1.:0.),transformed.y,1.);
#ifdef USE_INSTANCING
if(rt<.5||rt>3.5){transformed.y+=iB.y*abs(sin(iA.x))*.05;}
#endif
`;
export function kitMat(rim,o={}){
  const u={t:{value:0},rim:{value:lin(rim)},rk:{value:o.rk??.1},org:{value:o.org||0},nz:{value:noiseTex()},ps:{value:o.panel??.62}};
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:o.rough??.62,metalness:1,envMapIntensity:o.env??1});
  const patch=sh=>{Object.assign(sh.uniforms,u);sh.vertexShader=VH+sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+VB+RN).replace('#include <begin_vertex>','#include <begin_vertex>\n'+RP);};
  m.onBeforeCompile=sh=>{patch(sh);
    sh.fragmentShader='uniform vec3 rim;uniform float rk,t,org,ps;uniform sampler2D nz;varying vec2 vX;varying float vHit,vDim;varying vec3 vO,vNO;float gM,gR,gV=0.,gB=0.;vec2 gQ,gG;float h21(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      {vec3 a=abs(vNO);vec2 q=a.y>a.x&&a.y>a.z?vO.xz:a.x>a.z?vO.zy:vO.xy;vec4 n1=texture2D(nz,q*.17+.13),n2=texture2D(nz,q*.63+.4);float ed=step(1.5,vX.y);gM=vX.y-2.*ed;gR=.5+.5*n1.g;gQ=q;gG=vec2(0.);
      float lit=smoothstep(.3,1.,vX.x);
      if(org<.5){ // painted plate: grime in broad patches, chips down to bare steel
        // riveted panels: staggered rows, each plate a shade of its own
        float fw=max(fwidth(q.x),fwidth(q.y)),pf=(1.-smoothstep(ps*.07,ps*.28,fw))*(1.-lit)*(1.-ed)*step(gM,.7)*step(.05,gM);float rw=floor(q.y/ps),pw=ps*(1.1+h21(vec2(rw,3.))*1.9),qx=q.x+h21(vec2(rw,7.))*pw,cw=floor(qx/pw);vec2 e=vec2(fract(qx/pw)*pw,fract(q.y/ps)*ps);
        float dl=min(min(e.x,pw-e.x),min(e.y,ps-e.y)),lw=max(ps*.028,fw*.75),ln=smoothstep(lw*1.6,lw*.5,dl)*pf,hp=h21(vec2(cw,rw));
        vec2 rv=vec2(min(e.x,pw-e.x),min(e.y,ps-e.y))-ps*.13;float rvt=smoothstep(ps*.05,ps*.03,length(rv))*pf*step(.45,hp);
        vec2 ed2=vec2(e.x<pw*.5?-1.:1.,e.y<ps*.5?-1.:1.)*(min(e.x,pw-e.x)<min(e.y,ps-e.y)?vec2(1.,0.):vec2(0.,1.));gG=ed2*smoothstep(lw*3.6,lw*1.2,dl)*pf*-.6;
        diffuseColor.rgb*=mix(1.,.82+.34*hp,pf)*(1.-ln*.72)*(1.+rvt*.25);gR*=.86+.3*hp;
        float wr=n2.g*.62+n1.g*.45,chip=max(smoothstep(.76,.785,wr)*step(ps,1.)*.9,ed*smoothstep(.46,.58,wr)*(ps>1.?.6:1.))*(1.-lit)*step(gM,.7);diffuseColor.rgb*=mix(.66+n1.r*.5+n2.r*.2,1.,lit);
        diffuseColor.rgb*=1.-.35*smoothstep(ps*.2,0.,dl)*pf*n2.r;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.33,.32),chip*.9);gM=mix(gM,.9,chip);gR=mix(gR,.36,chip);
        float rust=smoothstep(.62,.76,n1.r*.7+n2.g*.35)*(1.-lit);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.36),rust*.5);}
      else{ // three materials by colour: chitin (dark), horn (pale), and membrane (anything faintly lit)
        float lu=dot(diffuseColor.rgb,vec3(.33)),horn=smoothstep(.2,.36,lu)*(1.-step(.05,vX.x)),memb=smoothstep(.08,.16,vX.x)*(1.-lit);
        vec4 st=texture2D(nz,vec2(q.x*1.5,q.y*.32)+.2),fc=texture2D(nz,q*1.35+.1);
        float cell=smoothstep(.03,.2,fc.b),seg=smoothstep(.0,.22,abs(fract(q.y*2.1+n1.g*.5)-.5)*2.);
        vec3 hide=diffuseColor.rgb*(.5+n1.r*.55+n2.g*.35)*mix(.8,1.04,cell)*mix(.72,1.,seg);hide=mix(hide,hide*vec3(1.25,1.02,.8)+.012,smoothstep(.55,.8,n2.r)*.6);
        vec3 hrn=diffuseColor.rgb*(.62+st.g*.6)*mix(.7,1.,smoothstep(.2,.55,n1.g));
        float vn=smoothstep(.16,.02,n2.b);vec3 mem=diffuseColor.rgb*(.5+n1.r*.5)*(1.-vn*.55);
        diffuseColor.rgb=mix(mix(mix(hide,hrn,horn),mem,memb),diffuseColor.rgb,lit*.6);gR=mix(mix(mix(.34,.52,cell),.62,horn),.26,memb);
        vec2 k=vec2(.03,0.);float h0=cell*.32+seg*.5+n2.g*.5;vec4 hx=texture2D(nz,(q+k)*1.35+.1),hy=texture2D(nz,(q+k.yx)*1.35+.1);float sg=smoothstep(.0,.22,abs(fract((q.y+.03)*2.1+n1.g*.5)-.5)*2.);
        gG=clamp(vec2(smoothstep(.03,.2,hx.b)*.32-cell*.32,smoothstep(.03,.2,hy.b)*.32-cell*.32+(sg-seg)*.5)*1.7,-.6,.6)*(1.-lit)*(1.-memb*.7)*(1.-horn*.8);gV=vn*memb;gB=memb;}
      }`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gR*roughness*1.35,.18,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);vec2 qx=dFdx(gQ),qy=dFdy(gQ);vec3 Tq=r1*qx.x+r2*qy.x,Bq=r1*qx.y+r2*qy.y;float iv=inversesqrt(max(max(dot(Tq,Tq),dot(Bq,Bq)),1e-12));if(dot(gG,gG)>1e-5)normal=normalize(normal-(Tq*gG.x+Bq*gG.y)*iv*sign(dot(sx,r1)));}`)
      .replace('#include <emissivemap_fragment>',`float fr=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);float nv=max(0.,dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=vColor.rgb*vX.x*vDim*mix(1.,(.15+2.1*nv*nv*nv)*(1.-gV*.75),gB)+rim*fr*rk+vec3(1.,.5,.22)*vHit*.1;`);};
  m.customProgramCacheKey=()=>'kit';
  const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  dm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);sh.vertexShader=VH+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 objectNormal=normal;\n'+VB+RP);};
  dm.customProgramCacheKey=()=>'kitd';
  return {m,dm,u};
}
/* a pool of one model */
const O=new T.Object3D();
export class Pool{
  constructor(scene,geo,mat,max,shadow=true){
    const g=geo.clone();this.A=new T.InstancedBufferAttribute(new Float32Array(max*4),4);this.B=new T.InstancedBufferAttribute(new Float32Array(max*4),4);this.A.setUsage(T.DynamicDrawUsage);this.B.setUsage(T.DynamicDrawUsage);
    g.setAttribute('iA',this.A);g.setAttribute('iB',this.B);this.m=new T.InstancedMesh(g,mat.m,max);this.m.customDepthMaterial=mat.dm;this.m.castShadow=shadow;this.m.receiveShadow=true;this.m.frustumCulled=false;this.m.count=0;this.n=0;this.max=max;scene.add(this.m);
  }
  begin(){this.n=0;}
  put(x,y,z,yaw,s,a,b,rx=0,rz=0){if(this.n>=this.max)return;O.position.set(x,y,z);O.rotation.set(rx,yaw,rz,'YXZ');O.scale.setScalar(s);O.updateMatrix();this.m.setMatrixAt(this.n,O.matrix);this.A.array.set(a,this.n*4);this.B.array.set(b,this.n*4);this.n++;}
  end(){this.m.count=this.n;this.m.visible=this.n>0;if(this.n){this.m.instanceMatrix.needsUpdate=true;this.A.needsUpdate=true;this.B.needsUpdate=true;}}
}
