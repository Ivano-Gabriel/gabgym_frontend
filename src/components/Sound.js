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
    if(kind==='fire'||kind==='spark'){
      const buffer=context.createBuffer(1,Math.floor(context.sampleRate*.55),context.sampleRate);
      const data=buffer.getChannelData(0);let low=0;
      for(let i=0;i<data.length;i++){low=.94*low+.06*(Math.random()-.5);data[i]=(low+(Math.random()<.001?.12:0))*Math.sin(Math.PI*i/data.length)*.55;}
      const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);source.start();
      if(kind==='fire')return;
    }
    const notes={spark:[540,810,1080],hub:[320,640,960],tap:[490],open:[460,690],send:[620,830],select:[720],back:[410]}[kind]||[490];
    notes.forEach((pitch,i)=>{
      const start=context.currentTime+i*.062;
      const osc=context.createOscillator(),volume=context.createGain();
      osc.frequency.setValueAtTime(pitch,start);
      osc.frequency.exponentialRampToValueAtTime(pitch*.78,start+.08);
      volume.gain.setValueAtTime(.0001,start);
      volume.gain.exponentialRampToValueAtTime(.043,start+.006);
      volume.gain.exponentialRampToValueAtTime(.0001,start+.093);
      osc.connect(volume).connect(context.destination);
      osc.start(start);osc.stop(start+.1);
    });
  }catch{}
}
export function enableFeedback(){
  document.addEventListener('click',e=>{
    const target=e.target.closest?.('button,a[href],[role="button"],input[type=checkbox],input[type=radio]');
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
