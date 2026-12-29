import React,{useMemo,useRef,useState} from 'react';
import {EXERCISE_LIBRARY} from '../data/workoutDatabase';
import {weeklyMuscles} from '../utils/weeklyMuscles';
import {readWorkoutSessions} from '../utils/workoutPlans';
import LazyLoadVideo from './LazyLoadVideo';

// One anatomical half in the 512px source coordinate system, mirrored about each midline.
const front=[
 ['peito','Peitoral','M132 94 Q112 85 97 94 Q86 107 87 121 Q101 139 126 131 Q133 129 132 115Z','Aproxima os braços à frente do tronco, como no supino.'],
 ['ombros','Deltoide anterior','M104 89 C76 84 60 99 63 128 Q76 116 86 122 Q88 102 104 89Z','Ajuda a elevar o braço à frente e a empurrar acima da cabeça.'],
 ['biceps','Bíceps','M81 119 Q64 119 58 140 L56 161 L69 172 Q87 157 86 130Z','Dobra o cotovelo. Na rosca, observe se o tronco está balançando.'],
 ['antebraco','Antebraço','M55 159 C44 177 44 191 47 232 L58 232 Q61 210 70 193 L71 172Z','Participa da pegada e controla o punho.'],
 ['abdomen','Reto abdominal','M132 134 L111 134 Q104 167 117 217 L132 222Z','Participa da flexão do tronco e da estabilidade na prancha.'],
 ['abdomen','Oblíquos','M89 128 L111 135 Q104 178 117 217 L92 212 Q104 174 89 151Z','Ajudam a controlar a rotação e a inclinação do tronco.'],
 ['quadriceps','Quadríceps','M82 255 L104 257 L118 318 Q115 334 107 347 L87 347 Q76 316 82 255Z','Estende o joelho ao subir de um agachamento.'],
 ['adutores-abdutores','Adutores','M104 257 L129 261 Q125 307 110 341 L116 315Z','Aproximam as coxas. Procure a cadeira adutora na lista.'],
 ['trapezio','Trapézio superior','M116 62 L117 88 L89 88Z','Eleva e estabiliza a escápula durante os encolhimentos.']
];
const rear=[
 ['trapezio','Trapézio','M379 58 L363 62 Q359 77 335 86 Q365 100 379 148Z','Controla as escápulas ao elevar e puxar os ombros.'],
 ['ombros','Deltoide posterior','M346 90 Q308 80 309 126 L332 116 Q336 101 346 90Z','Leva o braço para trás, como no crucifixo invertido.'],
 ['costas','Dorsal','M333 111 L350 96 Q371 115 379 147 L379 192 Q354 172 343 165 L333 142Z','Puxa o braço em direção ao tronco nas puxadas e remadas.'],
 ['costas','Lombar','M345 168 Q362 177 379 192 L379 211 L338 211Z','Estabiliza o tronco. Os vídeos abaixo são do grupo costas em geral.'],
 ['triceps','Tríceps','M330 117 Q308 116 304 147 L304 163 L316 173 Q337 142 330 117Z','Estende o cotovelo em empurradas e extensões.'],
 ['antebraco','Antebraço','M304 162 Q288 181 293 231 L305 232 Q321 184 318 172Z','Ajuda a sustentar a carga nas remadas.'],
 ['gluteos','Glúteos','M338 211 L379 211 L379 254 Q347 260 330 245Z','Estendem o quadril na ponte e na subida do agachamento.'],
 ['posterior-coxa','Posteriores da coxa','M328 253 L375 259 Q365 316 357 346 L334 346 Q324 288 328 253Z','Participam da flexão do joelho e da extensão do quadril.'],
 ['panturrilhas','Panturrilha','M332 348 L354 347 Q363 374 356 395 L342 441 L331 444 Q330 410 323 385Z','Eleva o calcanhar ao ficar na ponta dos pés.']
];
function Technique({exercise}){
 const main=/^(supino|agachamento|remada|puxada|desenvolvimento|leg-press|levantamento|stiff|good-morning|triceps-mergulho)/.test(exercise.id);
 return <div className="technique">
 <b>{main?'Para o início da sessão':'Para complementar a sessão'}</b>
 <p>{main?'Se este for seu movimento prioritário, faça depois do aquecimento, enquanto estiver descansado.':'Pode entrar depois dos movimentos principais. Se for a prioridade do seu treino, ajuste a ordem com seu treinador.'}</p>
 <p>Use uma resistência que permita controlar o movimento. Se a execução mudar, reduza a carga ou as repetições.</p>
 <a href="https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/weight-training/art-20045842" target="_blank" rel="noreferrer">Guia de execução · Mayo Clinic ↗</a>
 </div>;
}
export default function MuscleAtlas({userId}){
 const [back,turn]=useState(false),[index,select]=useState(0),[video,show]=useState(null);
 const start=useRef(null),zones=back?rear:front,axis=back?379:132;
 const [group,title,,tip]=zones[index]||zones[0];
 const stats=useMemo(()=>weeklyMuscles(readWorkoutSessions(userId)),[userId]);
 const count=stats.counts[group]||0,pct=stats.total?Math.floor(100*count/stats.total):0;
 function choose(i){select(i);show(null);}
 function flip(side){turn(side);choose(side?2:0);}
 const exercises=Object.values(EXERCISE_LIBRARY).filter(ex=>ex.muscleGroup===group);
 return <section className="body-lab" data-no-tab-swipe="">
 <div className="pulse-row pulse-side"><button aria-pressed={!back} onClick={()=>flip(false)}>Frente</button><button aria-pressed={back} onClick={()=>flip(true)}>Costas</button></div>
 <div className="atlas-stage">
 <svg key={String(back)} viewBox={(axis-115)+' 6 230 485'} aria-label="Seleção muscular" onTouchStart={e=>{const p=e.touches[0];start.current=[p.clientX,p.clientY];}} onTouchEnd={e=>{if(!start.current)return;const p=e.changedTouches[0];if(Math.abs(p.clientX-start.current[0])>55&&Math.abs(p.clientY-start.current[1])<42)flip(!back);start.current=null;}}>
 <image href="/atlas.webp" width="512" height="512" style={{filter:'hue-rotate(133deg)'}}/>
 {zones.map(([key,label,d],i)=><g key={label} role="button" aria-label={label} tabIndex="0" aria-pressed={index===i} onClick={()=>choose(i)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(i);}}}>
 <path d={d}/><path d={d} transform={'translate('+axis*2+' 0) scale(-1 1)'}/></g>)}
 </svg>
 <div><small>ÁREA SELECIONADA</small><h2>{title}</h2><p>{tip}</p>
 <b>{stats.total?pct+'% das séries':'Sem séries na semana'}</b><div className="pulse-track"><i style={{width:pct+'%'}}/></div>
 <small>{count} de {stats.total} séries classificadas nas fichas deste aparelho, desde segunda. O percentual é do grupo principal, não mede ativação.</small>
 <button onClick={()=>flip(!back)}>↻ Virar corpo</button></div>
 </div>
 <p>Toque no músculo ou deslize a figura para virar.</p>
 <select aria-label="Grupo muscular" value={index} onChange={e=>choose(Number(e.target.value))}>{zones.map(([,name],i)=><option key={name} value={i}>{name}</option>)}</select>
 <h3>{exercises.length} movimentos do grupo</h3>
 {exercises.map(ex=><article key={ex.id}>
 <button type="button" aria-expanded={video===ex.id} onClick={()=>show(video===ex.id?null:ex.id)}>
 <img alt="" loading="lazy" src={ex.image||'/gym.webp'}/>{ex.name}<span>{video===ex.id?'−':'▷'}</span></button>
 {video===ex.id&&<><p>{ex.description}</p><LazyLoadVideo src={ex.localVideo}/><Technique exercise={ex}/></>}
 </article>)}
 </section>;
}
