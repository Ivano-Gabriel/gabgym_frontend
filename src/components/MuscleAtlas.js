import {cues} from '../data/trainingCues';
import {getAtividades} from '../services/apiService';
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
 ['trapezio','Trapézio superior','M116 62 L117 88 L89 88Z','Eleva e estabiliza a escápula durante os encolhimentos.'],
];
const rear=[
 ['trapezio','Trapézio','M379 58 L363 62 Q359 77 335 86 Q365 100 379 148Z','Controla as escápulas ao elevar e puxar os ombros.'],
 ['ombros','Deltoide posterior','M346 90 Q308 80 309 126 L332 116 Q336 101 346 90Z','Leva o braço para trás, como no crucifixo invertido.'],
 ['costas','Dorsal','M335 119 Q352 139 370 123 L378 148 L377 186 Q347 169 342 150Z','Puxa o braço em direção ao tronco nas puxadas e remadas.'],
 ['costas','Lombar','M345 168 Q362 177 379 192 L379 211 L338 211Z','Ajuda a manter o tronco estável nos movimentos do quadril.'],
 ['triceps','Tríceps','M330 117 Q308 116 304 147 L304 163 L316 173 Q337 142 330 117Z','Estende o cotovelo em empurradas e extensões.'],
 ['antebraco','Antebraço','M304 162 Q288 181 293 231 L305 232 Q321 184 318 172Z','Ajuda a sustentar a carga nas remadas.'],
 ['gluteos','Glúteos','M351 219 L379 211 L379 254 Q347 260 330 245Z','Estendem o quadril na ponte e na subida do agachamento.'],
 ['posterior-coxa','Posteriores da coxa','M328 253 L375 259 Q365 316 357 346 L334 346 Q324 288 328 253Z','Participam da flexão do joelho e da extensão do quadril.'],
 ['panturrilhas','Panturrilha','M332 348 L354 347 Q363 374 356 395 L342 441 L331 444 Q330 410 323 385Z','Eleva o calcanhar ao ficar na ponta dos pés.'],
 ['adutores-abdutores','Abdutores','M338 211 L370 211 Q346 222 332 243Z','Ajudam a afastar as pernas e estabilizar o quadril.']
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
const femaleFront=[
 'M131 95 Q119 89 109 94 Q104 107 97 118 Q94 143 112 141 L131 139Z',
 'M105 89 Q71 88 73 128 Q80 119 94 116Z',
 'M91 118 Q76 128 68 151 L78 169 Q90 150 91 118Z',
 'M68 153 Q54 177 53 230 L61 231 Q64 210 76 181 L78 170Z',
 'M132 148 L114 150 Q110 179 117 214 L132 217Z',
 'M101 153 L114 151 Q110 177 117 214 L94 206 Q114 182 101 153Z',
 'M86 248 Q79 281 93 318 L111 316 Q119 280 107 252Z',
 'M108 253 L129 257 Q126 286 114 314 L115 284Z',
 'M118 70 L118 90 L98 88Z',
];
const femaleRear=[
 'M379 62 L368 61 Q365 80 354 85 Q376 102 379 134Z',
 'M350 90 Q320 91 320 125 Q334 105 350 103Z',
 'M340 128 Q354 144 373 126 L378 143 L377 179 Q349 160 345 147Z',
 'M351 153 Q362 174 379 179 L379 205 L341 205 Q357 185 351 153Z',
 'M335 118 Q318 129 315 154 L327 168 Q338 142 335 118Z',
 'M315 155 Q301 175 301 231 L309 231 L327 169Z',
 'M349 219 L379 207 L377 252 L329 248Z',
 'M330 251 L375 259 L356 332 L337 332Z',
 'M337 337 L355 337 Q367 379 346 410 L339 446 L332 446 Q332 417 326 389 Q322 361 337 337Z',
 'M340 208 L370 207 Q346 217 330 246Z'
];
const findZone=focus=>[...front,...rear].find(z=>z[1]===focus)||[...front,...rear].find(z=>z[0]===focus)||front[0];
export function movementFocus(ex){
 if(ex.id==='crucifixo-invertido')return 'Deltoide posterior';
 if(ex.id==='cadeira-abdutora')return 'Abdutores';
 return ex.muscleGroup;
}
export function MuscleMap({user,focus='peito',onPick,children}){
 const initial=findZone(focus);
 const [selected,set]=useState(initial);
 const [female,toggle]=useState(()=>{
  try{return sessionStorage.getItem('atlas:'+user?.id)||user?.gender||'male';}catch{return user?.gender||'male';}
 });
 const isFemale=female==='female';
 const start=useRef(null);
 const back=rear.includes(selected),zones=back?rear:front,axis=back?379:132;
 const [,title,,tip]=selected;
 const highlight=isFemale?(back?femaleRear:femaleFront)[zones.indexOf(selected)]:selected[2];
 function choose(zone){
  set(zone);
  onPick?.(zone[0],zone[1]);
 }
 function flip(side){if(side!==back)choose(side?rear[2]:front[0]);}
 function model(value){
  toggle(value);
  try{sessionStorage.setItem('atlas:'+user?.id,value);}catch{}
 }
 return <section className="body-lab" data-no-tab-swipe="">
 <div className="model-tabs">{['male','female'].map(k=><button key={k} type="button" aria-pressed={k===female} onClick={()=>model(k)}>{k==='female'?'Feminino':'Masculino'}</button>)}</div>
 <div className="atlas-stage">
 <svg key={String(back)} viewBox={(axis-115)+' 6 230 485'} aria-label="Seleção muscular"
 onTouchStart={e=>{const p=e.touches[0];start.current=[p.clientX,p.clientY];}}
 onTouchEnd={e=>{if(!start.current)return;const p=e.changedTouches[0];if(Math.abs(p.clientX-start.current[0])>55&&Math.abs(p.clientY-start.current[1])<42)flip(!back);start.current=null;}}>
 <image href={isFemale?'/atlas-f.webp':'/atlas.webp'} width="512" height="512" style={{filter:isFemale?'none':'hue-rotate(133deg)'}}/>
 {zones.map((zone,i)=>{
 const [,label,path]=zone,d=isFemale?(back?femaleRear:femaleFront)[i]:path;
 return <g key={label} role="button" aria-label={label} tabIndex="0" aria-pressed={zone===selected} onClick={()=>choose(zone)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(zone);}}}>
 <path d={d}/><path d={d} transform={'translate('+axis*2+' 0) scale(-1 1)'}/></g>})}
 <path pointerEvents="none" fill="#38ff7e" opacity=".2" d={highlight}/>
 <path pointerEvents="none" fill="#38ff7e" opacity=".2" transform={'translate('+axis*2+' 0) scale(-1 1)'} d={highlight}/>
 </svg>
 <div><small>{back?'COSTAS':'FRENTE'} · {initial===selected?'FOCO':'SELEÇÃO'}</small><h2 aria-live="polite">{title}</h2><p>{tip}</p>
 <button type="button" onClick={()=>flip(!back)}>↻ {back?'Ver frente':'Ver costas'}</button>
 {initial!==selected&&<button type="button" onClick={()=>choose(initial)}>Voltar ao foco</button>}
 </div></div>
 <select aria-label="Grupo muscular" value={[...front,...rear].indexOf(selected)} onChange={e=>choose([...front,...rear][e.target.value])}>
 {[front,rear].map((side,j)=><optgroup label={j?'Costas':'Frente'} key={j}>{side.map((zone,i)=><option key={i} value={j?front.length+i:i}>{zone[1]}</option>)}</optgroup>)}</select>
 {children}
 </section>;
}
export default function MuscleAtlas({userId,user}){
 const [area,setArea]=useState('Peitoral'),[group,setGroup]=useState('peito'),[video,show]=useState(null);
 const [entries,update]=useState([]);
 React.useEffect(()=>{
  let mounted=true;
  if(typeof getAtividades==='function')getAtividades(userId)?.then(r=>{if(mounted&&Array.isArray(r.data))update(r.data);}).catch(()=>{});
  return ()=>{mounted=false;};
 },[userId]);
 const stats=useMemo(()=>weeklyMuscles([...readWorkoutSessions(userId),...entries.filter(e=>e.type==='exercise'&&Array.isArray(e.trainingDetails)).map(e=>({
  recordedAt:e.timestamp,exercises:e.trainingDetails.map(row=>({name:row.name,sets:Array.from({length:Math.min(100,Number(row.sets)||0)},()=>({done:true}))}))
 }))]),[userId,entries]);
 const count=stats.counts[group]||0,pct=stats.total?Math.floor(100*count/stats.total):0;
 const exercises=Object.values(EXERCISE_LIBRARY).filter(ex=>ex.muscleGroup===group&&(group!=='adutores-abdutores'||(area==='Abdutores')===(ex.id==='cadeira-abdutora')));
 return <MuscleMap user={user} onPick={(key,label)=>{setGroup(key);setArea(label);show(null);}}>
 <p>Toque no músculo ou deslize para virar.</p>
 {stats.total>0&&<><b>{pct}% das séries da semana</b><div className="pulse-track"><i style={{width:pct+'%'}}/></div>
 <small>{count} de {stats.total} séries com grupo identificado desde segunda. A porcentagem representa volume de séries, não ativação.</small></>}
 <h3>{exercises.length} movimentos do grupo</h3>
 {exercises.map(ex=><article key={ex.id}>
 <button type="button" aria-expanded={video===ex.id} onClick={()=>show(video===ex.id?null:ex.id)}>
 <img alt="" loading="lazy" src={ex.image||'/gym.webp'}/>{ex.name}<span>{video===ex.id?'−':'▷'}</span></button>
 {video===ex.id&&<><p>{cues[ex.id]||ex.description}</p><LazyLoadVideo src={ex.localVideo}/><Technique exercise={ex}/></>}
 </article>)}
 </MuscleMap>;
}
