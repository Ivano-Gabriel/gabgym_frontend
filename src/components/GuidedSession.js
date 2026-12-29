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

};
const blocks=[
 {name:'Centro do corpo',focus:'Abdômen e estabilidade',pic:'/images/treino-3x.webp',moves:['abdomen-encolhimento','bird','prancha-isometrica']},
 {name:'Base forte',focus:'Pernas e glúteos',pic:'/images/treino-fem-5x.webp',moves:['squat','bridge','calf']},
 {name:'Empurrar e apoiar',focus:'Peito, ombros e tríceps',pic:'/barra.webp',moves:['flexao','shoulder','knee']}
];
const bodyweight={
 bird:{name:'Bird dog',description:'Em quatro apoios, estenda um braço e a perna oposta sem girar o quadril. Volte e alterne os lados.'},
 squat:{name:'Agachamento sem peso',description:'Com os pés apoiados, leve o quadril para trás, desça até uma altura confortável e volte devagar.'},
 bridge:{name:'Ponte no chão',description:'Deite com os joelhos dobrados e pés apoiados. Eleve o quadril sem arquear a lombar e desça com controle.'},
 calf:{name:'Elevação de panturrilha',description:'Em pé, com apoio na parede, eleve os calcanhares e volte lentamente.'},
 shoulder:{name:'Toque no ombro',description:'Em quatro apoios, toque o ombro oposto com uma mão. Alterne sem balançar o tronco.'},
 knee:{name:'Flexão com joelhos apoiados',description:'Mantenha uma linha entre joelhos, quadril e ombros. Flexione os cotovelos e empurre o chão. Se precisar, repita a versão na parede.'}
};
const push={name:'Flexão na parede',description:'Apoie as mãos na parede na altura do peito. Dobre os cotovelos, aproxime o peito e empurre devagar, mantendo o tronco alinhado.'};
export default function GuidedSession({home,user,onSaved}){
 const [gear,setGear]=useState('');
 const [index,shift]=useState(home?0:new Date().getDay());
 const [done,mark]=useState([]),[start,run]=useState(null),[elapsed,setElapsed]=useState(0),[now,tick]=useState(Date.now());
 const [busy,lock]=useState(false),[error,fail]=useState('');
 const saving=useRef(false);
 useEffect(()=>{if(start===null)return;const i=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(i);},[start]);
 const seconds=Math.floor((elapsed+(start===null?0:now-start))/1000);
 const block=blocks[index%blocks.length];
 const items=routines[gear]||[],moves=home?block.moves:!gear?[]:[0,1,2].map(i=>items[(index+i)%items.length]);
 const active=start!==null||elapsed>0;
 const pause=()=>{if(start!==null){setElapsed(elapsed+Date.now()-start);run(null);}};
 async function save(){
  if(saving.current||!done.length||!seconds)return;
  pause();saving.current=true;lock(true);fail('');
  try{
   await addDiaryLog({userId:user.id,type:'exercise',calorieSource:'estimate',name:(home?'Casa':'Musculação')+' · '+done.map(id=>(bodyweight[id]||library[id]||push).name).join(', '),durationSeconds:seconds,calories:sessionEnergy(user.weight,seconds),timestamp:Date.now(),logDate:dayKey()});
   setElapsed(0);mark([]);celebrate('Treino registrado! '+done.length+(done.length===1?' movimento concluído.':' movimentos concluídos.'));
   try{await onSaved();}catch{fail('Treino salvo. Reabra Treino para atualizar o total.');}
  }catch{fail('Falha ao salvar. Tente novamente.');}
  finally{saving.current=false;lock(false);}
 }
 if(home&&!gear)return <div className="home-blocks"><p>Escolha um foco. Cada bloco reúne três movimentos sem aparelhos.</p>{blocks.map((b,i)=><button key={b.name} onClick={()=>{shift(i);setGear('Casa');}}>
 <img alt="" src={b.pic}/><span>0{i+1} · {b.focus}</span><strong>{b.name} →</strong><small>{b.moves.map(k=>(bodyweight[k]||library[k]||push).name).join(' · ')}</small></button>)}</div>;
 if(!gear)return <section className="pulse-box">
  <h2>O que tem por aí?</h2><p>Escolha um equipamento para ver três exercícios.</p>
  <div className="gear-grid">{Object.keys(routines).map(k=><button type="button" data-cue="select" key={k} onClick={()=>setGear(k)}>{k}</button>)}</div>
 </section>;
 return <section className="pulse-box guided" data-active-session={active} data-saving-session={busy}>
 <div className="pulse-between"><h2>{home?block.name:gear}</h2>
 {!active&&<button onClick={()=>setGear('')}>Trocar</button>}</div>
 <img className="guide-cover" alt="" src={home?block.pic:'/barra.webp'}/>
 <p>{active?'Marque cada exercício ao concluir.':'Toque no nome para ver como fazer.'}</p>
 {moves.map(id=>{const ex=bodyweight[id]||library[id]||push;return <div className="pulse-move" key={id}>
 <button data-silent="" disabled={!active||busy} aria-label={'Concluir '+ex.name} aria-pressed={done.includes(id)} onClick={()=>{mark(done.includes(id)?done.filter(k=>k!==id):[...done,id]);playCue(done.includes(id)?'back':'send');}}>{done.includes(id)?'✓':'○'}</button>
 <details onToggle={e=>{if(!e.currentTarget.open)e.currentTarget.querySelector('video')?.pause();}}><summary>{ex.image&&<img loading="lazy" src={ex.image} alt=""/>}{ex.name}</summary><p>{ex.description}</p>{ex.localVideo&&<video controls playsInline preload="none" src={ex.localVideo}/>}</details></div>;})}
 {!active&&!home&&<button type="button" onClick={()=>shift(index+1)}>Variar exercícios ↻</button>}
 {active&&<><div className="pulse-between"><strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong><small>{user.weight?'≈ '+sessionEnergy(user.weight,seconds)+' kcal · ':''}{Math.floor(done.length/3*100)}%</small></div>
 <Meter label="Movimentos concluídos" value={done.length/3*100}/></>}
 <div className="pulse-row"><button className="pulse-go" disabled={busy} onClick={()=>{if(start!==null)pause();else{const n=Date.now();tick(n);run(n);}}}>{start!==null?'Pausar':active?'Retomar':'Começar agora'}</button>
 {active&&<button disabled={busy||!seconds||!done.length} onClick={save}>Salvar treino</button>}</div>
 {active&&<small>Mantenha esta página aberta até salvar. O gasto é aproximado.</small>}
 {error&&<p role="alert">{error}</p>}</section>;
}
