import React,{useSyncExternalStore} from 'react';
import {FiVolume2,FiVolumeX} from 'react-icons/fi';
let enabled=true,volume=.82;
try{
 enabled=localStorage.getItem('gg:sounds')!=='off';
 const saved=Number(localStorage.getItem('gg:volume'));
 if(saved>0&&saved<=1)volume=saved;
}catch{}
const cues={tap:['tap',1],select:['tap',1],hub:['hub',.8],open:['hub',.42],water:['water',1],spark:['win',.81],fire:['win',.72],back:['tap',.7],send:['tap',1],swipe:['hub',.28],alert:['tap',.7]};
const pool=new Map(),listeners=new Set();
let last=0;
export function playCue(kind){
 if(!enabled||typeof Audio==='undefined')return;
 const [name,level]=cues[kind]||cues.tap;
 if(name==='tap'&&Date.now()-last<90)return;
 last=Date.now();
 try{
  const player=pool.get(name)||new Audio('/sfx/'+name+'.mp3');
  pool.set(name,player);
  player.volume=level*volume;
  player.playbackRate=kind==='swipe'?1.45:kind==='back'?.84:kind==='open'?1.25:1;
  player.currentTime=0;
  player.play()?.catch(()=>{});
 }catch{}
}
export function enableFeedback(){
 document.addEventListener('click',e=>{
  const target=e.target.closest?.('button,summary,a[href],[role="button"],input[type=checkbox],input[type=radio]');
  if(!e.isTrusted||!target||target.disabled||target.hasAttribute('data-silent'))return;
  playCue(target.dataset.cue||'tap');
 },true);
}
function subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
function change(on,v=volume){
 enabled=on;volume=v;
 pool.forEach(player=>{if(!on)player.pause();else player.volume=v;});
 listeners.forEach(fn=>fn());
 try{localStorage.setItem('gg:sounds',on?'on':'off');localStorage.setItem('gg:volume',String(volume));}catch{}
}
export function AudioShelf(){
 const level=useSyncExternalStore(subscribe,()=>enabled?volume:0);
 return <section className="audio-shelf">
 <div><Sound/><label>Volume · {Math.round(level*100)}%<input type="range" min="0" max="100" value={Math.round(level*100)} onChange={e=>{const n=Number(e.target.value);change(n>0,n?n/100:volume);}}/></label></div>
 <div>{[['tap','Toque'],['hub','Hub'],['water','Água'],['spark','Vitória']].map(([k,label])=><button key={k} disabled={!level} data-silent="" onClick={()=>playCue(k)}>{label}</button>)}</div>
 </section>;
}
export default function Sound(){
 const on=useSyncExternalStore(subscribe,()=>enabled);
 return <button className="gg-sound" type="button" data-silent="" aria-label="Sons do app" title={on?'Silenciar':'Ativar sons'} aria-pressed={on} onClick={()=>{change(!enabled);playCue('open');}}>{on?<FiVolume2/>:<FiVolumeX/>}</button>;
}
