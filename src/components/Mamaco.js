import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';

export default function Mamaco({settings,logs,totals,goal}){
  const [open,setOpen]=useState(false);
  const movement=logs.filter(x=>['exercise','cardio'].includes(x.type));
  const last=movement[movement.length-1];
  const message=settings.workout&&last?'Treino registrado! Quer rever os exercícios?':
    settings.workout?'Bora começar? Escolha um músculo e veja como treinar.':
    settings.food?'Sem balança? Monte seu prato por porções.':'Vamos conferir seu dia?';
  useEffect(()=>{
    const escape=e=>{if(e.key==='Escape')setOpen(false);};
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[]);
  return createPortal(<aside className="mm-float" aria-label="Mamaco">
    <button type="button" aria-label={open?'Fechar Mamaco':'Abrir Mamaco'} aria-expanded={open} onClick={()=>setOpen(!open)}>
      <img alt="" src="/mamaco-real.webp" width="78" height="78"/>
      {open&&<strong>×</strong>}
    </button>
    {open&&<div><b>MAMACO</b><h2>{message}</h2>
      {settings.workout&&<><p>{last?'Último registro de hoje • '+last.name:'Sem treinos registrados hoje.'}</p>
        <Link to="/treino">Ver mapa muscular e treinos →</Link></>}
      {settings.food&&<><p>Hoje • {totals.calories} kcal registradas e {totals.water} ml de água.
        {goal?' Referência diária do painel • '+goal+' kcal.':''}</p>
        <Link to="/alimentacao">Montar prato por porções →</Link></>}
      {settings.weight&&<Link to="/perfil">Conferir evolução →</Link>}
      {settings.coach&&<Link to="/meu-personal">Falar com meu personal →</Link>}
    </div>}
  </aside>,document.body);
}
