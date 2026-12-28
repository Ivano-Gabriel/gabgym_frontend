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
 const [gear,setGear]=useState(home?'Casa':'Halteres');
 const [index,shift]=useState(home?0:new Date().getDay());
 const [done,mark]=useState([]),[start,run]=useState(null),[elapsed,setElapsed]=useState(0),[now,tick]=useState(Date.now());
 const [busy,lock]=useState(false),[error,fail]=useState('');
 const saving=useRef(false);
 useEffect(()=>{if(start===null)return;const i=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(i);},[start]);
 const seconds=Math.floor((elapsed+(start===null?0:now-start))/1000);
 const items=routines[gear],moves=[0,1,2].map(i=>items[(index+i)%items.length]);
 const active=start!==null||elapsed>0;
 const pause=()=>{if(start!==null){setElapsed(elapsed+Date.now()-start);run(null);}};
 async function save(){
  if(saving.current)return;
  pause();saving.current=true;lock(true);fail('');
  try{
   await addDiaryLog({userId:user.id,type:'exercise',calorieSource:'estimate',name:(home?'Casa':'Musculação')+' · '+done.map(id=>(library[id]||push).name).join(', '),durationSeconds:seconds,calories:sessionEnergy(user.weight,seconds),timestamp:Date.now(),logDate:dayKey()});
   setElapsed(0);mark([]);celebrate('Treino registrado! '+done.length+' movimentos concluídos.');
   try{await onSaved();}catch{fail('Treino salvo. Reabra Treino para atualizar o total.');}
  }catch{fail('Falha ao salvar. Tente novamente.');}
  finally{saving.current=false;lock(false);}
 }
 return <section className="pulse-box" data-active-session={active}>
 <h2>{home?'Em casa · sem aparelhos':'Sugestão de hoje'}</h2>
 {!home&&<><p>Qual equipamento você tem?</p><div className="pulse-row">{Object.keys(routines).slice(0,-1).map(k=><button type="button" disabled={active} aria-pressed={gear===k} key={k} onClick={()=>setGear(k)}>{k}</button>)}</div></>}
 <p>Abra o movimento para ver como fazer. Marque o que concluiu no seu ritmo.</p>
 {moves.map(id=>{const ex=library[id]||push;return <div className="pulse-move" key={id}>
 <button disabled={!active||busy} aria-label={'Concluir '+ex.name} aria-pressed={done.includes(id)} onClick={()=>{mark(done.includes(id)?done.filter(k=>k!==id):[...done,id]);playCue('send');}}>{done.includes(id)?'✓':'○'}</button>
 <details><summary>{ex.name} {ex.localVideo?'▷':'+'}</summary><p>{ex.description}</p>{ex.localVideo&&<video controls playsInline preload="none" src={ex.localVideo}/>}</details></div>;})}
 {!active&&<button type="button" onClick={()=>shift(index+1)}>Variar exercícios ↻</button>}
 <div className="pulse-between"><strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong><small>{user.weight?'≈ '+sessionEnergy(user.weight,seconds)+' kcal · ':''}{Math.round(done.length/3*100)}%</small></div>
 <Meter label="Movimentos concluídos" value={done.length/3*100}/>
 <div className="pulse-row"><button className="pulse-go" disabled={busy} onClick={()=>{if(start!==null)pause();else{const n=Date.now();tick(n);run(n);}}}>{start!==null?'Pausar':active?'Retomar':'Começar agora'}</button>
 {active&&<button disabled={busy||!seconds||!done.length} onClick={save}>Salvar treino</button>}</div>
 {active&&<small>Mantenha esta página aberta até salvar. O gasto é aproximado.</small>}
 {error&&<p role="alert">{error}</p>}</section>;
}
