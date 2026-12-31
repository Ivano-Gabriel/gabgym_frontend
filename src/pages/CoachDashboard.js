import React,{useState,useCallback,useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import {FiHome,FiUsers,FiCalendar,FiBookOpen,FiMenu,FiRefreshCw,FiArrowLeft,FiChevronRight,FiGrid,FiCopy} from 'react-icons/fi';
import {FaFire} from 'react-icons/fa';
import {getCurrentUser,logoutUser,decideCoachRequest} from '../services/apiService';
import {coach} from '../services/coachService';
import CoachChat from '../components/CoachChat';
import './CoachDashboard.css';
import {Sheet,Account,Agenda,themeKey,palette,themes} from './CoachTools';
import CoachJournal from './CoachJournal';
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
 const [id,select]=useState(null),[view,show]=useState('Diário'),[query,search]=useState('');
 const [error,fail]=useState(''),[busy,lock]=useState(false),[copied,copy]=useState(false);
 const [metric,setMetric]=useState(null),[renew,setRenew]=useState(null);
 const [sheet,overlay]=useState('');
 const [theme,choose]=useState('azul');
 const [revision,bump]=useState(0);
 const load=useCallback(async()=>{
   try{
     const {data}=await getCurrentUser();
     if(data.role!=='PERSONAL')throw Error();
     const roster=await coach('roster');
     const saved=localStorage.getItem(themeKey(data.id));
     choose(Object.hasOwn(themes,saved)?saved:'azul');
     setUser(data);setRows(roster);fail('');bump(x=>x+1);
   }catch{fail('Não foi possível atualizar a turma. Confira a conexão.');}
 },[]);
 useEffect(()=>{load();},[load]);
 const active=rows.filter(s=>s.status==='ACTIVE'),pending=rows.filter(s=>s.status==='PENDING');
 const selected=active.find(s=>s.id===id);
 const inbox=active.slice().sort((a,b)=>Number(b.needsReply)-Number(a.needsReply)||String(b.lastMessageAt||'').localeCompare(String(a.lastMessageAt||'')));
 const waiting=inbox.filter(s=>s.needsReply);
 const go=(page,student=null,section='Diário')=>{
   if(!student)setMetric(null);
   if(page!=='Criar')setRenew(null);
   setTab(page);select(student);show(section);search('');copy(false);window.scrollTo?.(0,0);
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
 const row=(s,chat=false)=><button className="pc-row" key={s.id} onClick={()=>go(tab,s.id,chat?'Conversa':'Diário')}>
   <span className="pc-avatar">{name(s).slice(0,2).toUpperCase()}</span>
   <span><strong>{name(s)} {s.foodStatus==='PENDING'&&<i>Dieta enviada </i>}{s.firstAccess&&<i>Primeiro acesso pendente</i>} {s.needsReply&&<i>Responder</i>}</strong>
   {chat?<small>{s.lastMessage||'Iniciar conversa'}</small>:<Stats s={s}/>}</span><FiChevronRight/></button>;
 const logout=async()=>{try{await logoutUser();}finally{navigate('/login-personal',{replace:true});}};
 const filtered=(tab==='Chat'?inbox:active).filter(s=>(name(s)+' '+s.username).toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="pc-shell" data-tone={theme} style={palette(theme)}>
 {sheet&&<Sheet type={sheet} close={()=>overlay('')} {...{go,openMetric,logout}} waiting={waiting.length}/>}
 <header><img src="/volt.svg" alt=""/><strong>GABGYM <em>PERSONAL</em></strong>
 <button aria-label="Atualizar turma" onClick={load}><FiRefreshCw/></button>
 <button aria-label="Abrir menu" onClick={()=>overlay('Menu')}><FiMenu/></button></header>
 {error&&<p role="alert">{error}</p>}
 {!user?!error&&<p>Carregando turma…</p>:selected?<div className="pc-profile">
 <button className="pc-back" onClick={()=>metric?openMetric(metric):go(tab)}><FiArrowLeft/> {metric?'Resumo':tab}</button>
 <div className="pt-banner" style={{'--pt-img':'url(/coach/5.webp)'}}><small>@{selected.username}</small><h2>{name(selected)}</h2><Stats s={selected}/></div>
 {selected.firstAccess&&<button className="pc-back" onClick={()=>{setRenew(selected);go('Criar');}}>Primeiro acesso pendente · Renovar senha</button>}
 {view==='Diário'&&<details className="pd-person"><summary>Meta, próxima aula e pagamento</summary>
 {['training','payments'].map(kind=><Setting key={kind+selected.linkId} s={selected} kind={kind} load={load}/>)}</details>}
 <div className="pc-switch">{['Diário','Planos','Dieta','Conversa','Fotos','Notas'].map(m=><button key={m} aria-pressed={view===m} onClick={()=>show(m)}>{m==='Planos'?'Treino':m}</button>)}</div>
 {view==='Diário'?<Week key={selected.linkId+'-'+revision} s={selected}/>:<CoachChat peer={name(selected)} key={selected.linkId} onMode={show} linkId={selected.linkId} studentId={selected.id} user={user} initial={view} onUpdate={load} embedded/>}
 </div>:<>
 {metric?<><button className="pc-back" onClick={()=>go('Hoje')}><FiArrowLeft/> Hoje</button><Breakdown kind={metric} active={active} go={go} load={load}/></>:tab==='Hoje'&&<CoachHome {...{active,pending,waiting,user,go,openMetric}} onCreate={create}/>}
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
 </section>:['Chat','Alunos'].includes(tab)&&<>
 <div className="pt-banner" style={{'--pt-img':tab==='Chat'?'url(/coach/6.webp)':'url(/coach/5.webp)'}}><small>{tab==='Chat'?waiting.length+' para responder':active.length+' na turma'}</small><h2>{tab==='Chat'?'Conversas':'Meus alunos'}</h2></div>
 {tab==='Alunos'&&<div className="pd-tools"><button className="pc-primary" onClick={create}>Criar conta de aluno</button><button className="pc-back" onClick={()=>go('Convidar')}>Convidar aluno</button></div>}
 <input type="search"  aria-label="Buscar aluno" placeholder="Buscar nome ou usuário" value={query} onChange={e=>search(e.target.value)}/>
 {!active.length?<p>Nenhum aluno vinculado ainda.</p>:<>
 {tab!=='Chat'&&<p>Últimos 7 dias · treino e alimentação</p>}
 {filtered.length?filtered.map(s=>row(s,tab==='Chat')):<p>Nenhum aluno encontrado.</p>}</>}
 </>}
 </>}
 <nav aria-label="Painel do personal">{tabs.map(([Icon,label])=><button key={label} aria-current={tab===label?'page':undefined} onClick={()=>label==='Hub'?overlay('Hub'):go(label)}>{label==='Hub'?<img width="42" src="/volt.svg" alt=""/>:<Icon/>}{label}</button>)}</nav>
 </div>;
}
