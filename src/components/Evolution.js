import {updateUser} from '../services/apiService';
import {persistWeightMeasurement} from '../utils/weightProgress';
import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {getAtividades} from '../services/apiService';
import {dayKey} from '../utils/nutrition';
import {celebrate,Meter} from './Pulse';

export async function compressPhoto(file,size=960){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>16000000)throw Error();
 const image=await createImageBitmap(file);
 const scale=Math.min(1,size/Math.max(image.width,image.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 image.close();
 return canvas.toDataURL('image/jpeg',.82);
}
// Uma chave por conta e dia. Nenhuma imagem é enviada para a API.
function gallery(id,operation,date,photo){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('gg-evolution',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('days');
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   const tx=db.transaction('days',operation?'readwrite':'readonly');
   const store=tx.objectStore('days'),prefix=String(id)+':';
   if(operation==='put')store.put({date,photo},prefix+date);
   if(operation==='delete')store.delete(prefix+date);
   const read=store.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff'));
   tx.oncomplete=()=>{resolve(read.result.reverse());db.close();};
   tx.onabort=()=>{reject(tx.error);db.close();};
  };
 });
}
export function latestRuns(logs){
 return logs.filter(l=>l.type==='cardio'&&/corrida|running/i.test(l.name)&&l.distanceKm>0)
  .sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp)).slice(0,2);
}
function RunProgress({id}){
 const [runs,save]=useState([]);
 const key='pulse:run:'+id;
 const [goal,setGoal]=useState(()=>localStorage.getItem(key)||'');
 useEffect(()=>{
  let active=true;
  if(typeof getAtividades==='function')Promise.resolve(getAtividades(id)).then(r=>{if(active&&Array.isArray(r?.data))save(latestRuns(r.data));}).catch(()=>{});
  return ()=>{active=false;};
 },[id]);
 const [last,prev]=runs;
 const meters=Math.round((last?.distanceKm||0)*1000);
 const diff=prev?meters-Math.round(prev.distanceKm*1000):null;
 if(!runs.length)return null;
 return <details><summary>Corrida · {last?meters+' m na última sessão':'definir meta'}</summary>
 {prev&&<p>{Math.round(prev.distanceKm*1000)} m → {meters} m ({diff>0?'+':''}{diff} m)</p>}
 <label>Meta por corrida (m)<input inputMode="numeric" type="number" min="1" max="200000" value={goal} onChange={e=>{if(!e.target.value||e.target.validity.valid){setGoal(e.target.value);localStorage.setItem(key,e.target.value);}}}/></label>
 {goal>0&&<><b>{Math.floor(meters*100/goal)}%</b><Meter value={meters*100/goal} label="Meta de corrida"/></>}
 <small>Rastreamento em pausa. Suas corridas anteriores continuam salvas.</small></details>;
}
export default function Evolution({id,weights,workout,weight,goal,pct,onWeigh}){
 const [photos,set]=useState([]),[busy,wait]=useState(false),[error,fail]=useState(''),[selection,choose]=useState('');
 const [open,show]=useState(false);
 const date=dayKey();
 const key='gg:checkin:'+id;
 const [interval,setIntervalDays]=useState(()=>Number(localStorage.getItem(key))||7);
 const [kg,input]=useState(''),[saving,lock]=useState(false),[status,notify]=useState('');
 const last=weights[weights.length-1];
 const next=last?new Date(last.date+'T12:00:00'):null;
 if(next)next.setDate(next.getDate()+interval);
 async function weigh(e){
  e.preventDefault();
  const value=Number(kg);
  if(saving||!Number.isFinite(value)||value<20||value>600)return;
  lock(true);notify('');
  try{
   await updateUser(id,{weight:value});
   try{onWeigh(value,persistWeightMeasurement(id,value,date));celebrate('Peso atualizado! Mais um registro na sua evolução.');input('');}
   catch{onWeigh(value,weights);notify('Peso salvo. O histórico local está sem espaço.');}
  }catch{notify('Não foi possível atualizar. Confira sua conexão.');}
  finally{lock(false);}
 }
 useEffect(()=>{
  if(!open)return;
  let live=true;
  gallery(id).then(rows=>{if(live)set(rows);}).catch(()=>fail('Fotos locais indisponíveis neste navegador.'));
  return ()=>{live=false;};
 },[id,open]);
 async function change(file,day){
  const put=!!file;
  if(!put&&!window.confirm('Excluir a foto de '+day+' deste aparelho?'))return;
  if(put&&photos.some(x=>x.date===date)&&!window.confirm('Substituir a foto de hoje?'))return;
  wait(true);fail('');
  try{
   const rows=await gallery(id,put?'put':'delete',day,put?await compressPhoto(file):null);
   set(rows);choose('');
   if(put)celebrate('Foto de evolução registrada!');
  }catch{fail('Não foi possível alterar as fotos. Confira o espaço e use JPG, PNG ou WebP de até 16 MB.');}
  finally{wait(false);}
 }
 let measures={};
 try{measures=JSON.parse(localStorage.getItem('pulse:measures:'+id)||'{}');}catch{}
 const dates=Array.from(new Set([...weights.map(w=>w.date),...Object.keys(measures)])).sort().reverse();
 const selected=photos.find(x=>x.date===selection)||photos[photos.length-1];
 return <section className="pulse-box pulse-evolution">
 <h2>Minha evolução</h2>
 <div className="weight-hero" style={{'--weight-cover':'url("/gym.webp")'}}><small>PESO ATUAL</small><strong>{weight?weight.toLocaleString('pt-BR')+' kg':'Sem registro'}</strong>
 {goal&&<><div className="pulse-between">Meta · {goal} kg <b>{pct===null?'Início':pct+'%'}</b></div><Meter label="Caminho até a meta" value={pct||0}/></>}
 </div>
 <form onSubmit={weigh} className="rest-fields"><label>Peso de hoje (kg)<input required type="number" min="20" max="600" step=".1" inputMode="decimal" value={kg} placeholder="0,0" onChange={e=>input(e.target.value)}/></label>
 <button className="pulse-go" disabled={saving}>{saving?'Salvando…':'Salvar peso'}</button></form>
 {status&&<p role="status">{status}</p>}
 <details><summary>{next&&dayKey(next)>date?'Próxima medição · '+next.toLocaleDateString('pt-BR'):'Hora de conferir suas medidas'}</summary>
 <p>Lembrete neste perfil a partir do último peso registrado.</p>
 <div className="pulse-row">{[5,7,10,15].map(n=><button key={n} aria-pressed={n===interval} onClick={()=>{localStorage.setItem(key,String(n));setIntervalDays(n);}}>{n} dias</button>)}</div></details>
 <Link to="/profile-form">Atualizar medidas e meta →</Link>
 {dates.length>0&&<details><summary>Histórico corporal · {dates.length} dia(s)</summary>
 {dates.map(d=>{const weight=weights.find(w=>w.date===d)?.weight;
 return <div key={d}><b>{d.split('-').reverse().join('/')}{weight?' · '+weight+' kg':''}</b>
 <p>{Object.entries(measures[d]||{}).map(([k,n])=>({waist:'Cintura',thigh:'Coxa',biceps:'Bíceps',chest:'Peito'}[k]||k)+' '+n+' cm').join(' · ')}</p></div>;})}</details>}
 {workout&&<RunProgress id={id}/>}
 <details onToggle={e=>show(e.currentTarget.open)}><summary>Fotos de evolução · comparar</summary>
 <p>Uma foto por dia, só neste navegador. Quem acessar este perfil neste aparelho poderá vê-las. Limpar os dados do site apaga as fotos.</p>
 <label className="pulse-upload">+ Foto de hoje<input type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)change(f,date);}}/></label>
 {busy&&<p role="status">Atualizando fotos…</p>}
 {error&&<p role="alert">{error}</p>}
 {photos.length>2&&<select aria-label="Comparar com" value={selected.date} onChange={e=>choose(e.target.value)}>{photos.slice(1).map(x=><option key={x.date}>{x.date}</option>)}</select>}
 {open&&<div className="pulse-gallery">{(photos.length>1?[selected,photos[0]]:photos).map(x=><div key={x.date}><img src={x.photo} alt={'Evolução '+x.date}/><small>{x.date.split('-').reverse().join('/')}</small><button disabled={busy} onClick={()=>change(null,x.date)}>Excluir</button></div>)}</div>}
 </details>
 <small>Histórico corporal e metas de distância neste aparelho.</small></section>;
}
