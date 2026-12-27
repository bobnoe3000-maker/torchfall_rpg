/* All sound is synthesised. Nothing plays until the first tap unlocks the context. */
import {M} from './meta.js';
let C,out,nb,wet,last={},drone;
export function unlock(){
  if(C){if(C.state==='suspended')C.resume();return;}
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
  try{C=new A();}catch(e){return;}
  const cp=C.createDynamicsCompressor();cp.threshold.value=-16;cp.ratio.value=6;out=C.createGain();out.gain.value=M.opts.sound?.5:0;out.connect(cp);cp.connect(C.destination);
  nb=C.createBuffer(1,C.sampleRate,C.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const ir=C.createBuffer(2,C.sampleRate*1.4,C.sampleRate);for(let c=0;c<2;c++){const q=ir.getChannelData(c);for(let i=0;i<q.length;i++)q[i]=(Math.random()*2-1)*Math.pow(1-i/q.length,3);}
  const cv=C.createConvolver();cv.buffer=ir;wet=C.createGain();wet.gain.value=.22;wet.connect(cv);cv.connect(out);
  // low drone bed
  drone=C.createGain();drone.gain.value=.05;const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=240;f.connect(drone);drone.connect(out);
  for(const h of [55,55.3,82.6,110.4]){const o=C.createOscillator();o.type='sawtooth';o.frequency.value=h;o.connect(f);o.start();}
  const l=C.createOscillator(),lg=C.createGain();l.frequency.value=.07;lg.gain.value=110;l.connect(lg);lg.connect(f.frequency);l.start();
}
export function setSound(on){M.opts.sound=on;if(out)out.gain.value=on?.5:0;}
export function mood(k){if(drone)drone.gain.setTargetAtTime(.035+k*.07,C.currentTime,1);}
const env=(g,v,a,d,t)=>{g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);};
function tone(ty,f0,f1,d,v,o={}){const t=C.currentTime+(o.at||0),s=C.createOscillator(),g=C.createGain();s.type=ty;s.frequency.setValueAtTime(f0,t);s.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);env(g,v,o.a||.004,d,t);s.connect(g);g.connect(out);if(o.w)g.connect(wet);s.start(t);s.stop(t+d+.1);}
function noise(d,v,f0,f1,o={}){const t=C.currentTime+(o.at||0),s=C.createBufferSource(),g=C.createGain(),f=C.createBiquadFilter();s.buffer=nb;s.loop=true;f.type=o.ty||'lowpass';f.Q.value=o.q||.8;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+d);env(g,v,o.a||.003,d,t);s.connect(f);f.connect(g);g.connect(out);if(o.w)g.connect(wet);s.start(t,Math.random()*.8);s.stop(t+d+.1);}
const S={
  gun:v=>{noise(.06,.1*v,3800,900,{ty:'bandpass'});tone('square',520,140,.05,.03*v);},
  cannon:v=>{noise(.18,.26*v,1700,240);tone('sine',190,60,.16,.24*v);},
  mortar:v=>{noise(.3,.3*v,900,120,{w:1});tone('sine',130,42,.3,.4*v);},
  lance:v=>{tone('sawtooth',1500,160,.4,.12*v,{w:1});tone('sine',80,40,.4,.3*v);noise(.4,.16*v,6000,500,{ty:'bandpass',w:1});},
  arc:v=>{noise(.16,.17*v,5200,2200,{ty:'bandpass',q:4});tone('sawtooth',880,170,.12,.04*v);},
  cryo:v=>{tone('sine',1320,660,.4,.05*v,{w:1});noise(.4,.05*v,7000,2500,{ty:'highpass'});},
  acid:v=>{tone('sine',340,120,.16,.08*v);noise(.12,.07*v,1300,400,{ty:'bandpass',q:3});},
  boom:v=>{noise(.55,.42*v,1500,70,{w:1});tone('sine',115,32,.5,.5*v);},
  splat:v=>{noise(.25,.24*v,900,160,{ty:'bandpass',q:2});tone('sine',210,60,.2,.16*v);},
  die:v=>{noise(.12,.17*v,1700,300,{ty:'bandpass',q:2.5});tone('triangle',420+Math.random()*200,90,.12,.08*v);},
  bigdie:v=>{noise(.6,.3*v,700,80,{w:1});tone('sawtooth',160,38,.7,.16*v,{w:1});},
  collapse:v=>{noise(1.5,.5*v,1100,45,{w:1});tone('sine',85,24,1.4,.6*v);tone('sawtooth',220,40,1,.1*v,{w:1});},
  bite:v=>noise(.05,.1*v,2300,900,{ty:'bandpass',q:3}),slam:v=>{tone('sine',150,50,.15,.3*v);noise(.1,.14*v,2200,400);},
  build:v=>{tone('sine',220,440,.16,.12*v);tone('sine',330,880,.26,.1*v,{at:.1,w:1});noise(.25,.13*v,2400,300,{at:.02});},
  upgrade:v=>{[440,660,990].forEach((f,i)=>tone('triangle',f,f*1.01,.28,.12*v,{at:i*.07,w:1}));},
  sell:v=>{tone('triangle',500,190,.25,.1*v);},beam:v=>{tone('sine',240,960,1.6,.1*v,{a:.5,w:1});noise(1.8,.09*v,900,5000,{ty:'bandpass',a:.8});},
  rail:v=>{noise(.22,.2*v,7000,900,{ty:'bandpass',w:1});tone('sawtooth',2100,180,.2,.07*v);tone('sine',150,46,.22,.3*v);},
  flame:v=>{noise(.32,.13*v,700,1500,{ty:'bandpass',q:.7,a:.05});noise(.3,.08*v,260,130);},
  flak:v=>{noise(.2,.32*v,2600,240);tone('sine',170,48,.2,.34*v);},
  missile:v=>{for(let i=0;i<4;i++)noise(.5,.13*v,900,3600,{ty:'bandpass',q:1.2,a:.06,at:i*.08,w:1});},
  rumble:v=>{noise(2.2,.34*v,130,70,{a:.7,w:1});tone('sine',38,30,2.2,.3*v,{a:.6});},
  capture:v=>{[220,330,440,660].forEach((f,i)=>tone('sawtooth',f,f,.9,.06*v,{at:i*.05,w:1}));noise(.8,.36*v,1200,60,{w:1});tone('sine',90,30,.7,.5*v);},
  alarm:v=>{for(let i=0;i<3;i++)tone('square',480,350,.2,.07*v,{at:i*.26,w:1});},
  roar:v=>{tone('sawtooth',96,44,1.3,.17*v,{a:.15,w:1});tone('sawtooth',101,41,1.4,.15*v,{a:.2,w:1});noise(1.2,.16*v,500,130,{ty:'bandpass',q:1.6,a:.2,w:1});},
  land:v=>{noise(.6,.5*v,1900,70,{w:1});tone('sine',140,30,.45,.55*v);},charge:v=>{tone('sawtooth',110,900,1,.06*v,{a:.7,w:1});tone('sine',220,1760,1,.07*v,{a:.7});},
  strike:v=>{noise(1.7,.6*v,5000,50,{w:1});tone('sine',170,24,1.4,.7*v);tone('sawtooth',900,50,.6,.12*v,{w:1});},
  coin:v=>{tone('triangle',660,660,.1,.09*v);tone('triangle',990,990,.18,.09*v,{at:.07,w:1});},deploy:v=>{tone('square',240,240,.07,.05*v);tone('square',360,360,.1,.05*v,{at:.08});},
  tap:v=>tone('triangle',720,520,.05,.09*v),no:v=>tone('square',170,130,.14,.06*v),
  win:v=>{[262,330,392,523,659,784].forEach((f,i)=>tone('sawtooth',f,f,1.6,.05*v,{at:i*.11,w:1}));tone('sine',65,65,2.2,.3*v);},lose:v=>{[220,207,165,110].forEach((f,i)=>tone('sawtooth',f,f*.98,1.3,.07*v,{at:i*.24,w:1}));},
};
const gap={gun:.045,bite:.06,die:.04,acid:.07,arc:.06,cryo:.2,boom:.05,flame:.13,flak:.07};
export function sfx(k,v=1){if(!C||!M.opts.sound||!S[k])return;const t=C.currentTime;if(t-(last[k]||-9)<(gap[k]||.03))return;last[k]=t;try{S[k](v);}catch(e){}}
