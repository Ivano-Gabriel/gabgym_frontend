import React,{useRef,useState} from 'react';
import {MuscleMap,movementFocus} from './MuscleAtlas';
import {EXERCISE_LIBRARY} from '../data/workoutDatabase';
import {efforts,sessionEnergy} from '../utils/sessionEnergy';
import {dayKey} from '../utils/nutrition';
import {addDiaryLog} from '../services/apiService';
import {celebrate} from './Pulse';
import {playCue} from './Sound';

const types={'Corpo inteiro':'peito','Costas e bíceps':'costas','Peito e tríceps':'peito','Pernas':'quadriceps','Glúteos':'gluteos','Ombros':'ombros','Braços':'biceps','Abdômen':'abdomen','Superior':'peito','Inferior':'quadriceps'};
const exercises=Object.values(EXERCISE_LIBRARY);
export default function TrainingLog({user,onSaved}){
 const [type,choose]=useState('Corpo inteiro'),[hours,setHours]=useState('0'),[minutes,setMinutes]=useState('45');
 const [met,intensity]=useState(3.5),[rows,update]=useState([]),[manual,override]=useState('');
 const [focus,highlight]=useState('peito'),[group,pick]=useState('peito');
 const [busy,lock]=useState(false),[error,fail]=useState('');
 const saving=useRef(false);
 const [version,reset]=useState(0);
 function refocus(ex){
  highlight(movementFocus(ex));pick(ex.muscleGroup);reset(n=>n+1);
 }
 const duration=Number(hours)*60+Number(minutes);
 const hasWeight=user.weight>0&&user.weight<=350;
 const kcal=manual!==''?Number(manual):sessionEnergy(user.weight,duration*60,met);
 const volume=rows.reduce((n,r)=>n+r.sets*r.reps*r.kg,0);
 function change(i,patch){update(rows.map((r,j)=>i===j?{...r,...patch}:r));}
 function add(ex){
  update([...rows,{id:ex.id,name:ex.name,sets:'',reps:'',kg:''}]);
  refocus(ex);
 }
 async function save(e){
  e.preventDefault();
  if(saving.current)return;
  if(!Number.isInteger(duration)||duration<1||duration>600)return fail('Informe de 1 minuto a 10 horas.');
  if(rows.some(r=>Boolean(r.sets)!==Boolean(r.reps)||(r.kg!==''&&!r.sets)))return fail('Inclua séries e repetições juntas para registrar a carga.');
  const trainingDetails=rows.map(r=>({...r,sets:Number(r.sets),reps:Number(r.reps),kg:r.kg===''?null:Number(r.kg)}));
  saving.current=true;lock(true);fail('');
  try{
   await addDiaryLog({userId:user.id,type:'exercise',name:type+' · '+duration+' min · '+efforts.find(x=>x.met===met).label,
    durationSeconds:duration*60,trainingDetails,met,calories:kcal,calorieSource:manual!==''?'manual':hasWeight?'estimate':'unknown',timestamp:Date.now(),logDate:dayKey()});
  }catch{saving.current=false;lock(false);playCue('alert');fail('O treino não foi salvo. Confira a conexão e tente de novo.');return;}
  celebrate('Treino registrado! '+duration+' min'+(volume?' · '+volume.toLocaleString('pt-BR')+' kg de volume':''));
  await onSaved();
 }
 return <form className="train-log" onSubmit={save} data-saving-session={busy}>
 <fieldset disabled={busy}>
 <div className="session-photo"><img src="/training/rest.webp" alt=""/><small>SESSÃO DE HOJE</small>
 <strong>{duration||0} min</strong><span>{hasWeight||manual!==''?(manual===''?'≈ ':'')+kcal+' kcal'+(manual===''?' estimadas':' informadas'):'Adicione o peso no perfil para estimar kcal'}</span></div>
 <label>Tipo de treino<select value={type} onChange={e=>{const v=e.target.value;choose(v);refocus({muscleGroup:types[v]});}}>{Object.keys(types).map(k=><option key={k}>{k}</option>)}</select></label>
 <div className="lab-line">{[15,30,45,60,90].map(m=><button type="button" key={m} aria-pressed={duration===m} onClick={()=>{setHours(String(Math.floor(m/60)));setMinutes(String(m%60));}}>{m} min</button>)}</div>
 <div className="lab-line"><label>Horas<input type="number" min="0" max="10" inputMode="numeric" value={hours} onChange={e=>setHours(e.target.value)}/></label>
 <label>Minutos<input type="number" min="0" max="59" inputMode="numeric" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label></div>
 <b>Esforço médio</b><div className="lab-line">{efforts.map(e=><button key={e.met} type="button" aria-pressed={met===e.met} onClick={()=>intensity(e.met)}>{e.label}</button>)}</div>
 <small>Leve para calistenia suave, peso corporal para exercícios sem carga, moderado ou intenso para musculação.</small><details><summary>Como estimamos • Usar valor do relógio</summary>
 <p>Estimativa total da sessão, incluindo repouso. Usamos {met.toLocaleString('pt-BR')} MET × peso em kg × horas de treino. Desconte pausas longas. A carga entra no volume, não nas calorias.</p>
 <a href="https://pacompendium.com/conditioning-exercise/" target="_blank" rel="noreferrer">Compendium 2024 ↗</a>
 <label>Calorias do relógio (opcional)<input type="number" min="0" max="5000" inputMode="numeric" value={manual} onChange={e=>override(e.target.value)}/></label></details>
 <h2>O que você treinou?</h2><p>Toque em uma região para buscar exercícios. Detalhar as séries é opcional.</p>
 <MuscleMap key={focus+version} focus={focus} user={user} onPick={pick}>
 <select value="" aria-label="Adicionar exercício" onChange={e=>add(EXERCISE_LIBRARY[e.target.value])}>
 <option value="" disabled>+ Adicionar exercício</option>
 {['Da região','Outros exercícios'].map((title,i)=><optgroup key={title} label={title}>{exercises.filter(ex=>(ex.muscleGroup===group)===(i===0)).map(ex=><option key={ex.id} value={ex.id}>{ex.name}</option>)}</optgroup>)}</select></MuscleMap>
 <button type="button" onClick={()=>update([...rows,{name:'',sets:'',reps:'',kg:''}])}>+ Exercício fora da lista</button>
 {rows.map((r,i)=><div className="log-set" key={i}><div className="lab-line">{r.id?<button type="button" onClick={()=>{refocus(EXERCISE_LIBRARY[r.id]);document.querySelector(".train-log .body-lab")?.scrollIntoView?.({block:"center"});}}>{r.name}</button>:<input required pattern=".*\S.*" maxLength={60} aria-label="Nome do exercício" placeholder="Nome do exercício" value={r.name} onChange={e=>change(i,{name:e.target.value})}/>}
 <button type="button" aria-label={'Excluir '+r.name} onClick={()=>update(rows.filter((_,k)=>k!==i))}>×</button></div>
 <div className="lab-line">{[['sets','Séries',100],['reps','Reps',500],['kg','Carga (kg)',1000]].map(([k,label,max])=><label key={k}>{label}<input type="number" inputMode={k==='kg'?'decimal':'numeric'} value={r[k]} min={k==='kg'?0:1} max={max} step={k==='kg'?0.01:1} onChange={e=>change(i,{[k]:e.target.value})}/></label>)}</div></div>)}
 {volume>0&&<b>Volume total · {volume.toLocaleString('pt-BR')} kg</b>}
 {error&&<p role="alert">{error}</p>}
 <button type="submit" className="lab-primary">{busy?'Salvando…':'Salvar treino'}</button>
 </fieldset></form>;
}
