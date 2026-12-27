/* Renderer + HDR post chain (bloom, tone map, grade). One instance for the whole game. */
import * as T from '../../vendor/three.module.js';
export {T};
const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clock={t:0,game:0};
const tri=new T.BufferGeometry();
tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
const cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
const VS='varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(fs,u)=>{const m=new T.Mesh(tri,new T.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 v;'+fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false}));m.frustumCulled=false;const s=new T.Scene();s.add(m);return {s,u,m};};
export class Engine{
  constructor(canvas,quality){
    this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});
    this.r.toneMapping=T.NoToneMapping;this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFShadowMap;
    this.r.info.autoReset=false;
    this.q=1;this.auto=quality==='auto';this.setQuality(quality);
    this.fx={flash:0,flashCol:new T.Color('#ff9a50'),hurt:0,ca:0,fade:1};
    this.down=pass(`uniform sampler2D a;uniform vec2 px;uniform float th;
      vec3 s(vec2 o){return min(texture2D(a,v+o*px).rgb,vec3(24.));}
      void main(){vec3 c=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));c=c*.125+s(vec2(0))*.5;
      if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.55,th*1.5,l);}gl_FragColor=vec4(c,1.);}`,{a:{value:null},px:{value:new T.Vector2()},th:{value:0}});
    this.up=pass(`uniform sampler2D a;uniform vec2 px;uniform float k;
      vec3 s(vec2 o){return texture2D(a,v+o*px).rgb;}
      void main(){vec3 c=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1))+2.*(s(vec2(0,1))+s(vec2(0,-1))+s(vec2(1,0))+s(vec2(-1,0)))+4.*s(vec2(0));gl_FragColor=vec4(c/16.*k,1.);}`,{a:{value:null},px:{value:new T.Vector2()},k:{value:1}});
    this.up.m.material.blending=T.CustomBlending;this.up.m.material.blendSrc=T.OneFactor;this.up.m.material.blendDst=T.OneFactor;
    this.fin=pass(`uniform sampler2D a,b;uniform float t,hurt,flash,ca,fade,asp;uniform vec3 fc;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 c=v-.5;float d=dot(c,c);vec2 o=c*d*ca*.03;
      vec3 x=vec3(texture2D(a,v-o).r,texture2D(a,v).g,texture2D(a,v+o).b);
      x+=texture2D(b,v).rgb*.3;x=mix(x,x*1.5+fc*.32,flash);
      x*=1.-smoothstep(.1,.6,d)*.68;x=aces(x*1.02);
      float l=dot(x,vec3(.3,.59,.11));x=mix(vec3(l),x,.8);x=mix(x*vec3(.86,.95,1.02),x*vec3(1.07,1.,.88),smoothstep(.05,.6,l));x=clamp(mix(x,x*x*(3.-2.*x),.35),0.,1.);
      x=mix(x,x*vec3(1.35,.35,.4)+vec3(.14,0.,.02),hurt*smoothstep(.04,.42,d));
      x=pow(max(x,0.),vec3(1./2.2));x+=(h(v+fract(t))-.5)*.04;gl_FragColor=vec4(x*fade,1.);}`,
      {a:{value:null},b:{value:null},t:{value:0},hurt:{value:0},flash:{value:0},ca:{value:0},fade:{value:1},asp:{value:1},fc:{value:this.fx.flashCol}});
    this.acc=0;this.frames=0;this.resize();
  }
  setQuality(q){const low=q==='low';this.maxDpr=low?1:q==='high'?2:1.6;this.samples=low?0:4;this.shadow=low?1024:2048;this.scale=1;if(this.rt)this.resize();}
  resize(){
    const w=innerWidth,h=innerHeight,p=Math.min(devicePixelRatio||1,this.maxDpr)*this.scale;
    this.w=w;this.h=h;this.r.setPixelRatio(p);this.r.setSize(w,h,false);
    const W=Math.max(2,Math.floor(w*p)),H=Math.max(2,Math.floor(h*p));
    if(this.rt){this.rt.dispose();this.mips.forEach(m=>m.dispose());}
    this.rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:this.samples});
    this.mips=[];let a=W,b=H;for(let i=0;i<6;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.mips.push(new T.WebGLRenderTarget(a,b,{type:T.HalfFloatType,depthBuffer:false}));}
  }
  settle(dt){const f=this.fx;f.flash=Math.max(0,f.flash-dt*2.2);f.ca=Math.max(0,f.ca-dt*2.5);f.hurt=Math.max(0,f.hurt-dt*1.2);}
  render(scene,camera,dt){
    const r=this.r,f=this.fx;r.info.reset();
    r.setRenderTarget(this.rt);r.render(scene,camera);
    let src=this.rt;
    this.mips.forEach((m,i)=>{this.down.u.a.value=src.texture;this.down.u.px.value.set(1/src.width,1/src.height);this.down.u.th.value=i?0:1.7;r.setRenderTarget(m);r.render(this.down.s,cam);src=m;});
    const ac=r.autoClear;r.autoClear=false;
    for(let i=this.mips.length-1;i>0;i--){const s=this.mips[i];this.up.u.a.value=s.texture;this.up.u.px.value.set(1/s.width,1/s.height);this.up.u.k.value=.72;r.setRenderTarget(this.mips[i-1]);r.render(this.up.s,cam);}
    r.autoClear=ac;
    const u=this.fin.u;u.a.value=this.rt.texture;u.b.value=this.mips[0].texture;u.t.value=clock.t%10;u.hurt.value=f.hurt;u.flash.value=f.flash*(calm?.25:.75);u.ca.value=f.ca;u.fade.value=f.fade;
    r.setRenderTarget(null);r.render(this.fin.s,cam);
    // hold frame rate on weaker phones by shedding resolution
    if(this.auto&&dt>0){this.acc+=dt;this.frames++;if(this.acc>2.5){const fps=this.frames/this.acc;this.acc=0;this.frames=0;
      if(fps<40&&this.scale>.62){this.scale*=.85;this.resize();}}}
  }
}
/* tileable noise: r=fbm, g=fine fbm, b=cell edges (veins), a=cells */
let NT;
export function noiseTex(){
  if(NT)return NT;const N=256,d=new Uint8Array(N*N*4);let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
  const lat=k=>{const g=new Float32Array(k*k);for(let i=0;i<k*k;i++)g[i]=rnd();return (x,y)=>{x*=k;y*=k;const a=Math.floor(x),b=Math.floor(y);let fx=x-a,fy=y-b;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const q=(i,j)=>g[((j%k)*k)+(i%k)];return (q(a,b)*(1-fx)+q(a+1,b)*fx)*(1-fy)+(q(a,b+1)*(1-fx)+q(a+1,b+1)*fx)*fy;};};
  const o1=[4,8,16,32].map(lat),o2=[16,32,64,128].map(lat),pts=[];const C=9;for(let j=0;j<C;j++)for(let i=0;i<C;i++)pts.push([(i+rnd())/C,(j+rnd())/C]);
  const wa=lat(8),wb=lat(8);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N,v=y/N;let a=0,b=0,w=.5;for(let i=0;i<4;i++){a+=o1[i](u,v)*w;b+=o2[i](u,v)*w;w*=.5;}
    const uu=u+(wa(u,v)-.5)*.09,vv=v+(wb(u,v)-.5)*.09;let m=9,n=9;
    const ci=Math.floor(uu*C),cj=Math.floor(vv*C);
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const I=((ci+i)%C+C)%C,J=((cj+j)%C+C)%C,p=pts[J*C+I];let dx=Math.abs(uu-p[0]),dy=Math.abs(vv-p[1]);dx=Math.min(dx%1,1-dx%1);dy=Math.min(dy%1,1-dy%1);const q=Math.sqrt(dx*dx+dy*dy);if(q<m){n=m;m=q;}else if(q<n)n=q;}
    const k=(y*N+x)*4;d[k]=a*272;d[k+1]=b*272;d[k+2]=Math.min(255,(n-m)*C*255);d[k+3]=Math.min(255,m*C*230);
  }
  NT=new T.DataTexture(d,N,N);NT.wrapS=NT.wrapT=T.RepeatWrapping;NT.magFilter=T.LinearFilter;NT.minFilter=T.LinearMipmapLinearFilter;NT.generateMipmaps=true;NT.anisotropy=4;NT.needsUpdate=true;return NT;
}
/* small studio environment so metal has something to reflect */
export function envFrom(engine,top,mid,low){
  const s=new T.Scene();const m=new T.Mesh(new T.SphereGeometry(10,24,16),new T.ShaderMaterial({side:T.BackSide,uniforms:{a:{value:new T.Color(top)},b:{value:new T.Color(mid)},c:{value:new T.Color(low)}},
    vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 p;uniform vec3 a,b,c;void main(){vec3 k=p.y>0.?mix(b,a,smoothstep(0.,.7,p.y)):mix(b,c,smoothstep(0.,.35,-p.y));k+=vec3(2.4,2.1,1.7)*smoothstep(.9,.98,dot(p,normalize(vec3(.5,.8,.3))));k+=vec3(.35,.4,.45)*smoothstep(.2,.0,abs(p.y-.35))*smoothstep(.2,.9,-p.x);gl_FragColor=vec4(k,1.);}'}));
  s.add(m);const g=new T.PMREMGenerator(engine.r),rt=g.fromScene(s,.02);g.dispose();m.geometry.dispose();m.material.dispose();rt.texture.free=()=>rt.dispose();return rt.texture;
}
export const lin=h=>new T.Color(h);
