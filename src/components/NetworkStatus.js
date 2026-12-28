import React,{useSyncExternalStore} from 'react';
let pending=0,timer,visible=false;
const listeners=new Set();
function publish(value){
 visible=value;listeners.forEach(fn=>fn());
}
function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
export function beginRequest(){
 if(++pending===1)timer=setTimeout(()=>publish(true),400);
 let done=false;
 return ()=>{
  if(done)return;
  done=true;
  if(--pending===0){clearTimeout(timer);publish(false);}
 };
}
export default function NetworkStatus(){
 const show=useSyncExternalStore(subscribe,()=>visible);
 return show?<div className="gg-network" role="status"><img src="/mamaco-3d.webp" alt=""/>Sincronizando…</div>:null;
}
