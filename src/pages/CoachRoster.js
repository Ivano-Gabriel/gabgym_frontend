import React from 'react';
import {FiArrowUpRight,FiSearch,FiMessageCircle,FiUserPlus,FiLink} from 'react-icons/fi';
import {FaDumbbell,FaUtensils} from 'react-icons/fa';
import './CoachRoster.css';

const name=s=>s.name?.trim()||s.username;
const compact=s=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const date=d=>d.slice(5).split('-').reverse().join('/');
const hasRecord=d=>d.workouts>0||d.meals>0;

// Count completed days only. A new student without prior logs has no known absence.
export function quietDays(s){
  const today=s.days?.at(-1)?.date;
  if(!today||!s.lastActive||s.firstAccess)return null;
  return Math.floor((Date.parse(today)-Date.parse(s.lastActive))/86400000);
}
export const quiet=s=>quietDays(s)>=3;
const options=[
  ['all','Todos',()=>true],
  ['reply','Responder',s=>s.needsReply],
  ['quiet','Sem registro há 3+ dias',quiet],
  ['access','Primeiro acesso pendente',s=>s.firstAccess],
  ['today','Aula hoje',s=>s.nextDate&&s.nextDate===s.days?.at(-1)?.date],
  ['goal','Sem meta',s=>!s.target&&!s.firstAccess],
  ['diet','Dieta enviada',s=>s.foodStatus==='PENDING']
];
function status(s){
  if(s.firstAccess)return 'Primeiro acesso pendente';
  const days=quietDays(s);
  if(days===0)return 'Registro hoje';
  if(days===1)return 'Registro ontem';
  if(days>1)return days+' dias sem registro';
  return s.days?.some(hasRecord)?'Com registro na semana':'Sem registros na semana';
}
function Student({s,go,chat}){
  const person=name(s);
  const open=section=>go(chat?'Chat':'Alunos',s.id,section);
  const initials=person.split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase();
  const today=s.days?.at(-1)?.date;
  return <article className="cr-person">
    <button className="cr-open" onClick={()=>open(chat?'Conversa':'Diário')}>
      <span className="pc-avatar" aria-hidden="true">{initials}</span>
      <span className="cr-title">
        <strong>{person}</strong>
        <small>@{s.username}</small>
      </span>
      {s.needsReply&&<b>Responder</b>}<FiArrowUpRight/>
    </button>
    {chat?<button className="cr-preview" onClick={()=>open('Conversa')}>{s.lastMessage||'Iniciar conversa'}</button>:<>
      <div className="cr-facts">
        <span>{status(s)}</span>
        {s.nextDate&&s.nextDate>=today&&<span>{s.nextDate===today?'Aula hoje':'Aula '+date(s.nextDate)}</span>}
        {s.foodStatus==='PENDING'&&<span>Dieta enviada</span>}
        {s.streak>0&&<span>{s.streak===1?'1 dia':s.streak+' dias'} em sequência</span>}
      </div>
      <div className="cr-actions">
        <button aria-label={'Treino de '+person} onClick={()=>open('Planos')}>
          <span><FaDumbbell/> Treino</span>
          <b>{s.workoutDays??'–'}{s.target?' de '+s.target:''} {s.target===1||(!s.target&&s.workoutDays===1)?'dia':'dias'}</b>
        </button>
        <button aria-label={'Dieta de '+person} onClick={()=>open('Dieta')}>
          <span><FaUtensils/> Dieta</span>
          <b>{s.foodDays??'–'} de 7 dias</b>
        </button>
        <button aria-label={'Conversa com '+person} onClick={()=>open('Conversa')}><FiMessageCircle/>Conversa</button>
      </div>
    </>}
  </article>;
}

export default function CoachRoster({rows,tab,go,create,filters,setFilters}){
  const chat=tab==='Chat';
  const {filter='all',query=''}=filters;
  const terms=compact(query).replace(/^@/,'').split(/\s+/);
  const available=options.slice(0,chat?2:options.length);
  const matches=available.find(([key])=>key===filter)?.[2]||available[0][2];
  const filtered=rows.filter(s=>{
    const key=compact(name(s)+' '+s.username);
    return matches(s)&&terms.every(t=>key.includes(t));
  });
  return <section className="cr-roster" aria-label={chat?'Conversas com alunos':'Lista de alunos'}>
    <div className="pt-banner" style={{'--pt-img':chat?'url(/coach/6.webp)':'url(/coach/5.webp)'}}>
      <small>{chat?rows.filter(s=>s.needsReply).length+' para responder':rows.length+' na turma'}</small>
      <h2>{chat?'Conversas':'Meus alunos'}</h2>
    </div>
    {!chat&&<div className="cr-add">
      <button className="pc-primary" onClick={create}><FiUserPlus/>Criar conta de aluno</button>
      <button className="pc-back" onClick={()=>go('Convidar')}><FiLink/>Convidar aluno</button>
    </div>}
    {rows.length===0?<p>Nenhum aluno vinculado ainda.</p>:<>
      <label className="cr-search"><FiSearch/><input type="search" aria-label="Buscar aluno" placeholder="Nome ou @usuário" value={query} onChange={e=>setFilters({filter,query:e.target.value})}/></label>
      <div className="cr-filters" role="group" aria-label="Filtrar alunos">
        {available.map(([key,label,test])=>{
          const n=rows.filter(test).length;
          return (n>0||key===filter)?<button key={key} aria-pressed={filter===key} onClick={()=>setFilters({query,filter:key===filter?'all':key})}>{label} <b>{n}</b></button>:null;
        })}
      </div>
      <p role="status">{filtered.length?filtered.length+(filtered.length===1?' aluno':' alunos')+(chat?'':' · Registros dos últimos 7 dias'):'Nenhum aluno encontrado.'}</p>
      {!filtered.length&&<button className="pc-back" onClick={()=>setFilters({})}>Limpar filtros</button>}
      {filtered.map(s=><Student key={s.linkId} {...{s,chat,go}}/>)}
    </>}
  </section>;
}
