import {feedback} from './feedback';
import Ember from './Ember';
import React,{useState,useEffect,useRef} from 'react';
import {Link} from 'react-router-dom';

import {dayKey,summarizeDay} from '../utils/nutrition';
import {suggestDailyGoals} from '../utils/nutritionGoals';
import {persistWeightMeasurement} from '../utils/weightProgress';
import {getCurrentUser,getAtividades,updateUser} from '../services/apiService';
import {computeStreak,activeDay} from '../utils/streak';
import {playCue} from './Sound';

const fmt=n=>Math.round(n).toLocaleString('pt-BR');
export function Meter({value,label,max=100,actual}){
 const n=Math.max(0,Math.min(100,value));
 return <div className="pulse-track" role="progressbar" aria-label={label} aria-valuenow={actual??Math.floor(n)} aria-valuemin="0" aria-valuemax={max}><i style={{width:n+'%'}}/></div>;
}
function useMinute(){
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{const i=setInterval(()=>setNow(new Date()),15000);return ()=>clearInterval(i);},[]);
 return now;
}
function Clock({now}){
 const pct=Math.floor((now.getHours()*60+now.getMinutes())/14.4);
 return <div className="pulse-clock" style={{'--accent':'hsl('+(155+pct*1.3)+' 82% 73%)'}}>
 <time>{now.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'})} · {now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</time><Meter label="Dia transcorrido" value={pct}/> Dia {pct}%</div>;
}
export function SettingsPulse(){
 const now=useMinute();
 const [result,setResult]=useState(''),[user,setUser]=useState(null);
 async function load(test){
  setResult('Conectando…');
  const start=performance.now();
  try{
   const {data}=await getCurrentUser();
   if(!data?.id)throw Error();
   if(!test)setUser(data);
   setResult(test?Math.round(performance.now()-start)+' ms · leitura do perfil':'');
  }catch{setResult('Sem resposta. Tente outra vez.');}
 }
 return <section className="pulse-box"><Clock now={now}/>
 <div className="pulse-row"><button type="button" disabled={result==='Conectando…'} onClick={()=>load(false)}>Calcular metas</button>
 <button type="button" disabled={result==='Conectando…'} onClick={()=>load(true)}>Testar conexão</button></div>
 <small aria-live="polite">{result}</small>
 {user&&<Setup user={user} close={()=>setUser(null)}/>}</section>;
}
const steps=['Qual é seu ponto de partida?','Como é sua rotina?','Qual é seu objetivo?','Qual desafio te anima?'];
const levels=[['sedentary','Passo o dia sentado'],['light','Me mexo um pouco'],['moderate','Treino com frequência'],['very_active','Minha rotina é intensa']];
const aims=[['maintain-weight','Manter peso'],['gain-muscle','Ganhar massa'],['lose-fat','Perder gordura']];
export const challenges=[['250','Leve'],['500','Médio'],['750','Alto'],['','Sem meta']];
function Setup({user,close}){
 const [step,go]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const key='gabgym:burn-goal:'+user.id;
 const [p,set]=useState(()=>Object.fromEntries(['height','weight','gender','age','activityLevel','objective'].map(k=>[k,user[k]||''])));
 const [burn,setBurn]=useState(()=>localStorage.getItem(key)||'');
 const edit=(k,v)=>set({...p,[k]:v});
 const goals=suggestDailyGoals(p);
 const options=(k,items)=><div className="pulse-row">{items.map(([id,name])=><button type="button" key={id} aria-pressed={k?p[k]===id:burn===id} onClick={()=>k?edit(k,id):setBurn(id)}>{name}{!k&&id?' · '+id+' kcal':''}</button>)}</div>;
 async function submit(e){
  e.preventDefault();
  if(busy)return;
  if(step<3){go(step+1);return;}
  setBusy(true);
  try{
   await updateUser(user.id,{...p,age:+p.age,height:+p.height,weight:+p.weight});
   localStorage.setItem(key,burn);
   if(goals){
    for(const k of ['daily','water'])localStorage.removeItem('gabgym:'+k+'-goal:'+user.id);
    for(const k of ['protein','carbs','fat'])localStorage.removeItem('gabgym:macro-goal:'+user.id+':'+k);
   }
   persistWeightMeasurement(user.id,+p.weight,dayKey());
   localStorage.setItem('pulse:done:'+user.id,'1');
   window.location.reload();
  }catch{setBusy(false);setError('Confira os dados e tente salvar novamente.');}
 }
 return <form onSubmit={submit} className="pulse-box pulse-setup">
 <div className="pulse-between"><b>SEU PLANO · {step+1}/4</b><button type="button" disabled={busy} onClick={close}>Agora não</button></div>
 <Meter label="Etapas" value={(step+1)*25}/>
 <div key={step} className="pulse-enter"><h2>{steps[step]}</h2>
 {step===0&&<><div className="pulse-row">{[['weight','Peso (kg)',30,350],['height','Altura (cm)',100,250],['age','Idade',18,100]].map(([k,label,min,max])=><label key={k}>{label}<input required type="number" min={min} max={max} step={k==='age'?1:0.1} inputMode={k==='age'?'numeric':'decimal'} value={p[k]} onChange={e=>edit(k,e.target.value)}/></label>)}</div>
 <p>Sexo usado na fórmula de repouso</p>{options('gender',[['female','Feminino'],['male','Masculino']])}
 <small>Estimativa para adultos. Na gestação ou amamentação, pule esta etapa e procure orientação individual.</small></>}
 {step===1&&options('activityLevel',levels)}
 {step===2&&options('objective',aims)}
 {step===3&&<>{options(null,challenges)}
 <p>Cardio e musculação ajudam no gasto diário. Sua rotina já entra no cálculo de manutenção.</p>
 {goals?<><b>{fmt(goals.calories)} kcal/dia · alimentação</b><p>Repouso ≈ {fmt(goals.resting)} · Manutenção ≈ {fmt(goals.maintenance)} kcal/dia.</p><small>Estimativa educativa. Ao aplicar, as referências automáticas de alimentação e água substituem as manuais neste aparelho.</small></>:<p>Sem estimativa segura para esses dados. Consulte um profissional.</p>}</>}
 </div>
 {error&&<p role="alert">{error}</p>}
 <div className="pulse-row">{step>0&&<button type="button" disabled={busy} onClick={()=>go(step-1)}>Voltar</button>}
 <button className="pulse-go" disabled={busy||![p.gender,p.activityLevel,p.objective,true][step]}>{step===3?'Aplicar plano':'Continuar →'}</button></div></form>;
}
export function celebrate(message,cue='spark'){
 playCue(cue);feedback(message,'success',{autoClose:3000});
}
function Count({value}){
 const [shown,set]=useState(0);
 const current=useRef(0);
 useEffect(()=>{
  if(!window.matchMedia||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   set(value);current.current=value;return;
  }
  const from=current.current,start=performance.now();
  let frame;
  function tick(time){
   const t=Math.min(1,Math.max(0,(time-start)/760));
   current.current=Math.round(from+(value-from)*(1-(1-t)**3));
   set(current.current);
   if(t<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
 },[value]);
 return <b>{shown}%</b>;
}
export function Energy({value,goal,training=false,userId,children}){
 const percent=goal?Math.floor(value*100/goal):0;
 const prev=useRef({value,goal});
 useEffect(()=>{
  let old=prev.current;prev.current={value,goal};
  if(training&&userId){
   const key='pulse:cardio:'+userId;
   const last=Number(sessionStorage.getItem(key));sessionStorage.removeItem(key);
   if(last>0)old={value:value-last,goal};
  }
  if(!goal||old.goal!==goal||value<=old.value)return;
  if(value>=goal&&old.value<goal)celebrate(training?'Meta alcançada! '+fmt(value)+' kcal em movimento.':'Referência alcançada. Continue registrando normalmente.',training?'brass':'spark');
  else if(percent>=80&&old.value<goal*.8){playCue('progress');feedback('Registro salvo · '+percent+'% da referência.','info');}
 },[goal,value,training,percent,userId]);
 return <section className={'pulse-energy '+(percent>=80?'pulse-near':'')}>
 <img src={training?'/barra.webp':'/food.webp'} alt=""/>
 <h1>{training?'Treino de hoje':'Alimentação'}<em>.</em></h1>
 <div className="pulse-number" key={value}>{fmt(value)} <span>kcal {training?'em movimento':'consumidas'}</span></div>
 {goal?<><div className="pulse-between"><span>Referência · {fmt(goal)} kcal</span><Count value={percent}/></div><Meter label={training?'Desafio diário':'Calorias consumidas'} value={value*100/goal} max={goal} actual={Math.min(goal,value)}/></>:<Link to="/configuracoes">Calcular minhas metas →</Link>}
 {children}</section>;
}
export function recentDays(history,today,now){
 const days=new Set(history.filter(l=>activeDay([l])).map(l=>l.logDate||dayKey(new Date(l.timestamp))));
 return Array.from({length:Math.max(7,days.size+2)},(_,i)=>{
  const date=new Date(now);date.setDate(date.getDate()-i);
  return {date,done:i===0?activeDay(today):days.has(dayKey(date))};
 });
}
export function DayPulse({user,logs,settings}){
 const now=useMinute(),today=dayKey(now),id=user.id;
 const [history,setHistory]=useState(null);
 const nextToggle=useRef(0);
 const [motion,animate]=useState(null);
 const compactKey='pulse:compact:'+id;
 const [compact,collapse]=useState(()=>localStorage.getItem(compactKey)==='1');
 const [setup,show]=useState(()=>!localStorage.getItem('pulse:done:'+id)&&(!suggestDailyGoals(user)||localStorage.getItem('gabgym:burn-goal:'+id)===null));
 useEffect(()=>{
  let live=true;
  if(typeof getAtividades==='function')Promise.resolve(getAtividades(id)).then(r=>{if(live&&Array.isArray(r?.data))setHistory(r.data);}).catch(()=>{});
  return ()=>{live=false;};
 },[id,today]);
 const days=recentDays(history||[],logs,now);
 const {days:count,atRisk}=computeStreak(days.map(d=>d.done));
 const week=days.slice(0,7).reverse(),pct=Math.round(week.filter(d=>d.done).length*100/7);
 useEffect(()=>{
  if(!history)return;
  const key='pulse:streak:'+id,prior=Number(localStorage.getItem(key));
  if(count>prior&&!atRisk&&!localStorage.getItem(key+today)){
   celebrate(count===1?'Primeiro registro da sequência!':count+' dias seguidos! Boa, mito!',count%7===0?'punk':count%3===0?'brass':'spark');
   localStorage.setItem(key+today,'1');
  }else if(!count&&prior){playCue('back');feedback('Nova sequência, no seu ritmo.','info');}
  localStorage.setItem(key,String(count));
 },[count,atRisk,id,history,today]);
 const name=(user.name||user.username||'').split(/[ @]/)[0];
 const hour=now.getHours(),total=summarizeDay(logs);
 const moves=logs.filter(l=>['exercise','cardio'].includes(l.type)).length;
 const summary=[settings.food&&total.meals&&total.meals+(total.meals===1?' alimento':' alimentos'),settings.food&&total.water&&fmt(total.water)+' ml',settings.workout&&moves&&moves+(moves===1?' atividade':' atividades')].filter(Boolean).join(' · ');
 return <>
 {setup&&(settings.food||settings.workout)&&<Setup user={user} close={()=>{localStorage.setItem('pulse:done:'+id,'1');show(false);}}/>}
 <section className="pulse-box pulse-today">
 <Clock now={now}/>
 <h2>{hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite'}{name?', '+name:''}!</h2>
 <Link className="day-pills" to="/historico">{(summary||'Seu dia começa aqui').split(' · ').map(label=><span key={label}>{label.endsWith(' ml')?'Água · '+label:label}</span>)}</Link>
 {history&&<><button type="button" className={'pulse-streak'+(compact?' folded':'')} aria-expanded={!compact} data-motion={motion} data-silent="" onClick={()=>{
  const now=performance.now();
  if(now<nextToggle.current)return;
  nextToggle.current=now+300;
  animate(compact?'lift':'land');
  if(compact)playCue('fire');
  collapse(!compact);
  localStorage.setItem(compactKey,compact?'0':'1');
 }}>
 <Ember/>
 <span><strong>{count} {count===1?'dia':'dias'}</strong> {atRisk?'Registre hoje para continuar':'de sequência'}<small>Últimos 7 dias · {pct}%</small></span><span className="fold-label">{compact?'Abrir':'Fechar'} {compact?'⌄':'⌃'}</span></button>
 {!compact&&<div className="ember-details">
 <Meter value={pct} label="Constância semanal"/>
 <div className="pulse-week">{week.map(({date,done})=><span key={dayKey(date)} className={done?'done':''} aria-label={dayKey(date)+(done?' registrado':' sem registro')}>{'DSTQQSS'[date.getDay()]}<b>{date.getDate()}</b></span>)}</div>
 </div>}</>}
 </section></>;
}
