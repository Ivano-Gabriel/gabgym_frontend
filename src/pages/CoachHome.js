import React,{useState} from 'react';
import {quiet} from './CoachRoster';
import {
  FiArrowRight,FiArrowUpRight,FiCalendar,FiChevronRight,FiCreditCard,
  FiMessageCircle,FiUserCheck,FiUserPlus,FiUsers
} from 'react-icons/fi';
import {FaDumbbell,FaUtensils} from 'react-icons/fa';
import './CoachHome.css';

const studentName=s=>s.name?.trim()||s.username;
const names=rows=>rows.slice(0,2).map(studentName).join(', ')+(rows.length>2?' +'+(rows.length-2):'');
const currentDay=s=>s.days?.at(-1);
const days=n=>n===1?'1 dia':n+' dias';

// Keep the dashboard and the drill-down lists on exactly the same denominators.
export function metrics(active){
  function group(check){
    const result={done:[],remaining:[],unknown:[]};
    for(const student of active){
      const value=check(student);
      result[value==null?'unknown':value?'done':'remaining'].push(student);
    }
    return result;
  }
  return {
    engagement:group(s=>currentDay(s)?currentDay(s).workouts>0||currentDay(s).meals>0:null),
    recorded:group(s=>s.workoutDays!=null?s.workoutDays>0:null),
    training:group(s=>s.target>0&&s.workoutDays!=null?s.workoutDays>=Number(s.target):null),
    food:group(s=>currentDay(s)?.meals!=null?currentDay(s).meals>0:null),
    payments:group(s=>['PAID','DUE'].includes(s.payment)?s.payment==='PAID':null),
    streak:group(s=>s.streak!=null?s.streak>0:null)
  };
}

function Card({kind,title,period,Icon,image,group,onClick,goal=false}){
  const {done,remaining,unknown}=group;
  const hero=kind==='students';
  const total=done.length+remaining.length;
  const percent=total?Math.round(100*done.length/total):null;
  const students=remaining.length?remaining:unknown.length?unknown:done;
  const status=remaining.length?(goal?'Em andamento':'Sem registro'):
    unknown.length?(goal?'Sem meta':'Sem dados'):goal?'Meta atingida':'Com registro';
  return <button type="button" className={'ch-card ch-'+kind} onClick={onClick}>
    <img alt="" className="ch-bg" src={'/coach/'+image+'.webp'}/>
    <span className="ch-kicker"><Icon/>{period}<FiArrowUpRight/></span>
    <strong className="ch-title">{title}{hero&&<em>.</em>}</strong>
    {total?<><span className="ch-number">{percent}<span>%</span></span>
      <span className="ch-result">{done.length} de {total} {hero?'com treino ou alimentação':goal?'na meta':'com registro'}</span>
      <span className="ch-track" aria-hidden="true"><span style={{width:percent+'%'}}/></span></>:
      <span className="ch-result">Sem dados</span>}
    <span className="ch-context">{status} · {names(students)}</span>
    {goal&&remaining.length>0&&unknown.length>0&&
      <span className="ch-context">Sem meta · {names(unknown)}</span>}
  </button>;
}

function Payments({group,today,month,onClick}){
  const {done,remaining,unknown}=group;
  const count=done.length+remaining.length;
  const overdue=remaining.filter(s=>s.dueDate&&s.dueDate<today);
  const people=overdue.length?overdue:remaining.length?remaining:count?done:unknown;
  const status=overdue.length?'Em atraso':remaining.length?'Em aberto':count?'Em dia':'Configurar';
  return <button type="button" className="ch-payment" onClick={onClick}>
    <img alt="" className="ch-bg" src="/coach/money.jpg" loading="lazy"/>
    <FiCreditCard/>
    <span><strong>Pagamentos</strong>
      <small>{count?done.length+' de '+count+' em dia · ':''}{month}</small>
      <small>{status} · {names(people)}</small>
    </span>
    <FiChevronRight/>
  </button>;
}

function Alert({Icon,title,rows,onClick}){
  if(!rows.length)return null;
  return <button type="button" className="ch-alert" onClick={onClick}>
    <Icon/><span><strong>{title}</strong><small>{names(rows)}</small></span>
    <b>{rows.length}</b><FiChevronRight/>
  </button>;
}

function Rhythm({active,go}){
  const [selected,set]=useState('');
  const dates=active.find(s=>s.days?.length)?.days.map(d=>d.date)||[];
  if(dates.length!==7)return null;
  const breakdown=dates.map(date=>{
    const tracked=active.filter(s=>s.days?.some(d=>d.date===date&&(d.workouts>0||d.meals>0)));
    return {date,tracked};
  });
  const current=breakdown.find(day=>day.date===selected)||breakdown.at(-1);
  return <section className="ch-list ch-rhythm">
    <h2>Ritmo da turma</h2>
    <small>Alunos com treino ou alimentação por dia</small>
    <div className="ch-bars">
      {breakdown.map(({date,tracked})=>{
        const label=new Date(date+'T12:00:00-03:00').toLocaleDateString('pt-BR',{weekday:'short',timeZone:'America/Maceio'}).replace('.','');
        return <button key={date} aria-pressed={date===current.date} onClick={()=>set(date)}
            aria-label={label+', '+date.slice(5).split('-').reverse().join('/')+', '+tracked.length+' de '+active.length+' alunos'}>
          <strong>{tracked.length}</strong>
          <span><i style={{height:(100*tracked.length/active.length)+'%'}}/></span>
          {label}
        </button>;
      })}
    </div>
    <details key={current.date}>
      <summary>{current.date===dates.at(-1)?'Hoje':current.date.slice(5).split('-').reverse().join('/')} · {current.tracked.length} de {active.length} com registro</summary>
      {active.map(s=><button type="button" key={s.linkId} className="ch-row" onClick={()=>go('Alunos',s.id)}>
        <strong>{studentName(s)}</strong><span>{current.tracked.includes(s)?'Com registro':'Sem registro'}</span><FiChevronRight/>
      </button>)}
    </details>
  </section>;
}

export default function CoachHome({active,pending,waiting,user,go,openMetric,onCreate,setFilters}){
  const filtered=(filter)=>{go('Alunos');setFilters({filter});};
  const quietStudents=active.filter(quiet);
  const totals=metrics(active);
  const hasGoals=totals.training.done.length+totals.training.remaining.length>0;
  const firstAccess=active.filter(s=>s.firstAccess);
  const today=active.map(currentDay).find(Boolean)?.date;
  const date=today?new Date(today+'T12:00:00-03:00'):new Date();
  const formatted=options=>date.toLocaleDateString('pt-BR',{timeZone:'America/Maceio',...options});
  const upcoming=active.filter(s=>s.nextDate&&s.nextDate>=today)
    .sort((a,b)=>a.nextDate.localeCompare(b.nextDate));
  const byStreak=active.slice().sort((a,b)=>b.streak-a.streak||studentName(a).localeCompare(studentName(b),'pt-BR'));
  return <section className="ch-home" aria-label="Visão geral da turma">
    <div className="ch-heading"><div>
      <small>{formatted({weekday:'long',day:'numeric',month:'short'})}</small>
      <h1>Sua turma<em>.</em></h1>
    </div>{active.length>0&&<button type="button" onClick={()=>go('Alunos')}>
      <FiUsers/>{active.length} {active.length===1?'aluno':'alunos'}<FiChevronRight/>
    </button>}</div>
    <Alert Icon={FiUserCheck} title="Pedidos de vínculo" rows={pending} onClick={()=>openMetric('pending')}/>
    <Alert Icon={FiMessageCircle} title="Aguardando resposta" rows={waiting} onClick={()=>openMetric('chat')}/>

    {!active.length?<div className="ch-start">
      <img alt="" className="ch-bg" src="/coach/1.webp"/>
      <small>@{user.username}</small>
      <strong>PRIMEIRO<br/>ALUNO<em>.</em></strong>
      <p>Crie o acesso do aluno e envie o login e a senha temporária.</p>
      <button type="button" onClick={onCreate}><FiUserPlus/>Criar conta de aluno</button>
      <button type="button" onClick={()=>go('Convidar')}>Convidar aluno<FiArrowRight/></button>
    </div>:<>
      <div className="ch-grid">
        <Card kind="students" title="Alunos" period="Hoje" Icon={FiUsers} image="1" group={totals.engagement} onClick={()=>go('Alunos')}/>
        <Card kind="training" title="Treino" period="Últimos 7 dias" Icon={FaDumbbell} image="3"
          group={hasGoals?totals.training:totals.recorded} goal={hasGoals} onClick={()=>openMetric('training')}/>
        <Card kind="food" title="Alimentação" period="Hoje" Icon={FaUtensils} image="12" group={totals.food} onClick={()=>openMetric('food')}/>
      </div>
      <Alert Icon={FiMessageCircle} title="Sem registro há 3+ dias" rows={quietStudents} onClick={()=>filtered('quiet')}/>
      <Alert Icon={FiUsers} title="Aguardando primeiro acesso" rows={firstAccess} onClick={()=>filtered('access')}/>
      {upcoming.length>0&&<section className="ch-list">
        <button type="button" className="ch-list-title" onClick={()=>go('Agenda')}><span><strong>Próximas aulas</strong></span>Ver agenda <FiArrowUpRight/></button>
        {upcoming.slice(0,3).map(s=><button key={s.id} className="ch-row" type="button" onClick={()=>go('Alunos',s.id)}>
          <FiCalendar/><strong>{studentName(s)}</strong>
          <span>{s.nextDate===today?'Hoje':s.nextDate.slice(5).split('-').reverse().join('/')}</span><FiChevronRight/>
        </button>)}
      </section>}
      <section className="ch-list">
        <button className="ch-list-title" type="button" onClick={()=>openMetric('streak')}>
          <img src="/halter.webp" alt=""/>
          <span><strong>Halter da turma</strong><small>Dias seguidos com treino ou alimentação</small></span>
          <FiArrowUpRight/>
        </button>
        {byStreak.slice(0,5).map(s=><button key={s.id} className="ch-row" type="button" onClick={()=>go('Alunos',s.id)}>
          <strong>{studentName(s)}</strong>
          <span className="ch-week" aria-label={s.days?.filter(d=>d.workouts>0||d.meals>0).length+' dias com registro nos últimos 7 dias'}>
            {s.days?.map(d=><i key={d.date} data-trained={d.workouts>0||d.meals>0}/>)}
          </span>
          <span>{s.streak?days(s.streak):'0 dias'}</span><FiChevronRight/>
        </button>)}
        {byStreak.length>5&&<button type="button" className="ch-all" onClick={()=>openMetric('streak')}>Ver todos os alunos <FiArrowRight/></button>}
      </section>
      <Rhythm active={active} go={go}/>
      <Payments group={totals.payments} today={today} month={formatted({month:'long'})} onClick={()=>openMetric('payments')}/>
    </>}
  </section>;
}
