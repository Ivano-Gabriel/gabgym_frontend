import React,{useState} from 'react';
import {EXERCISE_LIBRARY} from '../data/workoutDatabase';
import {weeklyMuscles} from '../utils/weeklyMuscles';
import {readWorkoutSessions} from '../utils/workoutPlans';
import LazyLoadVideo from './LazyLoadVideo';

const zones=[
  ['peito','Peito',26,22],['ombros','Ombros',13,21],['biceps','Bíceps',37,29],
  ['antebraco','Antebraços',11,38],['abdomen','Abdômen',26,34],
  ['quadriceps','Quadríceps',19,56],['adutores-abdutores','Adutores e abdutores',32,51],
  ['trapezio','Trapézio',74,16],['costas','Costas',74,28],
  ['triceps','Tríceps',86,28],['gluteos','Glúteos',74,46],
  ['posterior-coxa','Posterior de coxa',68,57],['panturrilhas','Panturrilhas',81,73]
];
export default function MuscleAtlas({userId,simple,expanded}){
  const [group,setGroup]=useState('peito');
  const [video,setVideo]=useState(null);
  const back=zones.find(z=>z[0]===group)[2]>50;
  const [stats,setStats]=useState(null);
  const choose=id=>{setGroup(id);setVideo(null);};
  return <details open={expanded} className="gg-pocket gg-atlas" onToggle={e=>{
    if(e.currentTarget.open){
      try{setStats(weeklyMuscles(readWorkoutSessions(userId)));}
      catch{setStats(null);}
    }
    else setVideo(null);
  }}>
    <summary>Mapa muscular e vídeos</summary>
    <div className="pulse-row pulse-side"><button aria-pressed={!back} onClick={()=>choose('peito')}>Frente</button><button aria-pressed={back} onClick={()=>choose('costas')}>Costas</button></div>
    <div className="pulse-anatomy">
    <div className="pulse-parts">{zones.filter(z=>(z[2]>50)===back).map(([id,label])=><button key={id} onClick={()=>choose(id)} aria-pressed={group===id}>{label}</button>)}</div>
    <div className={back?"gg-figure rear":"gg-figure"}>
      <img src="/atlas.webp" width="1024" height="1024" loading="lazy" alt="Modelo muscular de frente e de costas"/>
      {zones.filter(z=>(z[2]>50)===back).map(([id,label,x,y])=><button type="button" key={id} aria-label={label} aria-pressed={group===id}
        style={{left:(x-(back?50:0))*2+'%',top:y+'%'}} onClick={()=>choose(id)}/>)}
    </div>
    </div><select aria-label="Grupo muscular" value={group} onChange={e=>choose(e.target.value)}>
      {zones.map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </select>
    {stats&&<div className="gg-week">
      <div className="pulse-track"><i style={{width:(stats.total?100*(stats.counts[group]||0)/stats.total:0)+'%'}}/></div>
      <strong>{stats.total?Math.round(100*(stats.counts[group]||0)/stats.total)+'% das séries classificadas':'Sem séries classificadas'}</strong>
      <p>Desde segunda • {stats.counts[group]||0} de {stats.total} séries concluídas nas fichas deste navegador. {stats.unknown} sem grupo identificado.</p>
      <small>Conta apenas o grupo principal do catálogo. Não mede ativação muscular. Registros rápidos ficam de fora.</small>
    </div>}
    {Object.values(EXERCISE_LIBRARY).filter(ex=>ex.muscleGroup===group).map(ex=><div key={ex.id}>
      <button className="gg-demo" type="button" aria-expanded={video===ex.id} onClick={()=>setVideo(video===ex.id?null:ex.id)}>
        {video===ex.id?'−':'▶'} {ex.name}</button>
      {video===ex.id&&<LazyLoadVideo src={ex.localVideo}/>}
    </div>)}
  </details>;
}
