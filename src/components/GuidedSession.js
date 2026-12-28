import {sessionEnergy} from '../utils/sessionEnergy';
import React,{useState,useEffect,useRef} from 'react';
import {EXERCISE_LIBRARY as library} from '../data/workoutDatabase';
import {dayKey} from '../utils/nutrition';
import {addDiaryLog} from '../services/apiService';
import {Meter,celebrate} from './Pulse';
import {playCue} from './Sound';

const routines={
 Halteres:['desenvolvimento-halteres','rosca-alternada-halteres','elevacao-lateral','rosca-martelo','elevacao-frontal'],
 'Barra livre':['agachamento-livre','remada-curvada-barra','rosca-direta-barra','stiff-barra','encolhimento-barra'],
 Polia:['triceps-corda-polia','remada-baixa-polia','coice-cabo','crossover-polia-alta','puxada-frente'],
 'Máquinas':['leg-press','cadeira-extensora','mesa-flexora','cadeira-adutora','cadeira-abdutora'],
 Casa:['flexao','abdomen-encolhimento','prancha-isometrica','panturrilha-em-pe','elevacao-quadril']
};
const push={name:'Flexão na parede',description:'Apoie as mãos na parede na altura do peito. Dobre os cotovelos, aproxime o peito e empurre devagar, mantendo o tronco alinhado.'};
export default function GuidedSession({home,user,onSaved}){
 const [gear,setGear]=useState(home?'Casa':'');
 const [index,shift]=useState(home?0:new Date().getDay());
 const [done,mark]=useState([]),[start,run]=useState(null),[elapsed,setElapsed]=useState(0),[now,tick]=useState(Date.now());
 const [busy,lock]=useState(false),[error,fail]=useState('');
 const saving=useRef(false);
 useEffect(()=>{if(start===null)return;const i=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(i);},[start]);
 const seconds=Math.floor((elapsed+(start===null?0:now-start))/1000);
 const items=routines[gear]||[],moves=!gear?[]:[0,1,2].map(i=>items[(index+i)%items.length]);
 const active=start!==null||elapsed>0;
 const pause=()=>{if(start!==null){setElapsed(elapsed+Date.now()-start);run(null);}};
 async function save(){
  if(saving.current||!done.length||!seconds)return;
  pause();saving.current=true;lock(true);fail('');
  try{
   await addDiaryLog({userId:user.id,type:'exercise',calorieSource:'estimate',name:(home?'Casa':'Musculação')+' · '+done.map(id=>(library[id]||push).name).join(', '),durationSeconds:seconds,calories:sessionEnergy(user.weight,seconds),timestamp:Date.now(),logDate:dayKey()});
   setElapsed(0);mark([]);celebrate('Treino registrado! '+done.length+(done.length===1?' movimento concluído.':' movimentos concluídos.'));
   try{await onSaved();}catch{fail('Treino salvo. Reabra Treino para atualizar o total.');}
  }catch{fail('Falha ao salvar. Tente novamente.');}
  finally{saving.current=false;lock(false);}
 }
 if(!gear)return <section className="pulse-box">
  <h2>O que tem por aí?</h2><p>Escolha um equipamento para ver três exercícios.</p>
  <div className="gear-grid">{Object.keys(routines).slice(0,-1).map(k=><button type="button" data-cue="select" key={k} onClick={()=>setGear(k)}>{k}</button>)}</div>
 </section>;
 return <section className="pulse-box guided" data-active-session={active} data-saving-session={busy}>
 <div className="pulse-between"><h2>{home?'Sem aparelhos':gear}</h2>
 {!active&&!home&&<button onClick={()=>setGear('')}>Trocar</button>}</div>
 <p>{active?'Marque cada exercício ao concluir.':'Toque no nome para ver como fazer.'}</p>
 {moves.map(id=>{const ex=library[id]||push;return <div className="pulse-move" key={id}>
 <button data-silent="" disabled={!active||busy} aria-label={'Concluir '+ex.name} aria-pressed={done.includes(id)} onClick={()=>{mark(done.includes(id)?done.filter(k=>k!==id):[...done,id]);playCue('send');}}>{done.includes(id)?'✓':'○'}</button>
 <details onToggle={e=>{if(!e.currentTarget.open)e.currentTarget.querySelector('video')?.pause();}}><summary>{ex.name}</summary><p>{ex.description}</p>{ex.localVideo&&<video controls playsInline preload="none" src={ex.localVideo}/>}</details></div>;})}
 {!active&&<button type="button" onClick={()=>shift(index+1)}>Variar exercícios ↻</button>}
 {active&&<><div className="pulse-between"><strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong><small>{user.weight?'≈ '+sessionEnergy(user.weight,seconds)+' kcal · ':''}{Math.floor(done.length/3*100)}%</small></div>
 <Meter label="Movimentos concluídos" value={done.length/3*100}/></>}
 <div className="pulse-row"><button className="pulse-go" disabled={busy} onClick={()=>{if(start!==null)pause();else{const n=Date.now();tick(n);run(n);}}}>{start!==null?'Pausar':active?'Retomar':'Começar agora'}</button>
 {active&&<button disabled={busy||!seconds||!done.length} onClick={save}>Salvar treino</button>}</div>
 {active&&<small>Mantenha esta página aberta até salvar. O gasto é aproximado.</small>}
 {error&&<p role="alert">{error}</p>}</section>;
}
