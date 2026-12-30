import React,{useState,useCallback,useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import {FiHome,FiUsers,FiMessageCircle,FiBookOpen,FiLogOut,FiRefreshCw,FiArrowLeft,FiChevronRight,FiUserPlus,FiCopy} from 'react-icons/fi';
import {FaFire} from 'react-icons/fa';
import {getCurrentUser,logoutUser,decideCoachRequest} from '../services/apiService';
import {coach} from '../services/coachService';
import CoachChat from '../components/CoachChat';
import './CoachDashboard.css';

const name=s=>s.name||s.username;
const pct=(n,d=7)=>d?Math.round(100*n/d)+'%':'—';
const date=d=>d.slice(5).split('-').reverse().join('/');
const tabs=[[FiHome,'Hoje'],[FiUsers,'Alunos'],[FiUserPlus,'Convidar'],[FiBookOpen,'Diário'],[FiMessageCircle,'Chat']];
function Stats({s}){
 return <div className="pc-stats"><span>Treino <b>{pct(s.workoutDays)}</b></span><span>Dieta <b>{pct(s.foodDays)}</b></span><span><FaFire/> {s.streak} dias</span></div>;
}
function Week({s}){
 const [week,set]=useState(null);
 useEffect(()=>{
   let active=true;
   coach('week',{student:s.id,linkId:s.linkId}).then(w=>{if(active)set(w);}).catch(()=>{if(active)set(false);});
   return ()=>{active=false;};
 },[s.id,s.linkId]);
 if(!week)return <p>{week===false?'Diário indisponível. Atualize o painel.':'Abrindo diário…'}</p>;
 return <><Stats s={s}/><p>Dias com treino e alimentação registrados nos últimos 7 dias. O fogo mostra dias seguidos de treino.</p>
 {week.goals.map((g,i)=><p key={i}>{String(g.title)} · {String(g.status)}</p>)}
 {s.days.slice().reverse().map((d,i)=><details className="pc-day" key={d.date} open={i===0}>
 <summary>{date(d.date)} · {d.workouts} treino(s) · {d.meals} alimento(s)</summary>
 <p>{Math.round(d.calories)} kcal registradas · {d.waterMl.toLocaleString('pt-BR')} ml</p>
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
 const [revision,bump]=useState(0);
 const load=useCallback(async()=>{
   try{
     const {data}=await getCurrentUser();
     if(data.role!=='PERSONAL')throw Error();
     const roster=await coach('roster');
     setUser(data);setRows(roster);fail('');bump(x=>x+1);
   }catch{fail('Não foi possível atualizar a turma. Confira a conexão.');}
 },[]);
 useEffect(()=>{load();},[load]);
 const active=rows.filter(s=>s.status==='ACTIVE'),pending=rows.filter(s=>s.status==='PENDING');
 const selected=active.find(s=>s.id===id);
 const inbox=active.slice().sort((a,b)=>Number(b.needsReply)-Number(a.needsReply)||String(b.lastMessageAt||'').localeCompare(String(a.lastMessageAt||'')));
 const waiting=inbox.filter(s=>s.needsReply);
 const go=(page,student=null,section='Diário')=>{
   setTab(page);select(student);show(section);search('');copy(false);window.scrollTo?.(0,0);
 };
 const invite=window.location.origin+'/meu-personal?personal='+encodeURIComponent(user?.username||'');
 const decide=async(s,d)=>{
   if(busy)return;
   lock(true);
   try{await decideCoachRequest(s.id,d);await load();}catch{fail('Não foi possível atualizar o pedido.');}
   finally{lock(false);}
 };
 const row=(s,chat=false)=><button className="pc-row" key={s.id} onClick={()=>go(tab,s.id,chat?'Conversa':'Diário')}>
   <span className="pc-avatar">{name(s).slice(0,2).toUpperCase()}</span>
   <span><strong>{name(s)} {s.needsReply&&<i>Responder</i>}</strong>
   {chat?<small>{s.lastMessage||'Iniciar conversa'}</small>:<Stats s={s}/>}</span><FiChevronRight/></button>;
 return <div className="pc-shell">
 <header><img src="/volt.svg" alt=""/><strong>GABGYM <em>PERSONAL</em></strong>
 <button aria-label="Atualizar turma" onClick={load}><FiRefreshCw/></button>
 <button aria-label="Sair" onClick={async()=>{try{await logoutUser();}finally{navigate('/login-personal',{replace:true});}}}><FiLogOut/></button></header>
 {error&&<p role="alert">{error}</p>}
 {!user?!error&&<p>Carregando turma…</p>:selected?<div className="pc-profile">
 <button className="pc-back" onClick={()=>go(tab)}><FiArrowLeft/> {tab}</button>
 <h2>{name(selected)}</h2><p>@{selected.username}</p>
 <div className="pc-switch">{['Diário','Conversa','Planos','Fotos','Notas'].map(m=><button key={m} aria-pressed={view===m} onClick={()=>show(m)}>{m}</button>)}</div>
 {view==='Diário'?<Week key={selected.linkId+'-'+revision} s={selected}/>:<CoachChat key={selected.linkId} onMode={show} linkId={selected.linkId} studentId={selected.id} user={user} initial={view} onUpdate={load} embedded/>}
 </div>:<>
 {tab==='Hoje'&&<><section className="pc-hero" style={{"--pc-photo":"url(/coach/1.webp)"}}>
 <small>@{user.username} · {active.length} {active.length===1?'aluno':'alunos'}</small>
 <h1>SUA TURMA<span>.</span></h1>
 <p>{active.length?active.filter(s=>s.days.at(-1)?.workouts).length+' de '+active.length+' com treino registrado hoje':'Convide seu primeiro aluno para acompanhar a rotina dele.'}</p>
 <button className="pc-primary" onClick={()=>go(waiting.length?'Chat':'Convidar')}>{waiting.length?'Responder ('+waiting.length+')':'Convidar aluno'} <FiChevronRight/></button>
 </section>
 <h2>Últimos 7 dias</h2>
 <div className="pc-pair">{[['Treinos','workoutDays',3],['Alimentação','foodDays',13]].map(([title,field,img])=>
 <button key={field} style={{backgroundImage:'linear-gradient(0deg,#05100efc,#05100e15),url(/coach/'+img+'.webp)'}} onClick={()=>go('Diário')}>
 <b>{pct(active.reduce((n,s)=>n+s[field],0),7*active.length)}</b>{title} <FiChevronRight/></button>)}</div>
 <p>{active.length?"Percentual dos dias com registro na turma, incluindo dias de descanso.":"Quando você aceitar o primeiro vínculo, verá aqui os dias com treino e alimentação registrados."}</p></>}
 {(tab==='Hoje'||tab==='Alunos')&&pending.length>0&&<><h2>Pedidos de vínculo</h2>{pending.map(s=><div className="pc-day" key={s.id}>
 <p>{name(s)} · @{s.username}</p><button disabled={busy} className="pc-primary" onClick={()=>decide(s,'ACCEPT')}>Aceitar</button> <button className="pc-back" disabled={busy} onClick={()=>decide(s,'REJECT')}>Recusar</button></div>)}</>}
 {tab==='Hoje'&&active.length>0&&<>
 {waiting.length>0&&<><h2>Pra responder</h2>{waiting.map(s=>row(s,true))}</>}
 <h2>Sequências de treino</h2>{active.slice().sort((a,b)=>b.streak-a.streak).map(s=>row(s))}</>}
 {tab==='Convidar'?<section className="pc-invite" style={{"--pc-photo":"url(/coach/5.webp)"}}><h2>Convidar aluno</h2>
 <p>Envie o link ou informe seu usuário <b>@{user.username}</b>. O aluno entra na própria conta e autoriza o pedido. Aceite em Alunos para começar.</p>
 <input readOnly aria-label="Link de convite" value={invite} onFocus={e=>e.target.select()}/>
 <button className="pc-primary" onClick={async()=>{try{await navigator.clipboard.writeText(invite);copy(true);}catch{copy('manual');}}}><FiCopy/> {copied===true?'Copiado!':'Copiar link'}</button>
 {copied==='manual'&&<p>Selecione o link acima para copiar.</p>}
 </section>:tab!=='Hoje'&&<>
 <h2>{tab==='Chat'?'Conversas':tab==='Diário'?'Diário da turma':'Meus alunos'}</h2>
 <input type="search" aria-label="Buscar aluno" placeholder="Buscar nome ou usuário" value={query} onChange={e=>search(e.target.value)}/>
 {!active.length?<button className="pc-primary" onClick={()=>go('Convidar')}>Convidar aluno</button>:<>
 {tab!=='Chat'&&<p>Treino e dieta · dias com registros em 7 dias</p>}
 {(tab==='Chat'?inbox:active).filter(s=>(name(s)+' '+s.username).toLowerCase().includes(query.trim().toLowerCase())).map(s=>tab==='Diário'?<details className="pc-day" key={s.id}><summary>{name(s)}</summary><Stats s={s}/>{s.days.slice().reverse().map(d=><p key={d.date}>{date(d.date)} · {d.workouts} treinos · {d.meals} alimentos · {Math.round(d.calories)} kcal</p>)}<button className="pc-primary" onClick={()=>go(tab,s.id)}>Abrir diário</button></details>:row(s,tab==='Chat'))}</>}
 </>}
 </>}
 <nav aria-label="Painel do personal">{tabs.map(([Icon,label])=><button key={label} aria-current={tab===label?'page':undefined} onClick={()=>go(label)}><Icon/>{label}</button>)}</nav>
 </div>;
}
