import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {FiLock,FiNavigation,FiPause,FiPlay,FiFlag} from 'react-icons/fi';
import {useExperience} from '../context/ExperienceContext';
import {getCurrentUser} from '../services/apiService';
import {dayKey} from '../utils/nutrition';
import {advance} from '../utils/gpsTracking';
import {readCardio,persistCardio,removeCardio,syncCardio} from '../utils/cardioStore';
import {playCue} from '../components/Sound';
import './CardioPage.css';

const StreetMap=React.lazy(()=>import('../components/StreetMap'));
const clock=t=>{
 const n=Math.floor(t),two=x=>String(x).padStart(2,'0');
 return (n>=3600?Math.floor(n/3600)+':':'')+two(Math.floor(n/60)%60)+':'+two(n%60);
};
const km=m=>(m/1000).toFixed(3).replace('.',',');
const empty={distance:0,energy:0,elapsed:0,moving:0,splits:[],trace:[],kind:'Corrida',status:'Pronto para começar'};
const elapsed=s=>s.elapsed+(s.since?Math.max(0,Date.now()-s.since)/1000:0);
const paused=s=>({...s,elapsed:elapsed(s),since:null,anchor:null,breakPath:true});

function Pocket({s,seconds,exit,screen}){
 const dialog=useRef();
 useEffect(()=>{const el=dialog.current;el.showModal();return ()=>el.close();},[]);
 return createPortal(<dialog ref={dialog} className="run-pocket" onCancel={exit}>
 <div><FiLock/><b>{clock(seconds)}</b><strong>{km(s.distance)} km</strong>
 <small>{s.status}</small><small>{screen?'Tela ativa':'A tela pode apagar'}</small>
 <label>Deslize para destravar
 <input type="range" defaultValue="0" min="0" max="100" onChange={e=>{if(+e.target.value>=94)exit();}}
 onPointerUp={e=>{e.target.value=0;}} onPointerCancel={e=>{e.target.value=0;}}/></label></div></dialog>,document.body);
}
export default function CardioPage(){
 const {accountId:id}=useExperience();
 const [s,render]=useState(()=>{
  const draft=readCardio(id);
  return draft?{...empty,...draft,status:draft.entry?'Aguardando envio':'Sessão recuperada · GPS pausado'}:{...empty,userId:id};
 });
 const ref=useRef(s),[weight,setWeight]=useState(null),[ready,setReady]=useState(false);
 const [screen,setScreen]=useState(false),[pocket,cover]=useState(false),[streets,map]=useState(false);
 const [notice,say]=useState(''),[busy,wait]=useState(false),[saved,success]=useState(false);
 const [voice,speak]=useState(false),[online,connect]=useState(navigator.onLine);
 const [,tick]=useState(0);
 const active=!!s.since,seconds=elapsed(s);
 const goal=Number(localStorage.getItem('pulse:run:'+id))||1000;
 const target=s.kind==='Corrida'?goal:1000;
 const pct=Math.floor(Math.round(s.distance)*100/target);
 const pace=s.distance?clock(Math.round(s.moving*1000/s.distance)):'—';
 const commit=useCallback(next=>{
  ref.current=next;render(next);
  if(next.uid&&!next.entry&&!persistCardio(paused(next)))say('Sem espaço local. Mantenha a página aberta para não perder o treino.');
 },[]);
 const pause=useCallback((message='Pausado')=>{
  if(!ref.current.since)return;
  commit({...paused(ref.current),status:message});
  cover(false);
 },[commit]);
 useEffect(()=>{
  let live=true;
  getCurrentUser().then(({data})=>{if(live&&String(data.id)===String(id)){setWeight(Number(data.weight)||0);setReady(true);}}).catch(()=>{if(live)say('Sem conexão com o perfil. Tente novamente ao voltar a rede.');});
  function network(){connect(navigator.onLine);}
  function sent(e){
   if(e.detail.cardioId!==ref.current.uid)return;
   if(e.detail.logDate===dayKey())sessionStorage.setItem('pulse:cardio:'+id,String(e.detail.calories));
   success(true);say('Salvo no diário!');playCue('spark');
  }
  window.addEventListener('gg-cardio-sync',sent);
  if(ref.current.entry&&!readCardio(id))success(true);
  window.addEventListener('online',network);window.addEventListener('offline',network);
  return ()=>{live=false;window.removeEventListener('gg-cardio-sync',sent);window.removeEventListener('online',network);window.removeEventListener('offline',network);};
 },[id]);

 useEffect(()=>{
  if(!active)return;
  let closed=false,lock,watch,pending=false,last=Date.now(),backup=last,generation=0;
  async function wake(){
   if(closed||document.hidden||!navigator.wakeLock||pending||lock)return;
   pending=true;
   try{
    const token=await navigator.wakeLock.request('screen');
    if(closed||document.hidden){await token.release();return;}
    lock=token;setScreen(true);
    token.addEventListener('release',()=>{if(lock===token){lock=null;if(!closed)setScreen(false);}});
   }catch{if(!closed)setScreen(false);}finally{pending=false;}
  }
  function stopGPS(){
   generation++;
   if(watch!=null)navigator.geolocation.clearWatch(watch);
   watch=null;
  }
  function gap(status){
   if(!closed&&ref.current.since)commit({...ref.current,anchor:null,breakPath:true,status});
  }
  function onFix(pos){
   const old=ref.current;
   if(closed||document.hidden||!old.since||pos.timestamp<old.since||Math.abs(Date.now()-pos.timestamp)>15000)return;
   last=Date.now();
   const next=advance(old,pos);
   commit(next);
   if(next.splits.length>old.splits.length){
    const n=next.splits.length;
    say(n+' km! Último km em '+clock(Math.round(next.splits[n-1]-(next.splits[n-2]||0)))+'.');
    playCue('spark');
    if(localStorage.getItem('gg:sounds')!=='off')navigator.vibrate?.([90,65,90]);
    if(voice&&window.speechSynthesis&&localStorage.getItem('gg:sounds')!=='off'){
     const utter=new SpeechSynthesisUtterance(n+(n===1?' quilômetro':' quilômetros'));
     utter.lang='pt-BR';utter.volume=Number(localStorage.getItem('gg:volume'))||.82;
     window.speechSynthesis.speak(utter);
    }
   }
  }
  function startGPS(){
   if(closed||document.hidden||!ref.current.since||watch!=null)return;
   last=Date.now();
   try{
    const version=++generation;
    watch=navigator.geolocation.watchPosition(pos=>{if(version===generation)onFix(pos);},err=>{
     if(closed||document.hidden||version!==generation)return;
     if(err.code===1)pause('Localização bloqueada. Permita o GPS e retome.');
     else gap('Sem sinal · procurando GPS');
    },{enableHighAccuracy:true,maximumAge:0,timeout:15000});
   }catch{pause('GPS indisponível. Confira as permissões.');}
  }
  function visibility(){
   stopGPS();
   gap(document.hidden?'GPS interrompido':'Reconectando ao GPS');
   if(document.hidden){lock?.release().catch(()=>{});lock=null;setScreen(false);}
   else{wake();startGPS();say('Tela oculta durante o treino. Trechos sem sinal ficaram fora da distância e das kcal.');}
  }
  function leave(){pause('Treino pausado ao sair');}
  wake();startGPS();
  const timer=setInterval(()=>{
   tick(n=>n+1);
   const time=Date.now();
   if(!document.hidden&&time-last>18000){gap('Sem sinal · procurando GPS');stopGPS();startGPS();}
   if(time-backup>5000&&ref.current.since){persistCardio(paused(ref.current));backup=time;}
  },500);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',leave);
  return ()=>{
   closed=true;clearInterval(timer);stopGPS();lock?.release().catch(()=>{});setScreen(false);
   document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',leave);
   if(ref.current.since)persistCardio(paused(ref.current));
  };
 },[active,voice,commit,pause]);

 function start(){
  if(ref.current.since||!ready)return;
  if(!navigator.geolocation){say('Este navegador não oferece GPS.');return;}
  const now=Date.now();
  const existing=readCardio(id);
  if(existing&&existing.uid!==s.uid){say('Outra sessão já existe. Reabra Cardio para recuperá-la.');return;}
  say('');commit({...s,weight:s.uid?s.weight:weight,stamp:s.stamp||now,uid:s.uid||(window.crypto?.randomUUID?.()||String(id)+'-'+now),since:now,status:'Buscando GPS…',anchor:null,breakPath:true});
 }
 async function finish(){
  if(active||!s.distance||busy)return;
  const entry=s.entry||{userId:id,type:'cardio',cardioId:s.uid,name:s.kind+' · '+km(s.distance)+' km',timestamp:s.stamp,logDate:dayKey(new Date(s.stamp)),
   distanceKm:+(s.distance/1000).toFixed(3),durationSeconds:Math.round(s.moving),elapsedSeconds:Math.round(seconds),
   calories:Math.round(s.energy),calorieSource:s.weight?'active-estimate':'unknown',splits:s.splits.map((t,i)=>Math.round(t-(s.splits[i-1]||0)))};
  const pending={...s,entry,status:'Aguardando envio'};
  if(!persistCardio(pending)){say('Não foi possível guardar no aparelho. Libere espaço e tente novamente.');return;}
  wait(true);commit(pending);
  if(!await syncCardio(id))say('Guardado neste aparelho. O envio será repetido ao reconectar ou reabrir o GabGym.');
  wait(false);
 }
 const started=!!s.uid;
 return <section className="run-lab" data-no-tab-swipe="" data-active-session={active}>

 <header><Link to="/treino" className="run-back">← {active?'Pausar':'Treino'}</Link><span><FiNavigation/> CARDIO</span><strong>{saved?'Concluído':active?'Ao vivo':started?'Resumo':'Ao ar livre'}</strong></header>
 {!started&&<div className="run-tabs">{['Corrida','Caminhada'].map(k=><button key={k} aria-pressed={s.kind===k} onClick={()=>commit({...s,kind:k})}>{k}</button>)}</div>}
 <section className="run-dash">
 <small>{s.kind} · {saved?'Salvo':started?s.status:'Distância'}</small>
 <h1>{km(s.distance)} <em>km</em></h1>
 <div className="run-goal"><span>{target.toLocaleString('pt-BR')} m · {s.kind==='Corrida'&&localStorage.getItem('pulse:run:'+id)?'sua meta':'referência'}</span><b>{pct}%</b></div>
 <div className="run-track"><i style={{width:Math.min(100,pct)+'%'}}/></div>
 <div className="run-numbers">{[['Sessão',clock(seconds)],['Em movimento',clock(s.moving)],['Ritmo / km',pace],['Kcal ativas ≈',(started?s.weight:weight)?Math.round(s.energy):'—']].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
 </section>
 {!started&&<><p>Mantenha a tela ligada e o GabGym aberto. Use o modo bolso. Bloquear o celular pode parar o GPS.</p>
 {ready&&!weight&&<Link to="/profile-form">Informe o peso para estimar calorias →</Link>}
 {'speechSynthesis' in window&&<label><input type="checkbox" checked={voice} onChange={e=>speak(e.target.checked)}/> Falar a distância a cada km</label>}</>}
 {active&&<small>{screen?'Tela ativa · mantenha o app visível':'Sem bloqueio de suspensão · a tela pode apagar'}</small>}
 {!online&&!saved&&<p>Sem internet · o resumo fica neste aparelho.</p>}
 {notice&&<p role="status">{notice}</p>}
 {saved?<Link className="run-main" to="/treino">Ver treino de hoje →</Link>:<div className="run-actions">
 {!s.entry&&<button className="run-main" disabled={!active&&!ready} onClick={()=>active?pause():start()}>{active?<><FiPause/> Pausar</>:<><FiPlay/> {started?'Retomar':'Iniciar '+s.kind.toLowerCase()}</>}</button>}
 {active?<button onClick={()=>cover(true)}><FiLock/> Modo bolso</button>:started&&<button disabled={busy||!s.distance} onClick={finish}><FiFlag/> {busy?'Enviando…':s.entry?'Tentar envio':'Finalizar e salvar'}</button>}
 </div>}
 {pocket&&active&&<Pocket s={s} seconds={seconds} exit={()=>cover(false)} screen={screen}/>}
 {started&&<><div className="run-goal"><b>Percurso</b><small>{s.moving?(s.distance*3.6/s.moving).toFixed(1).replace('.',',')+' km/h em média':'Aguardando movimento'}</small></div>
 {s.anchor||s.trace.length?<><RouteTrace lines={s.trace}/>
 {online&&<details onToggle={e=>map(e.currentTarget.open)}><summary>Ver ruas · OpenStreetMap</summary>
 <small>Ao abrir, o serviço recebe a área exibida. O diário guarda apenas os totais e parciais.</small>
 {streets&&<React.Suspense fallback={<p>Carregando mapa…</p>}><StreetMap lines={s.trace} anchor={s.anchor}/></React.Suspense>}</details>}</>:<small>O traçado aparece com sinal preciso e fica apenas nesta tela.</small>}
 {s.splits.map((t,i)=><div key={i} className="run-goal"><span>Km {i+1}</span><b>{clock(Math.round(t-(s.splits[i-1]||0)))}</b></div>)}
 {!active&&!saved&&!s.entry&&<button onClick={()=>{if(window.confirm('Descartar esta sessão sem salvar?')){removeCardio(id,s.uid);commit({...empty,userId:id,kind:s.kind});say('');}}}>Descartar sessão</button>}</>}
 <details><summary>Como funciona a contagem?</summary><p>O relógio da sessão desconta pausas manuais. Ritmo e calorias usam só trechos aceitos pelo GPS. Estimamos kcal ativas com peso, velocidade e duração de cada trecho, descontando o repouso. Sinal fraco, curvas e ladeiras podem alterar o resultado.</p>
 <a href="https://pacompendium.com/running/" target="_blank" rel="noreferrer">Compendium · Corrida ↗</a> · <a href="https://pacompendium.com/walking/" target="_blank" rel="noreferrer">Caminhada ↗</a></details>
 </section>;
}
const RouteTrace=React.memo(function RouteTrace({lines}){
 if(!lines.length)return <small>GPS conectado · comece a se mover.</small>;
 const points=lines.flat(),[lat,lon]=points[0];
 const xy=([y,x])=>[(x-lon)*Math.cos(lat*Math.PI/180),lat-y];
 let left=0,right=0,top=0,bottom=0;
 for(const p of points){const [x,y]=xy(p);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 const scale=Math.min(288/(right-left||1e-9),138/(bottom-top||1e-9));
 function point(p){const [x,y]=xy(p);return [160+(x-(left+right)/2)*scale,85+(y-(top+bottom)/2)*scale];}
 const [x,y]=point(points[points.length-1]);
 return <svg className="run-route" viewBox="0 0 320 170" aria-label="Traçado GPS desta sessão">{lines.map((line,i)=><polyline key={i} fill="none" stroke="#72ff92" strokeWidth="3" strokeLinejoin="round" points={line.map(p=>point(p).join(',')).join(' ')}/>)}<circle cx={x} cy={y} r="6" fill="white" stroke="#25c66a" strokeWidth="3"/></svg>;
});
