/* GPU-driven effects. Everything is written once and animated by the shader. */
import {T,noiseTex} from './engine.js';
const quad=()=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);return g;};
class Ring{ // fixed-size ring buffer of instances
  constructor(n,layout,mat,order){
    this.n=n;this.i=0;this.st=Object.values(layout).reduce((a,b)=>a+b,0);this.lo=1e9;this.hi=-1;
    this.a=new Float32Array(n*this.st).fill(-99);const g=quad();this.b=new T.InstancedInterleavedBuffer(this.a,this.st,1);this.b.setUsage(T.DynamicDrawUsage);
    let o=0;for(const k in layout){g.setAttribute(k,new T.InterleavedBufferAttribute(this.b,layout[k],o));o+=layout[k];}
    g.instanceCount=n;this.mesh=new T.Mesh(g,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=order;
  }
  put(v){const o=this.i*this.st;for(let k=0;k<this.st;k++)this.a[o+k]=v[k];this.lo=Math.min(this.lo,this.i);this.hi=Math.max(this.hi,this.i);this.i=(this.i+1)%this.n;}
  flush(){if(this.hi<0)return;this.b.clearUpdateRanges();this.b.addUpdateRange(this.lo*this.st,(this.hi-this.lo+1)*this.st);this.b.needsUpdate=true;this.lo=1e9;this.hi=-1;}
}
const add={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
const alpha={transparent:true,depthWrite:false,toneMapped:false};
export class Fx{
  constructor(scene){
    this.t=0;const u=this.u={t:{value:0},nz:{value:noiseTex()},gy:{value:-1e6}}; // gy: ground height, so big puffs fade out where they meet it
    const SV=`attribute vec3 aP,aV;attribute vec4 aT,aC;uniform float t;varying vec2 v;varying vec4 c;varying float k,kd,sd,wy,kw,lt;
      void main(){lt=0.;float a=t-aT.x;k=a/aT.y;kd=aC.w;sd=fract(aT.x*7.31+aP.x);v=position.xy;c=vec4(aC.rgb,1.);
      if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float dr=kd>1.5?1.6:kd>.5?1.4:2.6;vec3 p=aP+aV*(1.-exp(-dr*a))/dr;if(kd>1.5)p.y=max(.05,p.y-7.*a*a);else if(kd<.5)p.y-=.6*a*a;
      float s=mix(aT.z,aT.w,kd>.5&&kd<1.5?sqrt(k):k);vec4 m=viewMatrix*vec4(p,1.);
      if(kd>1.5){vec3 w=aV*exp(-dr*a);w.y-=14.*a;vec2 d=(viewMatrix*vec4(w,0.)).xy;float l=length(d)+.001;d/=l;m.xy+=d*position.y*s*(1.+l*.22)+vec2(d.y,-d.x)*position.x*s*.42;}
      else{float r=sd*6.28+a*(sd-.5)*1.5;vec2 o=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy*s;m.xy+=o;p.y+=o.x*viewMatrix[1][0]+o.y*viewMatrix[1][1];lt=(cos(r)*position.y-sin(r)*position.x);}wy=p.y;kw=s;
      gl_Position=projectionMatrix*m;}`;
    const SF=`uniform sampler2D nz;varying vec2 v;varying vec4 c;varying float k,kd,sd,wy,kw,lt;uniform float gy;void main(){float r=dot(v,v);if(r>1.)discard;float a;
      if(kd>1.15&&kd<1.5){ // fire: eats itself away from the edge in, white-hot to soot
        float n=texture2D(nz,v*.26+sd+vec2(0.,-k*.22)).g*.65+texture2D(nz,v*.6+sd*3.-k*.3).g*.45,d=n*1.25-r*.75-k*.62;a=smoothstep(.02,.2,d)*smoothstep(1.,.75,k)*smoothstep(gy,gy+kw*.5+.05,wy);float h=clamp(d*1.7+.42-k*1.05,0.,1.);
        vec3 f=mix(vec3(.05,.042,.036),vec3(1.1,.16,.02),smoothstep(.04,.3,h));f=mix(f,vec3(2.3,.78,.14),smoothstep(.3,.6,h));f=mix(f,vec3(3.4,2.3,1.1),smoothstep(.6,.95,h));gl_FragColor=vec4(f*c.rgb,a*.92);return;}
      if(kd>.5&&kd<1.5){float n=texture2D(nz,v*.22+sd+k*.05).g;a=smoothstep(1.,.1,r+ (n-.5)*1.1)*(1.-k)*(smoothstep(0.,.12,k))*.62*smoothstep(gy,gy+kw*(.7+sd*.9)+.05,wy);gl_FragColor=vec4(c.rgb*(.5+n*.8)*(1.+.42*lt*(1.-r*.4)),a);}
      else{a=kd>1.5?(1.-r)*(1.-r):exp(-r*4.5)-.011;a*=(1.-k)*(1.-k);gl_FragColor=vec4(c.rgb*a*(1.+2.*(1.-r)),a);}}`;
    const L={aP:3,aV:3,aT:4,aC:4};
    this.add=new Ring(2600,L,new T.ShaderMaterial({vertexShader:SV,fragmentShader:SF,uniforms:u,...add}),12);
    this.smk=new Ring(1300,L,new T.ShaderMaterial({vertexShader:SV,fragmentShader:SF,uniforms:u,...alpha}),10);
    /* beams, bolts and shells. mode: 0 beam, 1 bolt, 2 lobbed shell */
    this.beam=new Ring(900,{aA:3,aB:3,aT:4,aC:4},new T.ShaderMaterial({uniforms:u,...add,vertexShader:`attribute vec3 aA,aB;attribute vec4 aT,aC;uniform float t;varying vec2 v;varying vec3 c;varying float k,md;
      vec3 at(float q){vec3 p=mix(aA,aB,q);p.y+=aT.w*4.*q*(1.-q);return p;}
      void main(){k=(t-aT.x)/aT.y;md=aT.z;v=position.xy;c=aC.rgb;if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec3 a=aA,b=aB;if(md>.5){float l=length(aB-aA),q=(md>1.5?1.6:2.6)/max(l,.5);b=at(k);a=at(max(0.,k-q));}
      vec4 x=viewMatrix*vec4(a,1.),y=viewMatrix*vec4(b,1.);vec2 d=y.xy-x.xy;d=d/(length(d)+.0001);vec4 m=mix(x,y,position.y*.5+.5);m.xy+=vec2(d.y,-d.x)*position.x*aC.w+d*position.y*aC.w*.6;gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying vec2 v;varying vec3 c;varying float k,md;void main(){float x=abs(v.x),a=exp(-x*x*5.)-.007,h=exp(-x*x*38.);float f=md<.5?(1.-k)*(1.-k):(.35+.65*smoothstep(-1.,.8,v.y))*smoothstep(1.,.8,abs(v.y));gl_FragColor=vec4((c*a*1.5+vec3(1.)*h*2.2)*f,1.);}`}),13);
    /* flat ground effects. kind: 0 shockwave, 1 scorch, 2 reticle */
    this.gnd=new Ring(260,{aP:3,aT:4,aC:4},new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,
      vertexShader:`attribute vec3 aP;attribute vec4 aT,aC;uniform float t;varying vec2 v;varying vec4 c;varying float k;void main(){k=(t-aT.x)/aT.y;v=position.xy;c=aC;if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float s=c.w<.5?mix(aT.z,aT.w,1.-(1.-k)*(1.-k)*(1.-k)):aT.w;gl_Position=projectionMatrix*viewMatrix*vec4(aP+vec3(position.x,0.,-position.y)*s,1.);}`,
      fragmentShader:`uniform sampler2D nz;varying vec2 v;varying vec4 c;varying float k;void main(){float r=length(v);if(r>1.)discard;
      if(c.w<.5){float n=texture2D(nz,v*.35+k*.1).g;float a=smoothstep(.45,.9,r)*smoothstep(1.,.88,r)*(1.-k)*(1.-k)*(.4+n);gl_FragColor=vec4(c.rgb*a*.5,a*.22);}
      else if(c.w<1.5){float n=texture2D(nz,v*.3+c.xy).g;if(c.w>1.2){float q=smoothstep(.95,.35,r+(n-.5)*1.7)*.86*smoothstep(1.,.7,k);gl_FragColor=vec4(c.rgb*q,q);return;}float a=smoothstep(1.,.2,r+(n-.5)*.9)*.72*smoothstep(1.,.6,k);gl_FragColor=vec4(vec3(1.,.28,.05)*smoothstep(.35,.0,r)*max(0.,1.-k*9.)*2.,a);}
      else{float an=atan(v.y,v.x)+k*2.;float g=smoothstep(.03,.0,abs(r-.94))+smoothstep(.02,.0,abs(r-(1.-k)*.94))*.8+step(.6,abs(sin(an*2.)))*smoothstep(.05,.0,abs(r-.82));gl_FragColor=vec4(c.rgb*g*1.6,0.);}}`}),6);
    for(const k of ['gnd','smk','add','beam'])scene.add(this[k].mesh);
    this.parts=[this.add,this.smk,this.beam,this.gnd];
  }
  glow(p,v,life,s0,s1,c,k=1){this.add.put([p[0],p[1],p[2],v[0],v[1],v[2],this.t,life,s0,s1,c[0]*k,c[1]*k,c[2]*k,0]);}
  spark(p,v,life,s,c,k=2){this.add.put([p[0],p[1],p[2],v[0],v[1],v[2],this.t,life,s,s*.4,c[0]*k,c[1]*k,c[2]*k,2]);}
  smoke(p,v,life,s0,s1,c){this.smk.put([p[0],p[1],p[2],v[0],v[1],v[2],this.t,life,s0,s1,c[0],c[1],c[2],1]);}
  fire(p,v,life,s0,s1,k=1){this.smk.put([p[0],p[1],p[2],v[0],v[1],v[2],this.t,life,s0,s1,k,k,k,1.3]);}
  line(a,b,life,w,c,k=1){this.beam.put([...a,...b,this.t,life,0,0,c[0]*k,c[1]*k,c[2]*k,w]);}
  bolt(a,b,dur,w,c,k=1,arc=0){this.beam.put([...a,...b,this.t,dur,arc?2:1,arc,c[0]*k,c[1]*k,c[2]*k,w]);}
  wave(p,r,life,c,k=1){this.gnd.put([p[0],p[1]+.15,p[2],this.t,life,.2,r,c[0]*k,c[1]*k,c[2]*k,0]);}
  scorch(p,r){this.gnd.put([p[0],p[1]+.07,p[2],this.t,14,0,r,Math.random(),Math.random(),0,1]);}
  gore(p,r,c){this.gnd.put([p[0],p[1]+.06,p[2],this.t,16,0,r,c[0],c[1],c[2],1.4]);}
  aim(p,r,life,c){this.gnd.put([p[0],p[1]+.2,p[2],this.t,life,0,r,c[0],c[1],c[2],2]);}
  splat(p,r,c){for(let i=0;i<3+r*4;i++){const a=Math.random()*6.283,v=r*(1+Math.random()*2.4);this.smoke([p[0]+Math.cos(a)*r*.3,p[1]+Math.random()*r*.4,p[2]+Math.sin(a)*r*.3],[Math.cos(a)*v,Math.random()*v*.8,Math.sin(a)*v],.4+Math.random()*.4,r*.24,r*.62,c);}}
  arc(a,b,c,k,w=.16,life=.16){ // jagged lightning
    const n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])*.9)),L=n>7?7:n;let p=a;
    for(let i=1;i<=L;i++){const q=i/L,j=i===L?0:.55,x=[a[0]+(b[0]-a[0])*q+(Math.random()-.5)*j*2,a[1]+(b[1]-a[1])*q+(Math.random()-.5)*j*2,a[2]+(b[2]-a[2])*q+(Math.random()-.5)*j*2];this.line(p,x,life,w,c,k);p=x;}
  }
  burst(p,n,sp,c,k=2,up=1,s=.13){for(let i=0;i<n;i++){const a=Math.random()*6.283,e=Math.random(),v=sp*(.4+Math.random()*.8);this.spark(p,[Math.cos(a)*v,(.3+e)*v*up,Math.sin(a)*v],.3+Math.random()*.5,s*(.7+Math.random()*.7),c,k);}}
  explode(p,r,hot,cold,smoke){
    const fire=hot[0]>.8&&hot[2]<.4;this.glow(p,[0,0,0],.1,r*1.2,r*1.7,[1,.86,.6],2);this.glow(p,[0,.5,0],.34,r*.7,r*1.3,hot,fire?.8:1.5);
    if(fire)for(let i=0;i<4+r*2.6;i++){const a=Math.random()*6.283,v=r*(.5+Math.random()*1.9);this.fire([p[0]+Math.cos(a)*r*.2,p[1]+Math.random()*r*.3,p[2]+Math.sin(a)*r*.2],[Math.cos(a)*v,(.3+Math.random())*v*.9,Math.sin(a)*v],.45+Math.random()*.5,r*.4,r*(.75+Math.random()*.4));}
    for(let i=0;i<(fire?2+r:5+r*2);i++){const a=Math.random()*6.283,v=r*(.6+Math.random()*1.4);this.glow([p[0]+Math.cos(a)*r*.3,p[1]+Math.random()*r*.3,p[2]+Math.sin(a)*r*.3],[Math.cos(a)*v,Math.random()*v*1.2,Math.sin(a)*v],.25+Math.random()*.35,r*.42,r*.1,i%2?hot:cold,1.7);}
    this.burst(p,6+r*5|0,r*4.5,hot,2.4,1.3,.09);this.wave(p,r*1.7,.4,[.7,.6,.5],1);
    if(smoke){for(let i=0;i<5+r*1.5;i++){const a=Math.random()*6.283,v=r*.6*Math.random();this.smoke([p[0]+Math.cos(a)*v,p[1]+.3,p[2]+Math.sin(a)*v],[Math.cos(a)*v,.8+Math.random()*1.6,Math.sin(a)*v],1.5+Math.random()*1.7,r*.45,r*1.6,smoke);}}
  }
  step(dt){this.t+=dt;this.u.t.value=this.t;for(const p of this.parts)p.flush();}
}
/* per-frame flat markers and health bars */
export class Marks{
  constructor(scene){
    const L={aP:3,aS:2,aC:4,aD:3};this.n=0;this.max=190;this.st=12;this.a=new Float32Array(this.max*12);
    const g=quad();this.b=new T.InstancedInterleavedBuffer(this.a,12,1);this.b.setUsage(T.DynamicDrawUsage);let o=0;for(const k in L){g.setAttribute(k,new T.InterleavedBufferAttribute(this.b,L[k],o));o+=L[k];}
    this.u={t:{value:0}};this.g=g;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,...add,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      vertexShader:`attribute vec3 aP,aD;attribute vec2 aS;attribute vec4 aC;varying vec2 v;varying vec4 c;varying vec3 d;void main(){v=position.xy;c=aC;d=aD;gl_Position=projectionMatrix*viewMatrix*vec4(aP+vec3(position.x*aS.x,0.,-position.y*aS.y),1.);}`,
      /* d.x kind: 0 build pad, 1 range ring, 2 order line, 3 ore pad */
      fragmentShader:`uniform float t;varying vec2 v;varying vec4 c;varying vec3 d;float hx(vec2 p){p=abs(p);return max(p.x*.866+p.y*.5,p.y);}
      void main(){float r=length(v),a=0.;
      if(d.x<.5||d.x>2.5){float h=hx(v.yx);if(h>1.)discard;float pu=.5+.5*sin(t*3.+d.z);a=smoothstep(.07,.0,abs(h-.86))*1.1+smoothstep(.86,.3,h)*(.07+.10*pu*d.y);
        if(d.x<.5){float q=max(step(abs(v.x),.045)*step(abs(v.y),.3),step(abs(v.y),.045)*step(abs(v.x),.3));a+=q*(.45+.6*d.y);}
        else{vec2 p=abs(v);float dm=p.x+p.y*.8;a+=smoothstep(.05,.0,abs(dm-.36))+smoothstep(.36,.1,dm)*.4*pu;}
        a+=d.y*smoothstep(.05,.0,abs(h-fract(t*.7)*.86))*.5;}
      else if(d.x<1.5){if(r>1.)discard;a=smoothstep(.013,.003,abs(r-.988))*.9+smoothstep(.55,1.,r)*.07+step(.5,fract(atan(v.y,v.x)*11.46+t*.6))*smoothstep(.02,.0,abs(r-.955))*.5;}
      else{float q=fract(v.x*7.+.5),ax=abs(q-.5)*2.;a=smoothstep(.7,.62,ax)*smoothstep(.11,.07,abs(v.y+.35))+smoothstep(.1,.05,abs(v.y-.25-.5*(1.-ax*1.6)*.7))*step(ax,.62)*(.35+.65*step(.5,fract(t*.8-abs(v.x)*.6)));a*=smoothstep(1.,.75,abs(v.x));}
      gl_FragColor=vec4(c.rgb*c.a*a,1.);}`}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=5;scene.add(this.mesh);
    const h=quad();this.hn=0;this.hm=160;this.h=new Float32Array(this.hm*7);this.hb=new T.InstancedInterleavedBuffer(this.h,7,1);this.hb.setUsage(T.DynamicDrawUsage);
    h.setAttribute('aP',new T.InterleavedBufferAttribute(this.hb,3,0));h.setAttribute('aD',new T.InterleavedBufferAttribute(this.hb,4,3));this.hg=h;
    this.bars=new T.Mesh(h,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,vertexShader:`attribute vec3 aP;attribute vec4 aD;varying vec2 v;varying vec4 d;void main(){v=position.xy*.5+.5;d=aD;vec4 m=viewMatrix*vec4(aP,1.);m.xy+=position.xy*vec2(aD.y,.13+aD.y*.03);gl_Position=projectionMatrix*m;}`,
      fragmentShader:`varying vec2 v;varying vec4 d;void main(){vec3 f=d.z>.5?vec3(.62,.07,.04):mix(vec3(.7,.3,.04),vec3(.34,.5,.16),smoothstep(.25,.6,d.x));float e=step(.12,v.y)*step(v.y,.88);float on=step(v.x,d.x);vec3 c=mix(vec3(.03,.025,.02),f*(.75+.6*v.y),on*e);gl_FragColor=vec4(c,on*e>.5?.95:.8);}`}));
    this.bars.frustumCulled=false;this.bars.renderOrder=20;scene.add(this.bars);
  }
  begin(t){this.n=0;this.hn=0;this.u.t.value=t;}
  mark(p,sx,sy,c,al,kind,hot=0,ph=0){if(this.n>=this.max)return;this.a.set([p[0],p[1],p[2],sx,sy,c[0],c[1],c[2],al,kind,hot,ph],this.n++*12);}
  bar(p,f,w,foe){if(this.hn>=this.hm)return;this.h.set([p[0],p[1],p[2],Math.max(0,f),w,foe?1:0,0],this.hn++*7);}
  end(){this.g.instanceCount=this.n;this.mesh.visible=this.n>0;this.b.needsUpdate=true;this.hg.instanceCount=this.hn;this.bars.visible=this.hn>0;this.hb.needsUpdate=true;}
}
