/* Iron and parchment for the interface, drawn once at boot. */
export function textures(){
  let sd=11;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const mk=(n,f)=>{const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);return `url(${c.toDataURL()})`;};
  const wrap=(n,x,y,q,f)=>{for(const i of [-n,0,n])for(const j of [-n,0,n])if(x+i>-q&&x+i<n+q&&y+j>-q&&y+j<n+q)f(x+i,y+j);};
  const blots=(x,n,k,q0,q1,cs)=>{for(let i=0;i<k;i++){const a=r()*n,b=r()*n,q=q0+r()*(q1-q0),c=cs[i%cs.length];wrap(n,a,b,q,(u,v)=>{const g=x.createRadialGradient(u,v,0,u,v,q);g.addColorStop(0,`rgba(${c})`);g.addColorStop(1,`rgba(${c.replace(/,[^,]*$/,',0')})`);x.fillStyle=g;x.fillRect(u-q,v-q,q*2,q*2);});}};
  const S=document.documentElement.style;
  S.setProperty('--tx-s',mk(192,(x,n)=>{blots(x,n,26,14,60,['0,0,0,.22','122,78,44,.13','210,200,180,.06']);for(let i=0;i<1500;i++){x.fillStyle=r()>.5?'rgba(255,240,210,.05)':'rgba(0,0,0,.16)';x.fillRect(r()*n,r()*n,1+r()*2,1);}for(let i=0;i<26;i++){x.strokeStyle=r()>.4?'rgba(230,215,185,.1)':'rgba(0,0,0,.3)';x.lineWidth=.7;x.beginPath();const a=r()*n,b=r()*n;x.moveTo(a,b);x.lineTo(a+(r()-.5)*46,b+(r()-.5)*16);x.stroke();}}));
  S.setProperty('--tx-p',mk(256,(x,n)=>{blots(x,n,34,20,80,['88,56,22,.13','255,240,200,.14','60,34,14,.09']);for(let i=0;i<2600;i++){x.fillStyle=r()>.5?'rgba(255,245,215,.10)':'rgba(70,42,16,.10)';x.fillRect(r()*n,r()*n,1+r()*3,1);}blots(x,n,9,2,6,['70,36,12,.2']);}));
}
