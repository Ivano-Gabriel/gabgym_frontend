import {cues} from '../data/trainingCues';
import {pageTop} from '../utils/pageTop';
import {MuscleMap,movementFocus} from './MuscleAtlas';
import LazyLoadVideo from './LazyLoadVideo';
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
 {name:'Centro do corpo',focus:'Abdômen e estabilidade',pic:'/training/weights.webp',moves:['abdomen-encolhimento','bird','prancha-isometrica']},
 {name:'Base forte',focus:'Pernas e glúteos',pic:'/training/bell.webp',moves:['squat','bridge','calf']},
 {name:'Empurrar e apoiar',focus:'Peito, ombros e tríceps',pic:'/training/bar.webp',moves:['flexao','shoulder','knee']}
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
 const [step,go]=useState(0);
 const met=home?3:3.5;
 const [index,shift]=useState(home?0:new Date().getDay());
 const [done,mark]=useState([]),[start,run]=useState(null),[elapsed,setElapsed]=useState(0),[now,tick]=useState(Date.now());
 const [busy,lock]=useState(false),[error,fail]=useState('');
 const saving=useRef(false);
 useEffect(()=>{if(start===null)return;const i=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(i);},[start]);
 const seconds=Math.max(0,Math.floor((elapsed+(start===null?0:now-start))/1000));
 const block=blocks[index%blocks.length];
 const items=routines[gear]||[],moves=home?block.moves:!gear?[]:[0,1,2].map(i=>items[(index+i)%items.length]);
 const active=start!==null||elapsed>0;
 const pause=()=>{if(start!==null){setElapsed(elapsed+Date.now()-start);run(null);}};
 async function save(){
  if(saving.current||!done.length||!seconds)return;
  pause();saving.current=true;lock(true);fail('');
  try{
   await addDiaryLog({userId:user.id,type:'exercise',calorieSource:'estimate',name:(home?'Casa':'Musculação')+' · '+done.map(id=>(bodyweight[id]||library[id]||push).name).join(', '),durationSeconds:seconds,met,trainingDetails:done.map(id=>({id,name:(bodyweight[id]||library[id]||push).name})),calories:sessionEnergy(user.weight,seconds,met),timestamp:Date.now(),logDate:dayKey()});
   setElapsed(0);mark([]);celebrate('Treino registrado! '+done.length+(done.length===1?' movimento concluído.':' movimentos concluídos.'));
   try{await onSaved();}catch{fail('Treino salvo. Reabra Treino para atualizar o total.');}
  }catch{fail('Falha ao salvar. Tente novamente.');}
  finally{saving.current=false;lock(false);}
 }
 const groups={bird:'abdomen',squat:'quadriceps',bridge:'gluteos',calf:'panturrilhas',shoulder:'abdomen',knee:'peito',flexao:'peito'};
 const photo=['weights','rack','bar','studio'];
 const exercise=id=>bodyweight[id]||library[id]||push;
 if(home&&!gear)return <div className="home-blocks"><p>Escolha seu foco. Cada bloco tem três movimentos sem aparelhos.</p>{blocks.map((b,i)=><button key={b.name} onClick={()=>{shift(i);setGear('Casa');pageTop();}}>
 <img alt="" src={b.pic}/><span>0{i+1} · {b.focus}</span><strong>{b.name} →</strong><small>{b.moves.map(k=>exercise(k).name).join(' · ')}</small></button>)}</div>;
 if(!gear)return <section className="home-blocks equipment">
  <p>Escolha o equipamento para começar com três movimentos.</p>
  {Object.entries(routines).map(([k,ids],i)=><button data-cue="select" key={k} onClick={()=>{setGear(k);pageTop();}}>
   <img alt="" src={'/training/'+photo[i]+'.webp'}/><span>0{i+1} / 04</span><strong>{k} →</strong><small>{exercise(ids[index%ids.length]).name} e mais dois</small>
  </button>)}
 </section>;
 const id=moves[step],ex=exercise(id),focus=groups[id]||movementFocus(ex);
 const progress=done.length*100/moves.length;
 function complete(){
  if(!active||busy)return;
  if(done.includes(id)){mark(done.filter(k=>k!==id));playCue('back');return;}
  const finished=[...done,id];
  mark(finished);playCue('send');
  const next=moves.findIndex(k=>!finished.includes(k));
  if(next>=0){go(next);requestAnimationFrame(()=>document.querySelector('.move-detail')?.scrollIntoView?.({block:'start'}));}
 }
 return <section className="guided lab-session" data-active-session={active} data-saving-session={busy}>
 <div className="session-photo"><img alt="" src={home?block.pic:'/training/studio.webp'}/>
 <small>{home?block.name:gear} · {done.length} DE 3</small>
 <strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>
 <span>{user.weight>0?'≈ '+sessionEnergy(user.weight,seconds,met)+' kcal · ':''}{Math.floor(progress)}% concluído</span>
 <Meter label="Movimentos concluídos" value={progress}/></div>
 <div className="lab-line">
 <button className="lab-primary" disabled={busy} onClick={()=>{if(start!==null)pause();else{const n=Date.now();tick(n);run(n);}}}>{start!==null?'Pausar':active?'Retomar':'Começar agora'}</button>
 {active?<button disabled={busy||!seconds||!done.length} onClick={save}>Salvar treino</button>:<button onClick={()=>{go(0);setGear('');}}>Trocar</button>}</div>
 {error&&<p role="alert">{error}</p>}
 {active&&<small>Mantenha a tela aberta até salvar. O gasto é estimado.</small>}
 <div className="move-list">{moves.map((k,i)=><button key={k} aria-pressed={step===i} onClick={()=>{go(i);document.querySelector('.move-detail')?.scrollIntoView?.({block:'start'});}}>
 <b>{done.includes(k)?'✓':'0'+(i+1)}</b>{exercise(k).name}</button>)}</div>
 {!active&&!home&&<button onClick={()=>{go(0);shift(index+1);}}>Variar exercícios ↻</button>}
 <article className="move-detail" key={id}><small>MOVIMENTO 0{step+1}</small><h2>{ex.name}</h2>
 <p>{cues[id]||ex.description}</p>
 {ex.localVideo&&<LazyLoadVideo src={ex.localVideo}/>}
 <MuscleMap user={user} focus={focus}/>
 {active&&<button className="lab-primary" data-silent="" disabled={busy} aria-pressed={done.includes(id)} onClick={complete}>{done.includes(id)?'Desfazer conclusão':'Concluir '+ex.name}</button>}
 </article>
 {active&&<button disabled={busy||!seconds||!done.length} onClick={save}>Salvar treino · {done.length}/3</button>}
 </section>;
}
