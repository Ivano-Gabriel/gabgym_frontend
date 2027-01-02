import {createPortal} from 'react-dom';
import React,{useState,useEffect,useRef,useCallback} from 'react';
import {FiMaximize2,FiMinimize2,FiSend,FiCamera,FiLock,FiRefreshCw} from 'react-icons/fi';
import {coach} from '../services/coachService';
import {decidePersonalPlan} from '../services/apiService';
import {EXERCISE_LIBRARY} from '../data/workoutDatabase';
import CoachFood from './CoachFood';
import CoachPlan,{PlanView,ExerciseDemo} from './CoachPlan';
import './CoachChat.css';

const exercises=Object.values(EXERCISE_LIBRARY).sort((a,b)=>a.name.localeCompare(b.name,'pt'));
const statuses={APPROVED:'Aprovado',REJECTED:'Recusado',PENDING:'Aguardando aprovação'};

async function compress(file){
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>14000000)throw Error();
  const img=new Image();
  img.src=URL.createObjectURL(file);
  try{
    await img.decode();
    const canvas=document.createElement('canvas');
    for(const max of [1024,720,480,320]){
      const scale=Math.min(1,max/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale));
      canvas.height=Math.max(1,Math.round(img.height*scale));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      const jpg=canvas.toDataURL('image/jpeg',.77);
      if(jpg.startsWith('data:image/jpeg;')&&jpg.length<=200000)return jpg;
    }
    throw Error();
  } finally{URL.revokeObjectURL(img.src);}
}

export default function CoachChat({peer,studentId,user,studentMode=false,linkId,api=coach,onUpdate,initial='Conversa',embedded=false,onMode}){
 const [localMode,setMode]=useState(initial);const mode=embedded?initial:localMode,change=onMode||setMode;
 const [data,setData]=useState(null),[msg,setMsg]=useState(''),[note,setNote]=useState('');
 const [exercise,setExercise]=useState(''),[photo,setPhoto]=useState(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[failed,setFailed]=useState(false);
 const [more,setMore]=useState(false);
 const pages=useRef(1),previous=useRef(null),loading=useRef(false);
 const version=useRef(0),box=useRef(null),history=useRef(null),stick=useRef(true);
 const [full,expand]=useState(false);
 useEffect(()=>{
   if(!full)return;
   const escape=e=>{if(e.key==='Escape')expand(false);};
   const old=document.body.style.overflow;
   document.body.style.overflow='hidden';
   window.addEventListener('keydown',escape);
   return ()=>{document.body.style.overflow=old;window.removeEventListener('keydown',escape);};
 },[full]);
 useEffect(()=>{expand(false);},[mode,failed]);
 const [filter,find]=useState('');
 const newest=data?.[0]?.id;
 useEffect(()=>{stick.current=true;find('');},[mode]);
 useEffect(()=>{
   const el=history.current;
   if(el&&stick.current)el.scrollTop=el.scrollHeight;
 },[newest,mode,filter,full]);
 const discuss=subject=>{
   setMsg(previous=>(previous?previous+'\n':'')+subject);
   change('Conversa');
   setTimeout(()=>box.current?.focus(),0);
 };
 const refresh=useCallback(async(count=pages.current,check=false)=>{
   if(check&&loading.current)return;
   loading.current=true;
   const current=++version.current;
   try{
     if(check&&previous.current&&count<=10){
       const state=await api('thread.state',{student:studentId,linkId,take:count*100});
       if(current!==version.current||JSON.stringify(state)===previous.current)return;
     }
     let rows=[],page;
     for(let n=0;n<count;n++){
       page=await api('thread',{student:studentId,linkId,...(rows.length?{before:rows[0].id}:{})});
       if(current!==version.current)return;
       rows=[...page,...rows];
       if(page.length<100)break;
     }
     if(current===version.current){
       rows.reverse();
       previous.current=JSON.stringify(rows.map(r=>[r.id,r.status,Boolean(r.photo)]));
       setFailed(false);setData(rows);setMore(page.length===100);pages.current=count;
     }
   }catch(e){
     if(current===version.current){previous.current=null;setFailed(true);setData(null);}
   }finally{if(current===version.current)loading.current=false;}
 },[api,studentId,linkId]);
 useEffect(()=>{
   if(mode==='Dieta')return;
   const check=()=>{if(!document.hidden)refresh(pages.current,true);};
   check();
   const id=setInterval(check,mode==='Conversa'?12000:45000);
   document.addEventListener('visibilitychange',check);
   return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',check);};
 },[refresh,mode]);
 const action=async(fn,done)=>{
   if(busy)return false;
   setBusy(true);setError('');
   try{await fn();done?.();await refresh();onUpdate?.();}
   catch{setError('Não foi possível salvar. Confira a conexão e o vínculo.');return false;}
   finally{setBusy(false);}
 };
 const notes=mode==='Notas',text=notes?note:msg;
 const send=(kind,content,extra={},done)=>action(()=>api('send',{student:studentId,linkId,kind,content,...extra}),done);
 const ask=ex=>{setExercise(ex.id);change('Conversa');setTimeout(()=>box.current?.focus(),0);};
 const chat=mode==='Conversa';
 const visible=(data||[]).filter(r=>notes?r.kind==='NOTE':mode==='Fotos'?r.photo:mode==='Planos'?r.kind==='PLAN':r.kind!=='NOTE').filter(r=>!chat||r.content.toLowerCase().includes(filter.toLowerCase()));
 if(chat)visible.reverse();
 const pending=studentMode&&chat&&data?.find(row=>row.kind==='PLAN'&&row.status==='PENDING');
 const panel=<section className={full?'gc-chat gc-full':'gc-chat'}>
  {!embedded&&<div className="gc-modes">{['Conversa','Planos','Dieta','Fotos',...studentMode?[]:['Notas']].map(m=>
   <button key={m} aria-pressed={mode===m} onClick={()=>{setError('');change(m);}} disabled={busy}>{m==='Planos'?'Treino':m}</button>)}</div>}
  {mode==='Dieta'?<CoachFood {...{studentId,linkId,user,studentMode}} studentName={studentMode?user?.name:peer} onChat={discuss}/>:failed?<button role="alert" onClick={()=>refresh()}>Conversa indisponível. Tentar novamente</button>:!data?<p>Buscando mensagens…</p>:<>
  {mode==='Planos'&&!studentMode&&<CoachPlan user={user} coachId={user.id} busy={busy} onSend={(content,plan)=>send('PLAN',content,{plan},()=>change('Conversa'))}/>}
  {notes&&<p><FiLock/> Só você vê estas notas. Elas são apagadas ao encerrar o vínculo.</p>}
  {mode==='Fotos'&&<p>Fotos que {studentMode?'você compartilhou na conversa.':'o aluno compartilhou na conversa.'}</p>}
  {error&&<p role="alert">{error}</p>}
  {pending&&!full&&<button type="button" onClick={()=>change('Planos')}>Treino para aprovar · {pending.content}</button>}
  {chat&&<div className="gc-head"><strong>{peer||'Conversa'}</strong><button type="button" aria-label={full?'Recolher conversa':'Ampliar conversa'} onClick={()=>expand(!full)}>{full?<FiMinimize2/>:<FiMaximize2/>}</button><button type="button" aria-label="Atualizar conversa"  onClick={()=>refresh()}><FiRefreshCw/></button>
  <input type="search" aria-label="Buscar na conversa" placeholder="Buscar nas mensagens carregadas" value={filter} onChange={e=>find(e.target.value)}/></div>}
  {!chat&&<button className="gc-reload"  disabled={busy} onClick={()=>refresh()}><FiRefreshCw/> Atualizar</button>}
  <div role={chat?'log':undefined} className={chat?'gc-history':'gc-stream'} ref={history} onScroll={e=>{const el=e.currentTarget;stick.current=el.scrollHeight-el.scrollTop-el.clientHeight<60;}}>
  {chat&&more&&<button onClick={()=>refresh(pages.current+1)}>Ver anteriores</button>}
  {!visible.length&&<p>{more?'Nada nesta página.':filter?'Nenhuma mensagem encontrada.':chat?'Comece a conversa por aqui.':'Nenhum registro aqui ainda.'}</p>}
  {visible.map(r=><article key={r.id} className={(r.mine?'gc-mine ':'')+(r.kind==='PLAN'||r.photo||r.exerciseId?'gc-wide':'')}>
    <small>{r.mine?'Você':peer||(studentMode?'Personal':'Aluno')} · {new Date(r.createdAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</small>
    {r.kind==='PLAN'?<>
      <strong>{statuses[r.status]}</strong>
      <PlanView user={user} planId={r.id} content={r.content} plan={r.plan} approved={studentMode&&r.status==='APPROVED'} onAsk={ask}/>
      {studentMode&&r.status==='PENDING'&&<div>{['APPROVE','REJECT'].map(d=><button key={d} disabled={busy} onClick={()=>action(()=>decidePersonalPlan(studentId,r.id,d))}>{d==='APPROVE'?'Aprovar plano':'Recusar'}</button>)}</div>}
    </>:<p>{r.content}</p>}
    {r.exerciseId&&<ExerciseDemo exerciseId={r.exerciseId} user={user}/>}
    {r.photo&&<><img loading="lazy" alt="Foto compartilhada pelo aluno" src={r.photo}/>
    {studentMode&&r.mine&&<button disabled={busy} onClick={()=>window.confirm('Apagar esta foto da conversa?')&&action(()=>api('removePhoto',{student:studentId,linkId,id:r.id}))}>Apagar foto</button>}</>}
  </article>)}
  </div>
  {(notes||mode==='Conversa')&&<form onSubmit={e=>{
   e.preventDefault();
   if(!text.trim()&&(notes||!photo))return;
   if(notes)send('NOTE',note.trim(),{},()=>setNote(''));
   else send('MESSAGE',msg.trim(),{exerciseId:exercise,photo},()=>{stick.current=true;find('');setMsg('');setExercise('');setPhoto(null);});
  }}>
   {!notes&&<select aria-label="Exercício da conversa" value={exercise} onChange={e=>setExercise(e.target.value)} disabled={busy}><option value="">Vincular exercício e vídeo (opcional)</option>{exercises.map(ex=><option key={ex.id} value={ex.id}>{ex.name}</option>)}</select>}
   <textarea rows={2} ref={box} aria-label={notes?'Nota privada':'Mensagem'} placeholder={notes?'Anotar para a próxima sessão…':'Escreva uma mensagem…'} maxLength={2000} value={text} disabled={busy} onChange={e=>(notes?setNote:setMsg)(e.target.value)}/>
   {studentMode&&photo&&<><img src={photo} alt="Prévia da foto"/><button type="button" onClick={()=>setPhoto(null)} disabled={busy}>Remover anexo</button><p>Ao enviar, você compartilha esta foto com seu personal.</p></>}
   <div>{studentMode&&<label><FiCamera/> Foto<input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      setBusy(true);setPhoto(null);setError('');
      try{setPhoto(await compress(file));}catch{setError('Selecione uma foto JPG, PNG ou WebP de até 14 MB.');}finally{setBusy(false);}
    }}/></label>}
    <button disabled={busy||(!text.trim()&&(notes||!photo))} type="submit"><FiSend/>{busy?'Salvando…':notes?'Salvar nota':'Enviar'}</button></div>
  </form>}
  {!chat&&more&&<button onClick={()=>refresh(pages.current+1)}>Ver anteriores</button>}
  </>}
 </section>;
 return full&&studentMode?createPortal(panel,document.body):panel;
}
