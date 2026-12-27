/* Canyon terrain whose surface is infested beyond the front line and clean behind it. */
import {T,noiseTex,lin} from './engine.js';
import {SEC,PASS,forkF} from '../sim/battle.js';
export const makeRng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
export class Lane{ // lane space (s,u) ↔ world space
  constructor(seed,len,fork=[]){const r=makeRng(seed);this.len=len;this.fork=fork;this.a=[r()*6,r()*6,r()*6,r()*6];this.k=2.6+r()*1.6;}
  cx(s){const f=Math.min(1,Math.max(0,(s-6)/24));return f*(Math.sin(s*.052+this.a[0])*this.k+Math.sin(s*.023+this.a[1])*this.k*1.2);}
  n(x,z){const a=this.a;return Math.sin(x*.21+a[2]+Math.sin(z*.17)*1.3)*Math.sin(z*.19+a[3]+Math.sin(x*.13)*1.2);}
  h(s,u){
    const z=-s,x=this.cx(s)+u,au=Math.abs(u),f=forkF(this.fork,s),e=12.2+f*5.6+this.n(x*.7,z*.8)*1.7+Math.sin(z*.33+(u>0?2:0)+this.a[0])*.7;
    const w=Math.min(1,Math.max(0,(au-e)/3.6)),w2=Math.min(1,Math.max(0,(au-e-6)/5));
    const ter=w*w*(3-2*w)*4.6+w2*w2*(3-2*w2)*(5+this.n(x*.3,z*.3)*3.5);
    /* the ridge that splits the lane: steep, broken along the top, tapering at both ends */
    let rg=0;if(f>0){const hw=3.5*f+this.n(x*1.9,z*1.7)*.45*f,k=Math.min(1,Math.max(0,(hw-au)/(1.5*f+.15)));rg=k*k*(3-2*k)*(4.4+this.n(x*2.4,z*1.3)*1.5+Math.sin(z*1.1+this.a[1])*.8)*Math.min(1,f*1.25);}
    return this.n(x*1.6,z*1.6)*.14*(1-w)+rg+ter+w*this.n(x*2.1,z*1.9)*.7+Math.max(0,au-26)*.12;
  }
  w(s,u,y=0){return [this.cx(s)+u,this.h(s,u)+y,-s];}
  inv(x,z){const s=-z;return {s,u:x-this.cx(s)};}
}
export function terrain(lane,pal,glow,opt={}){
  const L=lane.len,z0=-34,z1=L+62,W=46,nx=opt.low?70:104,nz=Math.round((z1-z0)/(opt.low?1.3:.9));
  const g=new T.BufferGeometry(),P=new Float32Array((nx+1)*(nz+1)*3),A=new Float32Array((nx+1)*(nz+1)*3),I=[];
  for(let j=0,k=0;j<=nz;j++)for(let i=0;i<=nx;i++,k++){
    const q=i/nx*2-1,u=Math.sign(q)*Math.pow(Math.abs(q),lane.fork.length?1.25:1.35)*W,s=z0+(z1-z0)*j/nz;
    P[k*3]=lane.cx(s)+u;P[k*3+1]=lane.h(s,u);P[k*3+2]=-s;A[k*3]=s;A[k*3+1]=u;A[k*3+2]=forkF(lane.fork,s);
    if(i<nx&&j<nz){const a=k,b=k+1,c=k+nx+1,d=c+1;I.push(a,b,c,b,d,c);}
  }
  g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aL',new T.BufferAttribute(A,3));g.setIndex(I);g.computeVertexNormals();
  const u={t:{value:0},front:{value:0},th:{value:[new T.Vector3(),new T.Vector3()]},nz:{value:noiseTex()},cLow:{value:lin(pal.low)},cHigh:{value:lin(pal.high)},cRock:{value:lin(pal.rock)},cStr:{value:lin(pal.strata)},cGlow:{value:lin(glow)},cUs:{value:lin('#ffb050')},cSkin:{value:lin(pal.flesh)},lava:{value:opt.lava||0},over:{value:0}};
  const m=new T.MeshStandardMaterial({roughness:.94,metalness:0});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
    sh.vertexShader='attribute vec3 aL;varying vec3 vL;varying vec3 vW,vN2;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvL=aL;vW=position;vN2=normal;');
    sh.fragmentShader=`varying vec3 vL;varying vec3 vW,vN2;uniform vec3 th[2];uniform float t,front,lava,over;uniform sampler2D nz;uniform vec3 cLow,cHigh,cRock,cStr,cGlow,cUs,cSkin;vec3 gEm;float gBx,gCord;\n`+sh.fragmentShader
      .replace('#include <color_fragment>',`
      vec4 n1=texture2D(nz,vW.xz*.0105),n2=texture2D(nz,vW.xz*.047+.3),n3=texture2D(nz,vW.xz*.19);
      vec3 ns=normalize(vN2);float sl=smoothstep(.12,.42,1.-ns.y+(n2.g-.5)*.12);
      vec4 w1=texture2D(nz,vec2(vW.z*.05,vW.y*.09)),w2=texture2D(nz,vec2(vW.x*.05,vW.y*.09));vec4 wl=mix(w1,w2,step(.7,abs(ns.z)));
      float band=smoothstep(.35,.65,sin(vW.y*2.3+n2.r*5.)*.5+.5);
      vec4 n4=texture2D(nz,vW.xz*.41);vec3 flo=mix(cLow,cHigh,smoothstep(.3,.75,n1.r*.55+n2.g*.45)*.7)*(.62+n3.g*.42+n4.g*.3);flo*=mix(.74,1.,smoothstep(.0,.13,n2.b+n4.g*.05));flo*=mix(.86,1.,smoothstep(.02,.16,n4.b));
      vec3 rok=mix(cRock,cStr,band*.75)*(.5+wl.g*.95);
      vec3 col=mix(flo,rok,sl);col*=mix(.78,1.08,smoothstep(-.3,1.2,vW.y+n2.r));
      float ru=vL.y-sign(vL.y)*${PASS.toFixed(2)}*vL.z,au=abs(ru),sd=vL.x-front;
      float inf=smoothstep(-2.5,2.5,sd+(n1.g-.5)*13.+(n2.r-.5)*7.);
      for(int i=0;i<2;i++)inf=max(inf,th[i].z*smoothstep(12.,8.5,abs(vL.x-th[i].x)+(n1.g-.5)*5.)*smoothstep(-.5,1.5,vL.y*th[i].y+(n2.r-.5)*2.)); // the pass you left standing
      float us=(1.-inf)*(1.-sl);float hold=us*step(1.,vL.x);
      // our road: churned mud with rockcrete slabs laid as the front moves
      float mud=smoothstep(4.6,3.,au+(n2.g-.5)*2.2)*(1.-sl);col=mix(col,col*vec3(.55,.5,.46),mud*.75);
      float rut=smoothstep(.55,.1,abs(abs(au-.1)-1.75)+(n3.g-.5)*.25);col*=1.-rut*mud*(.28+.22*step(.5,fract(vL.x*2.2)));
      vec2 sb=vec2(fract(vL.x/2.6),fract((ru+3.3)/2.2));float jn=smoothstep(.035,.0,min(min(sb.x,1.-sb.x)*1.2,min(sb.y,1.-sb.y)));float hs=fract(sin(dot(floor(vec2(vL.x/2.6,(ru+3.3)/2.2)),vec2(12.99,78.23)))*4375.5);
      float slab=hold*step(au,3.3)*smoothstep(.46,.56,hs*.1+n2.g*.62+n3.g*.34+n4.g*.1-.12*smoothstep(1.8,3.3,au));vec3 crete=vec3(.125,.118,.108)*(.55+n3.g*.7+n4.g*.35)*(.82+hs*.35);crete*=1.-jn*.75;crete*=1.-smoothstep(.05,.0,n3.b)*.4*smoothstep(.45,.6,n1.r+n2.g*.3);crete=mix(crete,crete*vec3(.75,.66,.55),smoothstep(.45,.75,n2.r)*.6);crete=mix(crete,crete*vec3(.7,.6,.5),rut*.8);
      col=mix(col,crete,slab*.9);
      float hz=hold*smoothstep(.16,.12,abs(au-3.02))*slab*step(.42,n4.g+n2.g*.3);col=mix(col,vec3(.3,.2,.05),hz*.75*step(.5,fract(vL.x*.9)));
      // craters and old burns
      float cr=smoothstep(.34,.12,n1.a)*(1.-sl);col*=1.-cr*.5*(1.-inf);
      // ground the Thrum own: a living mat of hide and sinew
      float vp=smoothstep(.42,.62,n1.g*.6+n1.r*.5+(n3.g-.5)*.3);float cord=smoothstep(.17,.03,n2.b+(n4.g-.5)*.12)*vp,fine=smoothstep(.14,.02,n3.b);
      float pulse=.5+.5*sin(t*1.3+n1.r*22.-vL.x*.16);
      vec3 skin=mix(cSkin*.32,cSkin*.8,n2.a*.6+n4.g*.35);skin=mix(skin,cSkin*1.25+vec3(.03,.02,.015),cord*.6);skin=mix(skin,skin*.5,fine*(1.-cord)*.7);skin*=.62+n3.g*.5+n4.g*.22;skin*=mix(.8,1.,smoothstep(.0,.2,n4.b));
      col=mix(col,skin,inf*.94*(1.-sl*.35));gCord=cord;
      gEm=cGlow*smoothstep(.05,.0,n2.b)*vp*smoothstep(.45,.75,n1.g+.1)*inf*(1.-sl)*(.05+.22*pulse*pulse);
      float edge=inf*(1.-inf)*4.;col*=1.-edge*.45;
      gEm+=cUs*hold*over*.12*step(.5,fract(vL.x*.25-t))*smoothstep(.2,.1,abs(au-3.02));
      gEm+=vec3(1.,.24,.03)*lava*smoothstep(.07,.0,n1.b)*smoothstep(8.5,11.,abs(vL.y)-vL.z*6.)*(1.-sl)*(.9+sin(t+n1.r*20.)*.35);
      diffuseColor.rgb=col;gBx=inf;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.56+.22*(1.-gCord),gBx);')
      .replace('#include <normal_fragment_maps>',`{float e=.35,k=.047;vec2 q=vW.xz*k+.3;float h0=n2.g,hx=texture2D(nz,q+vec2(e*k,0.)).g,hz=texture2D(nz,q+vec2(0.,e*k)).g;float g0=n3.g,gx=texture2D(nz,(vW.xz+vec2(.12,0.))*.19).g,gz=texture2D(nz,(vW.xz+vec2(0.,.12))*.19).g;
        float c0=smoothstep(.3,.0,n2.b),cx=smoothstep(.3,.0,texture2D(nz,q+vec2(e*k*.6,0.)).b),cz=smoothstep(.3,.0,texture2D(nz,q+vec2(0.,e*k*.6)).b);vec3 b=vec3((h0-hx)*2.4+(g0-gx)*1.3,0.,(h0-hz)*2.4+(g0-gz)*1.3)*(1.+sl)+vec3(c0-cx,0.,c0-cz)*gBx*(.35+gCord);normal=normalize(normal+(viewMatrix*vec4(b,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gEm;');
  };
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.frustumCulled=false;return {mesh,u};
}
export function sky(pal,opt={}){
  const u={a:{value:lin(pal.zen)},b:{value:lin(pal.sky)},c:{value:lin(pal.fog)},t:{value:0},st:{value:opt.stars??.6},p1:{value:lin(opt.planet||pal.flora)},pd:{value:new T.Vector3(...(opt.dir||[-.45,.34,-.82])).normalize()},pr:{value:opt.size??.2},nz:{value:noiseTex()},sun:{value:new T.Vector3(...(opt.sun||[.5,.5,-.6])).normalize()}};
  const m=new T.Mesh(new T.SphereGeometry(420,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:u,
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 d;uniform vec3 a,b,c,p1,pd,sun;uniform float t,st,pr;uniform sampler2D nz;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    void main(){vec3 n=normalize(d);float y=n.y;vec3 k=mix(c,b,smoothstep(-.02,.13,y));k=mix(k,a,smoothstep(.08,.6,y));
    vec2 q=n.xz/(abs(n.y)+.25);float cl=texture2D(nz,q*.12+t*.0016).r*texture2D(nz,q*.31-t*.002).g;k=mix(k,k*.45,smoothstep(.16,.4,cl)*smoothstep(0.,.2,y));
    vec3 g=floor(n*170.);float s=step(.9972,h(g))*smoothstep(.1,.5,y)*st*.4;k+=vec3(s)*(1.2+h(g+3.)*3.);
    k+=vec3(1.,.86,.7)*pow(max(0.,dot(n,sun)),220.)*1.6;k+=b*pow(max(0.,dot(n,sun)),7.)*.4;
    float cs=dot(n,pd);float R=cos(pr);if(pr>0.){float r=acos(clamp(cs,-1.,1.))/pr;if(r<1.){vec3 rt=normalize(cross(vec3(0.,1.,0.),pd)),up=cross(pd,rt);vec3 sn=vec3(dot(n,rt),dot(n,up),0.)/sin(pr);sn.z=sqrt(max(0.,1.-dot(sn.xy,sn.xy)));float li=max(0.,dot(sn,normalize(vec3(.7,.5,.35))));float tx=texture2D(nz,vec2(sn.x*.3,sn.y*1.1)*.5+.2).r;vec3 pc=p1*(.3+tx)*li*1.15+p1*pow(1.-sn.z,3.)*li*.4;k=mix(pc+k*.35,k,smoothstep(.985,1.,r));}
      else k+=p1*exp(-(r-1.)*22.)*.08;}
    gl_FragColor=vec4(k,1.);}`}));
  m.frustumCulled=false;m.renderOrder=-10;return {mesh:m,u};
}
export {SEC};
