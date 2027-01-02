import React,{useState,useCallback,useEffect,useRef} from 'react';
import {useNavigate} from 'react-router-dom';
import {FiHome,FiUsers,FiCalendar,FiBookOpen,FiMenu,FiRefreshCw,FiArrowLeft,FiGrid,FiCopy} from 'react-icons/fi';
import {FaFire} from 'react-icons/fa';
import {getCurrentUser,logoutUser,decideCoachRequest} from '../services/apiService';
import {coach} from '../services/coachService';
import CoachChat from '../components/CoachChat';
import './CoachDashboard.css';
import {Sheet,Account,Agenda,themeKey,palette,themes} from './CoachTools';
import CoachJournal from './CoachJournal';
import CoachRoster from './CoachRoster';
import CoachHome from './CoachHome';
import {AccessForm,Breakdown,Setting} from './CoachDesk';

const name=s=>s.name||s.username;
const date=d=>d.slice(5).split('-').reverse().join('/');
const tabs=[[FiHome,'Hoje'],[FiUsers,'Alunos'],[FiGrid,'Hub'],[FiBookOpen,'Diário'],[FiCalendar,'Agenda']];
function Stats({s}){
 return <div className="pc-stats"><span>Treino <b>{s.workoutDays}{s.target?"/"+s.target:" dias"}</b></span><span>Alimentação <b>{s.foodDays}/7</b></span><span><FaFire/> {s.streak} dias</span></div>;
}
function Week({s}){
 const [week,set]=useState(null);
 useEffect(()=>{
   let active=true;
   coach('week',{student:s.id,linkId:s.linkId}).then(w=>{if(active)set(w);}).catch(()=>{if(active)set(false);});
   return ()=>{active=false;};
 },[s.id,s.linkId]);
 if(!week)return <p>{week===false?'Diário indisponível. Atualize o painel.':'Abrindo diário…'}</p>;
 return <><p>Dias com treino e alimentação registrados nos últimos 7 dias. A sequência conta dias seguidos com treino ou alimentação.</p>
 {week.goals.map((g,i)=><p key={i}>{String(g.title)} · {String(g.status)}</p>)}
 {s.days.slice().reverse().map((d,i)=><details className="pc-day" key={d.date} open={i===0}>
 <summary>{date(d.date)} · {d.workouts} {d.workouts===1?'treino':'treinos'} · {d.meals} {d.meals===1?'alimento':'alimentos'}</summary>
 <p>{Math.round(d.calories??0)} kcal registradas · {(d.waterMl??0).toLocaleString('pt-BR')} ml</p>
 {week.logs.filter(l=>l.logDate===d.date&&l.type!=='water').map(l=><div key={l.id}>
 <strong>{String(l.name)}</strong>
 <p>{l.type==='food'?[l.calories+' kcal',l.protein!=null&&l.protein+' g proteína',l.carbs!=null&&l.carbs+' g carb.',l.fat!=null&&l.fat+' g gordura'].filter(Boolean).join(' · '):[l.durationSeconds&&Math.round(l.durationSeconds/60)+' min',l.distanceKm&&l.distanceKm+' km'].filter(Boolean).join(' · ')}</p>
 {l.trainingDetails?.map((r,j)=><p key={j}>{String(r.name||r.id||'Exercício')} · {String(r.sets??'–')} × {String(r.reps??'–')} {r.kg!=null&&String(r.kg)+' kg'}</p>)}
 </div>)}</details>)}</>;
}

export default function CoachDashboard(){
 const navigate=useNavigate();
 const [user,setUser]=useState(null),[rows,setRows]=useState([]),[tab,setTab]=useState('Hoje');
 const [id,select]=useState(null),[view,show]=useState('Diário'),[filters,setFilters]=useState({});
 const [error,fail]=useState(''),[busy,lock]=useState(false),[copied,copy]=useState(false);
 const [metric,setMetric]=useState(null),[renew,setRenew]=useState(null);
 const [sheet,overlay]=useState('');
 const [theme,choose]=useState('azul');
 const [revision,bump]=useState(0);
 const sequence=useRef(null);
 const [refreshing,spin]=useState(false);
 const load=useCallback(async()=>{
   const request=Symbol();
   sequence.current=request;
   spin(true);
   try{
     const [{data},roster]=await Promise.all([getCurrentUser(),coach('roster')]);
     if(request!==sequence.current)return;
     if(data.role!=='PERSONAL')throw Object.assign(Error(),{response:{status:403}});
     const saved=localStorage.getItem(themeKey(data.id));
     choose(Object.hasOwn(themes,saved)?saved:'azul');
     setUser(data);setRows(roster);fail('');bump(x=>x+1);
   }catch(e){
     if(request!==sequence.current)return;
     if([401,403].includes(e.response?.status)){
       setRows([]);setUser(null);select(null);setRenew(null);overlay('');
       fail('Acesso indisponível. Entre novamente.');
     }else fail('Não foi possível atualizar a turma. Confira a conexão.');
   }finally{if(request===sequence.current)spin(false);}
 },[]);
 useEffect(()=>{
   load();
   let hiddenAt=0;
   const resume=()=>{
     if(document.hidden)hiddenAt=Date.now();
     else if(hiddenAt&&Date.now()-hiddenAt>30000)load();
   };
   document.addEventListener('visibilitychange',resume);
   window.addEventListener('online',load);
   return ()=>{sequence.current=null;document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',load);};
 },[load]);
 const active=rows.filter(s=>s.status==='ACTIVE'),pending=rows.filter(s=>s.status==='PENDING');
 const selected=active.find(s=>s.id===id);
 const inbox=active.slice().sort((a,b)=>Number(b.needsReply)-Number(a.needsReply)||String(b.lastMessageAt||'').localeCompare(String(a.lastMessageAt||'')));
 const waiting=inbox.filter(s=>s.needsReply);
 const go=(page,student=null,section='Diário')=>{
   if(!student)setMetric(null);
   if(page!=='Criar')setRenew(null);
   setTab(page);select(student);show(section);if(page!==tab)setFilters({});copy(false);window.scrollTo?.(0,0);
 };
 const openMetric=k=>{
    go(k==='pending'?'Alunos':k==='chat'?'Chat':'Hoje');
    if(!['pending','chat'].includes(k))setMetric(k);
 };
 const create=()=>{setRenew(null);go('Criar');};
 const invite=window.location.origin+'/meu-personal?personal='+encodeURIComponent(user?.username||'');
 const decide=async(s,d)=>{
   if(busy)return;
   lock(true);
   try{await decideCoachRequest(s.id,d);await load();}catch{fail('Não foi possível atualizar o pedido.');}
   finally{lock(false);}
 };
 const logout=async()=>{try{await logoutUser();}finally{navigate('/login-personal',{replace:true});}};
 return <div className="pc-shell" data-tone={theme} style={palette(theme)}>
 {sheet&&<Sheet type={sheet} close={()=>overlay('')} {...{go,openMetric,logout}} waiting={waiting.length}/>}
 <header><img src="/volt.svg" alt=""/><strong>GABGYM <em>PERSONAL</em></strong>
 <button aria-label="Atualizar turma" aria-busy={refreshing} disabled={refreshing} onClick={load}><FiRefreshCw/></button>
 <button aria-label="Abrir menu" onClick={()=>overlay('Menu')}><FiMenu/></button></header>
 {error&&<p role="alert">{error} <button className="pc-back" onClick={load}>Tentar novamente</button>{!user&&<button className="pc-back" onClick={logout}>Voltar ao login</button>}</p>}
 {!user?!error&&<p>Carregando turma…</p>:selected?<div className="pc-profile">
 <button className="pc-back" onClick={()=>metric?openMetric(metric):go(tab)}><FiArrowLeft/> {metric?'Resumo':tab}</button>
 <div className="pt-banner" style={{'--pt-img':'url(/coach/5.webp)'}}><small>@{selected.username}</small><h2>{name(selected)}</h2><Stats s={selected}/></div>
 {selected.firstAccess&&<button className="pc-back" onClick={()=>{setRenew(selected);go('Criar');}}>Primeiro acesso pendente · Renovar senha</button>}
 {view==='Diário'&&<details className="pd-person"><summary>Meta, próxima aula e pagamento</summary>
 {['training','payments'].map(kind=><Setting key={kind+selected.linkId} s={selected} kind={kind} load={load}/>)}</details>}
 <div className="pc-switch">{['Diário','Planos','Dieta','Conversa','Fotos','Notas'].map(m=><button key={m} aria-pressed={view===m} onClick={()=>show(m)}>{m==='Planos'?'Treino':m}</button>)}</div>
 {view==='Diário'?<Week key={selected.linkId+'-'+revision} s={selected}/>:<CoachChat peer={name(selected)} key={selected.linkId} onMode={show} linkId={selected.linkId} studentId={selected.id} user={user} initial={view} onUpdate={load} embedded/>}
 </div>:<>
 {metric?<><button className="pc-back" onClick={()=>go('Hoje')}><FiArrowLeft/> Hoje</button><Breakdown kind={metric} active={active} go={go} load={load}/></>:tab==='Hoje'&&<CoachHome {...{active,pending,waiting,user,go,openMetric,setFilters}} onCreate={create}/>}
 {tab==='Alunos'&&pending.length>0&&<><h2>Pedidos de vínculo</h2>{pending.map(s=><div className="pc-day" key={s.id}>
 <p>{name(s)} · @{s.username}</p><button disabled={busy} className="pc-primary" onClick={()=>decide(s,'ACCEPT')}>Aceitar</button> <button className="pc-back" disabled={busy} onClick={()=>decide(s,'REJECT')}>Recusar</button></div>)}</>}
 {tab==='Diário'&&<CoachJournal {...{active,user,go,openMetric,load}}/>}
 {tab==='Agenda'&&<Agenda {...{active,go,load}}/>}
 {['Meu perfil','Preferências'].includes(tab)&&<Account {...{user,tab,go,load,theme,choose}}/>}
  {tab==='Criar'&&<AccessForm student={renew} load={load} onClose={()=>go('Alunos')}/>}
  {tab==='Convidar'?<section className="pc-invite" style={{"--pc-photo":"url(/coach/5.webp)"}}><h2>Convidar aluno</h2>
 <p>Envie o link ou informe seu usuário <b>@{user.username}</b>. O aluno entra na própria conta e autoriza o pedido. Aceite em Alunos para começar.</p>
 <input readOnly aria-label="Link de convite" value={invite} onFocus={e=>e.target.select()}/>
 <button className="pc-primary" onClick={async()=>{try{await navigator.clipboard.writeText(invite);copy(true);}catch{copy('manual');}}}><FiCopy/> {copied===true?'Copiado!':'Copiar link'}</button>
 {copied==='manual'&&<p>Selecione o link acima para copiar.</p>}
 </section>:['Chat','Alunos'].includes(tab)&&
 <CoachRoster rows={tab==='Chat'?inbox:active} {...{tab,go,create,filters,setFilters}}/>}
 </>}
 <nav aria-label="Painel do personal">{tabs.map(([Icon,label])=><button key={label} aria-current={tab===label?'page':undefined} onClick={()=>label==='Hub'?overlay('Hub'):go(label)}>{label==='Hub'?<img width="42" src="/volt.svg" alt=""/>:<Icon/>}{label}</button>)}</nav>
 </div>;
}
