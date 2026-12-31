import React from 'react';
import {
  FiArrowRight,FiArrowUpRight,FiCalendar,FiChevronRight,FiCreditCard,
  FiMessageCircle,FiUserCheck,FiUserPlus,FiUsers
} from 'react-icons/fi';
import {FaUtensils} from 'react-icons/fa';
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
    training:group(s=>s.target>0&&s.workoutDays!=null?s.workoutDays>=Number(s.target):null),
    food:group(s=>currentDay(s)?.meals!=null?currentDay(s).meals>0:null),
    payments:group(s=>['PAID','DUE'].includes(s.payment)?s.payment==='PAID':null),
    streak:group(s=>s.streak!=null?s.streak>0:null)
  };
}

function Card({kind,title,period,Icon,image,group,openMetric}){
  const {done,remaining,unknown}=group;
  const total=done.length+remaining.length;
  const percent=total?Math.round(100*done.length/total):null;
  const training=kind==='training';
  const food=kind==='food';
  const result=training?'com meta atingida':food?'com registro':'em dia';
  const students=remaining.length?remaining:unknown.length?unknown:done;
  const today=currentDay(students[0])?.date;
  const overdue=kind==='payments'?remaining.filter(s=>s.dueDate&&s.dueDate<today):[];
  const status=remaining.length?(training?'Em andamento':food?'Sem registro':'Em aberto'):
    unknown.length?(training?'Sem meta':food?'Sem dados':'Sem cobrança'):
    training?'Meta atingida':food?'Registrou':'Em dia';
  const noData=training?'Definir metas de treino':food?'Ver registros':'Definir cobranças';
  return <button type="button" className={'ch-card ch-'+kind} onClick={()=>openMetric(kind)}>
    <img alt="" className="ch-bg" src={'/coach/'+image+'.webp'}/>
    <span className="ch-kicker">{Icon&&<Icon/>}{period}<FiArrowUpRight/></span>
    <strong className="ch-title">{title}{training&&<em>.</em>}</strong>
    {total?<><span className="ch-number">{percent}<span>%</span></span>
      <span className="ch-result">{done.length} de {total} {result}</span>
      <span className="ch-track" aria-hidden="true"><span style={{width:percent+'%'}}/></span></>:
      <span className="ch-setup">{noData} <FiArrowRight/></span>}
    <span className="ch-context">{overdue.length?'Em atraso':status} · {names(overdue.length?overdue:students)}</span>
    {training&&total>0&&remaining.length>0&&unknown.length>0&&
      <span className="ch-context">Sem meta · {names(unknown)}</span>}
  </button>;
}

function Alert({Icon,title,rows,onClick}){
  if(!rows.length)return null;
  return <button type="button" className="ch-alert" onClick={onClick}>
    <Icon/><span><strong>{title}</strong><small>{names(rows)}</small></span>
    <b>{rows.length}</b><FiChevronRight/>
  </button>;
}

export default function CoachHome({active,pending,waiting,user,go,openMetric,onCreate}){
  const totals=metrics(active);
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
    <Alert Icon={FiUsers} title="Aguardando primeiro acesso" rows={firstAccess} onClick={()=>go('Alunos')}/>
    {!active.length?<div className="ch-start">
      <img alt="" className="ch-bg" src="/coach/1.webp"/>
      <small>@{user.username}</small>
      <strong>PRIMEIRO<br/>ALUNO<em>.</em></strong>
      <p>Crie o acesso do aluno e envie o login e a senha temporária.</p>
      <button type="button" onClick={onCreate}><FiUserPlus/>Criar conta de aluno</button>
      <button type="button" onClick={()=>go('Convidar')}>Convidar aluno<FiArrowRight/></button>
    </div>:<>
      <div className="ch-grid">
        <Card kind="training" title="TREINOS" period="Últimos 7 dias" image="1" group={totals.training} openMetric={openMetric}/>
        <Card kind="food" title="Alimentação" period="Hoje" Icon={FaUtensils} image="12" group={totals.food} openMetric={openMetric}/>
        <Card kind="payments" title="Pagamentos" period={formatted({month:'long'})} Icon={FiCreditCard} image="3" group={totals.payments} openMetric={openMetric}/>
      </div>
      {upcoming.length>0&&<section className="ch-list">
        <h2>Próximas aulas</h2>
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
    </>}
  </section>;
}
