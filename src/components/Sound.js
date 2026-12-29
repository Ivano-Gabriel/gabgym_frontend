import React,{useSyncExternalStore} from 'react';
import {FiVolume2,FiVolumeX} from 'react-icons/fi';
let enabled=true,volume=.82;
try{
 enabled=localStorage.getItem('gg:sounds')!=='off';
 const saved=Number(localStorage.getItem('gg:volume'));
 if(saved>0&&saved<=1)volume=saved;
}catch{}
const clips={
 tap:'Toque',select:'Seleção',hub:'Hub',open:'Menu',back:'Voltar',swipe:'Deslizar',
 water:'250 ml',pour:'500 ml',meal:'Refeição',sleep:'Sono',mamaco:'Mamaco',fire:'Halter',
 send:'Concluir',progress:'Progresso',alert:'Aviso',win:'Vitória',brass:'Fanfarra',punk:'Rock'
};
const listeners=new Set(), buffers=new Map(), active=new Map();
let context,master,previewing=false;
const url=name=>'/sfx/'+name+'.mp3?v='+(['fire','pour'].includes(name)?3:2);

function load(name){
 if(!buffers.has(name)){
  const pending=fetch(url(name)).then(r=>{
   if(!r.ok)throw Error('Audio unavailable');
   return r.arrayBuffer();
  }).then(bytes=>context.decodeAudioData(bytes)).catch(()=>{buffers.delete(name);return null;});
  buffers.set(name,pending);
 }
 return buffers.get(name);
}
function unlock(){
 if(!enabled||typeof window==='undefined')return;
 try{
  const AudioAPI=window.AudioContext||window.webkitAudioContext;
  if(!AudioAPI)return;
  if(!context){
   context=new AudioAPI();
   master=context.createGain();
   master.gain.value=volume;
   master.connect(context.destination);
   ['tap','water','pour','hub'].forEach(load);
  }
  if(context.state!=='running')context.resume().catch(()=>{});
 }catch{context=null;}
}
function stop(channel){
 const current=active.get(channel);
 active.delete(channel);
 current?.stop?.();
}
function stopAll(){
 [...active.keys()].forEach(stop);
}
const rewards={win:1,brass:2,punk:3};
export function playCue(kind,preview=false){
 if(!enabled||typeof Audio==='undefined')return;
 const name=kind==='spark'?'win':clips[kind]?kind:'tap';
 if(name==='fire'&&active.has('halter'))return;
 if(preview||previewing)stopAll();
 previewing=preview;
 unlock();
 const water=name==='water'||name==='pour';
 const channel=name==='fire'?'halter':water?'water':rewards[name]?'reward':'ui';
 if(!preview&&channel==='reward'&&active.get('reward')?.priority>=rewards[name])return;
 if(water){stop('reward');stop('ui');}
 if(name==='alert')stop('water');
 stop(channel);
 const request={priority:rewards[name]};
 active.set(channel,request);
 const current=()=>active.get(channel)===request;
 const finish=()=>{if(current())active.delete(channel);};
 function fallback(){
  if(!current())return;
  try{
   const player=new Audio(url(name));
   request.player=player;
   request.stop=()=>player.pause();
   player.volume=volume;
   player.onended=player.onerror=finish;
   player.play()?.catch(finish);
  }catch{finish();}
 }
 if(!context)return fallback();
 const pour=active.get('water');
 request.ready=load(name).then(async buffer=>{
  if(channel==='reward')await pour?.ready;
  if(!current())return;
  if(!buffer||context.state!=='running')return fallback();
  const source=context.createBufferSource();
  source.buffer=buffer;
  source.connect(master);
  source.onended=finish;
  request.stop=()=>source.stop();
  // Let the pour finish before playing a streak reward.
  const afterWater=channel==='reward'?active.get('water')?.end:0;
  request.end=context.currentTime+buffer.duration;
  source.start(Math.max(context.currentTime,afterWater||0));
 }).catch(fallback);
}
export function enableFeedback(){
 document.addEventListener('pointerdown',unlock,true);
 document.addEventListener('click',e=>{
  const target=e.target.closest?.('button,summary,a[href],[role="button"],input[type=checkbox],input[type=radio]');
  if(!e.isTrusted||!target||target.disabled||target.hasAttribute('data-silent'))return;
  playCue(target.dataset.cue||'tap');
 },true);
}
function subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
function change(on,v=volume){
 enabled=on;volume=v;
 if(!on)stopAll();
 if(master)master.gain.value=v;
 active.forEach(({player})=>{if(player)player.volume=v;});
 listeners.forEach(fn=>fn());
 try{localStorage.setItem('gg:sounds',on?'on':'off');localStorage.setItem('gg:volume',String(volume));}catch{}
}
export function AudioShelf(){
 const level=useSyncExternalStore(subscribe,()=>enabled?volume:0);
 return <section className="audio-shelf">
 <div><Sound/><label>Volume · {Math.round(level*100)}%<input type="range" min="0" max="100" value={Math.round(level*100)} onChange={e=>{const n=Number(e.target.value);change(n>0,n?n/100:volume);}}/></label></div>
 <details><summary data-silent="">Ouvir sons · {Object.keys(clips).length}</summary>
 <div className="clip-grid">{Object.entries(clips).map(([k,label])=><button type="button" key={k} disabled={!level} data-silent="" onClick={()=>playCue(k,true)}>{label}</button>)}</div></details>
 </section>;
}
export default function Sound(){
 const on=useSyncExternalStore(subscribe,()=>enabled);
 return <button className="gg-sound" type="button" data-silent="" aria-label="Sons do app" title={on?'Silenciar':'Ativar sons'} aria-pressed={on} onClick={()=>{change(!enabled);playCue('open');}}>{on?<FiVolume2/>:<FiVolumeX/>}</button>;
}
