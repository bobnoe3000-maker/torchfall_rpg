/* Card art: every portrait is the real in-game model, rendered once at boot. */
import {T,envFrom,lin} from '../gfx/engine.js';
import {kitMat} from '../gfx/build.js';
import {TROOP,TOWER} from '../gfx/models.js';
export const IMG={};
export function thumbs(eng){
  const N=192,S=new T.Scene();S.environment=envFrom(eng,'#b8b4a8','#6e6a62','#2e2a26');S.environmentIntensity=.8;const k=new T.DirectionalLight('#ffe6c0',5.5);k.position.set(4,7,5);S.add(k,new T.HemisphereLight('#b8c4cc','#4a4038',1.4));
  const m=kitMat('#ffe0b0',{rk:.14}),rt=new T.WebGLRenderTarget(N,N,{samples:4}),cam=new T.PerspectiveCamera(24,1,.1,100),buf=new Uint8Array(N*N*4),cv=document.createElement('canvas');cv.width=cv.height=N;const x=cv.getContext('2d'),im=x.createImageData(N,N);
  const old=eng.r.getClearAlpha();eng.r.setClearColor(0,0);
  for(const [id,f] of [...Object.entries(TROOP),...Object.entries(TOWER)]){
    const g=f(),o=new T.Mesh(g,m.m);o.frustumCulled=false;o.rotation.y=id==='core'?.3:.62;S.add(o);g.computeBoundingSphere();const b=g.boundingSphere,c=b.center.clone().applyEuler(o.rotation),d=b.radius*(id==='rifle'?4.3:4.55);cam.position.set(c.x,c.y+d*.42,c.z+d*.9);cam.lookAt(c);
    eng.r.setRenderTarget(rt);eng.r.clear();eng.r.render(S,cam);eng.r.readRenderTargetPixels(rt,0,0,N,N,buf);
    for(let y=0;y<N;y++)for(let i=0;i<N;i++){const a=((N-1-y)*N+i)*4,q=(y*N+i)*4,al=buf[a+3];for(let h=0;h<3;h++){const v=al?buf[a+h]/al:0;im.data[q+h]=255*Math.pow(Math.min(1,v),1/2.2);}im.data[q+3]=al;}
    x.putImageData(im,0,0);IMG[id]=cv.toDataURL();S.remove(o);g.dispose();
  }
  eng.r.setRenderTarget(null);eng.r.setClearColor(0,old);rt.dispose();m.m.dispose();
}
