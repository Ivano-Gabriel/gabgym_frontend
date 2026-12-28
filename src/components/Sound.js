import React,{useSyncExternalStore} from 'react';
import {FiVolume2,FiVolumeX} from 'react-icons/fi';

let enabled=true,context;
try{enabled=localStorage.getItem('gg:sounds')!=='off';}catch{}
export function playCue(kind){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!enabled||!Audio)return;
  try{
    context=context||new Audio();
    if(context.state==='suspended')context.resume().catch(()=>{});
    const now=context.currentTime;
    const sweep=(from,to,duration,level,delay=0,type='sine')=>{
      const osc=context.createOscillator(),gain=context.createGain(),t=now+delay;
      osc.type=type;osc.frequency.setValueAtTime(from,t);
      osc.frequency.exponentialRampToValueAtTime(to,t+duration);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(level,t+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain).connect(context.destination);osc.start(t);osc.stop(t+duration);
    };
    function air(duration,frequency,level,delay=0){
      const buffer=context.createBuffer(1,Math.ceil(duration*context.sampleRate),context.sampleRate);
      const samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/samples.length)**2;
      const src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      src.buffer=buffer;filter.type='bandpass';gain.gain.value=level;
      filter.frequency.setValueAtTime(frequency,now+delay);
      filter.frequency.exponentialRampToValueAtTime(frequency*.28,now+delay+duration);
      src.connect(filter).connect(gain).connect(context.destination);src.start(now+delay);
    }
    switch(kind){
      case 'fire':
        air(.82,470,.31);air(.47,2300,.043);
        for(let i=0;i<13;i++)air(.007+Math.random()*.031,1700+Math.random()*4200,.07+Math.random()*.13,Math.random()*.73);
        break;
      case 'water':
        sweep(440,1050,.15,.083);sweep(670,1510,.17,.062,.085);air(.25,3100,.03);
        break;
      case 'hub':
        sweep(175,54,.26,.113);air(.29,1900,.08);sweep(320,1020,.23,.044,.04);sweep(1250,930,.18,.028,.14);
        break;
      case 'swipe':air(.19,2200,.075);sweep(305,205,.13,.024);break;
      case 'spark':
        sweep(480,790,.22,.057);sweep(810,1150,.28,.044,.084);sweep(1590,1570,.5,.023,.16);air(.31,4000,.022,.08);break;
      case 'alert':sweep(380,270,.22,.05);sweep(295,230,.17,.03,.12);break;
      case 'back':sweep(440,236,.12,.05);break;
      case 'open':sweep(320,680,.17,.046);break;
      case 'send':sweep(600,1020,.17,.046);break;
      default:sweep(kind==='select'?710:530,352,.072,.036);
    }
  }catch{}
}
export function enableFeedback(){
  document.addEventListener('click',e=>{
    const target=e.target.closest?.('button,summary,a[href],[role="button"],input[type=checkbox],input[type=radio]');
    if(!e.isTrusted||!target||target.disabled||target.hasAttribute('data-silent'))return;
    playCue(target.dataset.cue||(target.matches('input')?'select':target.type==='submit'?'send':'tap'));
  },true);
}
const listeners=new Set();
function subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
export default function Sound(){
  const on=useSyncExternalStore(subscribe,()=>enabled);
  return <button className="gg-sound" type="button" data-silent="" aria-label="Sons do app" title={on?'Silenciar':'Ativar sons'} aria-pressed={on} onClick={()=>{
    enabled=!enabled;listeners.forEach(listener=>listener());
    try{localStorage.setItem('gg:sounds',enabled?'on':'off');}catch{}
    playCue('open');
  }}>{on?<FiVolume2/>:<FiVolumeX/>}</button>;
}
