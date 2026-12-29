import {addDiaryLog,getDiaryLogs,getCurrentUser} from '../services/apiService';

const key=id=>'gg:outdoor:1:'+id;
export function readCardio(id){
 try{
  const r=JSON.parse(localStorage.getItem(key(id)));
  return r&&String(r.userId)===String(id)?r:null;
 }catch{return null;}
}
export function persistCardio(s){
 // Keep only summary metrics locally. Never persist GPS coordinates.
 const {userId,kind,weight,distance,energy,moving,splits,elapsed,hiddenSeconds,stamp,uid,entry}=s;
 try{
  localStorage.setItem(key(userId),JSON.stringify({userId,kind,weight,distance,energy,moving,splits,elapsed,hiddenSeconds,stamp,uid,entry}));
  return true;
 }catch{return false;}
}
export function removeCardio(id,uid){
 if(readCardio(id)?.uid===uid)localStorage.removeItem(key(id));
}
const pending=new Map();
export function syncCardio(id){
 if(pending.has(id))return pending.get(id);
 async function send(){
  const r=readCardio(id);
  if(!r?.entry||!navigator.onLine)return false;
  const me=await getCurrentUser();
  if(String(me.data.id)!==String(id))return false;
  const logs=await getDiaryLogs(id,r.entry.logDate);
  if(!Array.isArray(logs.data)||readCardio(id)?.uid!==r.uid)return false;
  if(!logs.data.some(l=>l.cardioId===r.uid))await addDiaryLog(r.entry);
  removeCardio(id,r.uid);
  window.dispatchEvent(new CustomEvent('gg-cardio-sync',{detail:r.entry}));
  return true;
 }
 const work=navigator.locks?.request?navigator.locks.request('gg-sync:'+id,send):send();
 const task=work.catch(()=>false).finally(()=>pending.delete(id));
 pending.set(id,task);
 return task;
}
