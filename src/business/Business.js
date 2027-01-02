import React,{useEffect,useRef,useState} from 'react';
import {FiActivity,FiArrowUpRight,FiArrowRight,FiBell,FiCalendar,FiCheck,FiChevronRight,FiChevronsLeft,FiChevronsRight,FiCreditCard,FiDollarSign,FiGrid,FiHome,FiLogIn,FiLogOut,FiMenu,FiMonitor,FiPlus,FiRefreshCw,FiSearch,FiSettings,FiUsers,FiX,FiClock,FiShield} from 'react-icons/fi';
import {sample,simulate,trend,capacity as demoCapacity,plans,money} from './demo';
import './Business.css';
import {rpc,logoutUser} from '../services/apiService';
import {managementPath} from '../services/businessRoute';
import {UnitForm,Registration} from './Unit';

const sections=[['Visão geral',FiGrid],['Recepção',FiMonitor],['Alunos',FiUsers],['Acessos',FiLogIn],['Mensalidades',FiCreditCard],['Financeiro',FiDollarSign],['Configurações',FiSettings]];
const count=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const initials=s=>s.split(/\s+/).slice(0,2).map(t=>t[0]).join('').toUpperCase();
const sum=rows=>rows.reduce((n,s)=>n+(s.amount??plans[s.plan]),0);
const today=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',year:'numeric'}).format(new Date());
function Series({entries,history=trend,day}){
 const [days,period]=useState(7),[hover,point]=useState(null);
 const values=history.slice(-days);values[days-1]=entries;
 const high=Math.max(4,Math.ceil(Math.max(...values)/4)*4);
 const x=i=>6+i*588/(days-1),y=n=>155-144*n/high;
 const path=values.map((n,i)=>i?'C'+(x(i)-x(1)*.45)+' '+y(values[i-1])+','+(x(i)-x(1)*.45)+' '+y(n)+','+x(i)+' '+y(n):'M6 '+y(n)).join(' ');
 const i=hover??days-1;
 const date=k=>{const d=day?new Date(day+'T12:00:00'):new Date();d.setDate(d.getDate()+k-days+1);return k===days-1?'Hoje':d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});};
 return <section className="gb-card gb-series"><div className="gb-line"><h2>Fluxo de entradas</h2><select aria-label="Período" value={days} onChange={e=>{point(null);period(+e.target.value);}}>{[7,14,28].map(n=><option key={n} value={n}>Últimos {n} dias</option>)}</select></div>
 <div className="gb-legend"><i/> {date(i)} · <b>{count(values[i],'entrada')}</b></div>
 <div className="gb-plot"><div>{[4,3,2,1,0].map(k=><small key={k}>{high*k/4}</small>)}</div>
 <svg viewBox="0 0 600 165" preserveAspectRatio="none" role="img" aria-label={'Entradas diárias: '+values.join(', ')}>
 <defs><linearGradient id="gb-area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ff4844" stopOpacity=".4"/><stop offset="1" stopColor="#ff4844" stopOpacity=".01"/></linearGradient></defs>
 {[11,47,83,119,155].map(n=><path key={n} d={'M0 '+n+'H600'} stroke="#303139" strokeDasharray="4 5"/>)}
 <path d={path+' L594 155 H6 Z'} fill="url(#gb-area)"/><path d={path} stroke="#ff5049" strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke"/>
 {values.map((v,k)=><circle key={k} cx={x(k)} cy={y(v)} r={i===k?5:3} fill={i===k?'white':'#191a20'} stroke="#ff5049" strokeWidth="2"/>)}</svg>
 <div className="gb-points" onMouseLeave={()=>point(null)}>{values.map((v,k)=><button key={k} aria-label={date(k)+' · '+count(v,'entrada')} onFocus={()=>point(k)} onMouseEnter={()=>point(k)} onClick={()=>point(k)}/>)}</div></div>
 <div className="gb-axis">{values.map((_,k)=>(days===7||k%(days/7)===0||k===days-1)&&<small key={k}>{date(k)}</small>)}</div></section>;
}
function ManagerExit({busy}){
 async function leave(){
  try{await logoutUser();}finally{window.location.replace('/login-personal');}
 }
 return <>
  <a href="/painel-personal" aria-label="Voltar ao Personal"><FiArrowRight/><span>Voltar ao Personal</span></a>
  <button type="button" onClick={leave} disabled={busy} aria-label="Sair da conta"><FiLogOut/><span>Sair da conta</span></button>
 </>;
}
export default function Business({live=false}){
 const [unit,update]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false);
 const lock=useRef(false);
 async function run(op='read',data={}){
  if(lock.current)return;
  lock.current=true;wait(true);fail('');
  try{
   const result=await rpc('gym_business',{op,p:{...data,owner:unit?.owner}});
   update({...result.data,synced:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})});
   return result.data;
  }catch(e){
   const status=e.response?.status;
   if([401,403].includes(status))update(null);
   fail(status===409?'Opção já registrada ou mês alterado. Atualize a unidade.':
    [401,403].includes(status)?'Confira o vínculo e seu acesso Personal.':
    'Falha ao confirmar. Atualize a unidade antes de tentar de novo.');
  }finally{wait(false);lock.current=false;}
 }
 useEffect(()=>{
  if(!live)return;
  const reload=()=>{if(!document.hidden)run();};
  const resume=e=>{if(e.persisted)window.location.reload();};
  run();
  document.addEventListener('visibilitychange',reload);
  window.addEventListener('pageshow',resume);
  return ()=>{
   document.removeEventListener('visibilitychange',reload);
   window.removeEventListener('pageshow',resume);
  };
 },[live]); // eslint-disable-line react-hooks/exhaustive-deps
 if(live&&!unit?.title)return <div className="gb gb-onboard">
   <section className="gb-card"><div className="gb-logo"><img src="/business.svg" alt="G"/><strong>GABGYM<small>BUSINESS</small></strong></div>
   {unit?<UnitForm unit={unit} busy={busy} run={run}/>:busy&&<p role="status">Abrindo sua unidade…</p>}
   {error&&<><p role="alert">{error}</p><button className="gb-btn" onClick={()=>run()}>Atualizar</button></>}
   <div className="gb-foot"><ManagerExit busy={busy}/></div></section></div>;
 return <Dashboard live={live} unit={unit} run={run} busy={busy} error={error}/>;
}
function Dashboard({live,unit,run,busy,error}){
 const [demo,set]=useState(()=>live?null:sample()),[owner,role]=useState(true),[tab,select]=useState(0),[query,search]=useState(''),[filter,choose]=useState('Todos');
 const [small,collapse]=useState(false),[mobile,menu]=useState(false),[popup,open]=useState(null),[notice,say]=useState('');
 const dialog=useRef(),field=useRef();
 const state=live?unit:demo;
 const {students,events}=state;
 const capacity=live?unit.capacity:demoCapacity;
 const price=s=>s.amount??plans[s.plan];
 const fees=live?Array.from(new Set(students.map(s=>s.plan))):Object.keys(plans);
 const message=error||(busy?'Atualizando unidade…':notice);
 const lastUpdate=live?new Date(unit.day+'T12:00:00').toLocaleDateString('pt-BR',{dateStyle:'long'}):today;
 const paid=students.filter(s=>s.paid),due=students.filter(s=>!s.paid),inside=students.filter(s=>s.inside);
 const access=events.filter(e=>e.action!=='Pagamento'),entries=access.filter(e=>e.action==='Entrada').length;
 const indexed=new Map(students.map(s=>[s.id,s]));
 const get=id=>indexed.get(id);
 const current=get(popup);
 const match=s=>clean(s.name+' '+s.id).includes(clean(query.trim()));
 const shown=students.filter(s=>match(s)&&(filter==='Todos'||(filter==='Presentes'?s.inside:filter==='Em aberto'?!s.paid:s.paid)));
 const go=(index,f='Todos',term='')=>{select(index);search(term);choose(f);menu(false);open(null);say('');window.scrollTo(0,0);};
 useEffect(()=>{
   const handler=e=>{if(e.key==='Escape')menu(false);if((e.ctrlKey||e.metaKey)&&e.key==='k'&&!dialog.current?.open){e.preventDefault();field.current?.focus();}};
   document.addEventListener('keydown',handler);return ()=>document.removeEventListener('keydown',handler);
 },[]);
 useEffect(()=>{if(popup!==null)dialog.current?.showModal?.();else dialog.current?.close?.();},[popup]);
 async function change(id,action){
   if(live){
    const s=get(id);
    if(action==='pay'&&!window.confirm('Registrar recebimento de '+money(price(s))+' de '+s.name+' referente a '+unit.period.slice(5,7)+'/'+unit.period.slice(0,4)+'?'))return;
    const updated=await run(action==='pay'?'pay':s.inside?'exit':'enter',{id,period:unit.period});
    if(updated)say(s.name+' · '+({Pendente:'Mensalidade em aberto. Entrada recusada.',Lotação:'Capacidade atingida. Entrada recusada.',Pagamento:'Recebimento registrado.',Entrada:'Entrada registrada.',Saída:'Saída registrada.'}[updated.outcome]));
    return;
   }
   const next=simulate(state,id,action);set(next);
   const msg=next.events[0].action;
   say(get(id).name+' · '+(msg==='Pendente'?'Entrada recusada por mensalidade em aberto':msg==='Lotação'?'Capacidade atingida':msg+' registrado no simulador.'));
 }
 const show=id=>{say('');open(id);};
 function enroll(e){
  e.preventDefault();const form=new FormData(e.currentTarget);
  const name=form.get('name').trim();if(!name)return;
  const id=students[0].id>1128?students[0].id+1:1129;
  set({...state,students:[{id,name,plan:form.get('plan'),paid:false,inside:false},...students]});
  go(2);show(id);say('Matrícula de teste criada. Simule o pagamento para liberar a entrada.');
 }
 const stat=(Icon,label,value,hint,click,tone)=><button className={'gb-card gb-stat '+tone} onClick={click}><span><Icon/>{label}<FiArrowUpRight/></span><strong>{value}</strong><small>{hint}</small></button>;
 const person=s=><span className="gb-person"><i>{initials(s.name)}</i><span>{s.name}<small>#{s.id} · {s.plan}{s.linked?' · Personal':''}</small></span></span>;
 const status=s=><span className={'gb-tag '+(s.paid?'ok':'due')}>{s.paid?'Em dia':'Em aberto'}</span>;
 const action=s=><button className="gb-btn" disabled={busy} onClick={()=>change(s.id,s.inside||s.paid?'gate':'pay')}>{s.inside?'Saída':s.paid?'Entrada':live?'Dar baixa':'Simular pagamento'}</button>;
 const feed=(rows,limit)=><section className="gb-card gb-feed"><div className="gb-line"><h2>{limit?'Últimos acessos':'Movimentação de hoje'}</h2>{limit?<button className="gb-link" onClick={()=>go(3)}>Ver todos <FiArrowRight/></button>:<small>{count(rows.length,'registro')}</small>}</div>
 {rows.slice(0,limit||rows.length).map((e,i)=><button key={i} onClick={()=>show(e.id)}>{person(get(e.id))}<span className={'gb-tag '+(e.action==='Entrada'?'ok':e.action==='Saída'?'':'due')}>{e.action}</span><small>{e.time}</small><FiChevronRight/></button>)}
 {!rows.length&&<p>Nenhuma passagem encontrada.</p>}</section>;
 const financial=<div className="gb-stats">{stat(FiUsers,'Alunos ativos',students.length,inside.length+' na unidade',()=>go(2),'blue')}
 {stat(FiActivity,'Entradas hoje',entries,count(access.filter(e=>e.action==='Saída').length,'saída confirmada','saídas confirmadas'),()=>go(3),'red')}
 {stat(FiDollarSign,'Recebido no mês',money(sum(paid)),count(paid.length,'mensalidade paga','mensalidades pagas'),()=>go(4,'Em dia'),'green')}
 {stat(FiClock,'A receber',money(sum(due)),due.length+' em aberto',()=>go(4,'Em aberto'),'gold')}</div>;
 return <div className={'gb '+(small?'compact ':'')+(mobile?'drawer':'')}>
 {mobile&&<button aria-label="Fechar menu" className="gb-mask" onClick={()=>menu(false)}/>}
 <aside><div className="gb-logo"><img src="/business.svg" alt="G"/><strong>GABGYM<small>BUSINESS</small></strong></div>
 <div className="gb-unit"><FiHome/><span>{live?unit.title:'Unidade Centro'}<small>{live?'Gestor · Personal':'Maceió · AL'}</small></span></div>
 <nav>{sections.map(([label,Icon],i)=>!owner&&[0,5].includes(i)?null:<React.Fragment key={label}>{[0,4,6].includes(i)&&<small>{i===0?'Operação':i===4?'Gestão':'Sistema'}</small>}<button aria-label={label} title={label} aria-current={tab===i?'page':undefined} onClick={()=>go(i)}><Icon/><span>{label}</span>{i===4&&!!due.length&&<b>{due.length}</b>}</button></React.Fragment>)}</nav>
 <button className="gb-collapse" onClick={()=>collapse(!small)} aria-label="Alternar menu">{small?<FiChevronsRight/>:<FiChevronsLeft/>}<span>Recolher menu</span></button>
 {live?<ManagerExit busy={busy}/>:<a href={managementPath} aria-label="Minha unidade"><FiHome/><span>Minha unidade</span></a>}</aside>
 <div className="gb-body"><header><button className="gb-mobile" aria-label="Menu" onClick={()=>menu(true)}><FiMenu/></button>
 <label className="gb-search"><FiSearch/><input ref={field} aria-label="Buscar aluno ou matrícula" placeholder="Buscar aluno" value={query} onChange={e=>{if(![1,2,3,4].includes(tab))go(2,'Todos',e.target.value);else search(e.target.value);}}/><kbd>Ctrl K</kbd></label>
 {live?<button className="gb-saved" onClick={()=>go(6)}><FiShield/>{busy?'Atualizando…':'Gestão · '+unit.synced}</button>:<button className="gb-demo" onClick={()=>go(6)}>Demonstração</button>}
 <button className="gb-bell" aria-label="Pendências" onClick={()=>go(4,'Em aberto')}><FiBell/>{due.length>0&&<i/>}</button>
 {live?<button aria-label="Atualizar unidade" disabled={busy} onClick={()=>{say('');run();}}><FiRefreshCw/></button>:<label className="gb-role"><FiShield/><select aria-label="Simular perfil" value={owner?'Gestor':'Recepção'} onChange={e=>{const manager=e.target.value==='Gestor';role(manager);go(manager?0:1);}}><option>Gestor</option><option>Recepção</option></select></label>}</header>
 <main><div className="gb-title"><div><small><FiCalendar/>{lastUpdate}</small><h1>{sections[tab][0]}<em>.</em></h1></div>
 <div>{tab===0&&<button className="gb-btn" onClick={()=>go(1)}><FiMonitor/> Recepção</button>}<button className="gb-btn primary" disabled={busy} onClick={()=>show('new')}><FiPlus/> Nova matrícula</button></div></div>
 {message&&!popup&&<p role="status">{message}</p>}
 {live&&tab===0&&<section className="gb-card gb-start" style={{'--gg-unit-photo':'url(/gym.webp)'}}>
  <div><small><FiHome/> {unit.title}</small>
   <h2>{students.length?'Alunos do Personal':'Comece pela primeira matrícula'}</h2>
   <p>{students.filter(s=>s.linked).length} com matrícula vinculada · {count(unit.choices.length,'disponível','disponíveis')} para vincular</p>
  </div>
  <button className="gb-btn" onClick={()=>show('new')}>{unit.choices.length?'Escolher aluno':'Matricular'} <FiArrowRight/></button>
 </section>}
 {tab===0&&<>{financial}<div className="gb-grid"><Series entries={entries} history={state.trend} day={state.day}/>
 <section className="gb-card gb-occupancy" style={{backgroundImage:'linear-gradient(0deg,#101116 5%,#12131ab0 54%,#09090c35),url(/gym.webp)'}}>
 <div className="gb-line"><h2>Ocupação atual</h2><span><i/> {live?'Manual':'Simulada'}</span></div>
 <strong>{inside.length}<small> / {capacity}</small></strong><div className="gb-line"><span>Pessoas na unidade</span><b>{Math.round(inside.length/capacity*100)}%</b></div>
 <progress max={capacity} value={inside.length}/><button onClick={()=>go(2,'Presentes')}>Ver quem está aqui <FiArrowRight/></button></section>
 {feed(access,5)}
 <section className="gb-card gb-attention"><h2>Central de atenção</h2>
 <button onClick={()=>go(4,'Em aberto')}><FiClock/><span>Mensalidades em aberto<small>Conferir cobranças</small></span><b>{due.length}</b><FiChevronRight/></button>
 <button onClick={()=>go(2,'Presentes')}><FiActivity/><span>Sem saída registrada<small>Conferir presenças</small></span><b>{inside.length}</b><FiChevronRight/></button>
 <button onClick={()=>go(3)}><FiLogIn/><span>Entradas recusadas<small>{live?'Histórico de acessos':'Histórico da catraca'}</small></span><b>{access.filter(e=>['Pendente','Lotação'].includes(e.action)).length}</b><FiChevronRight/></button>
 </section></div></>}
 {tab===3&&feed(access.filter(e=>match(get(e.id))))}
 {[1,2,4].includes(tab)&&<section className="gb-card gb-table">
 <div className="gb-line"><h2>{count(shown.length,'aluno')}</h2><select value={filter} aria-label="Filtrar alunos" onChange={e=>choose(e.target.value)}>{['Todos','Presentes','Em dia','Em aberto'].map(f=><option key={f}>{f}</option>)}</select></div>
 {tab===1&&<p>{live?'Confira a mensalidade e registre a entrada ou saída.':'Selecione o aluno para simular a leitura da catraca ou conferir o pagamento.'}</p>}
 {shown.map(s=><div className="gb-row" key={s.id}><button onClick={()=>show(s.id)}>{person(s)}</button>{status(s)}<small>{tab===4?money(price(s)):s.inside?'Na unidade':'Fora da unidade'}</small>{tab===2?<button className="gb-link" onClick={()=>show(s.id)}>Abrir <FiChevronRight/></button>:tab===4&&s.paid?<FiCheck/>:action(s)}</div>)}
 {!shown.length&&<p>Nenhum aluno encontrado. Confira o filtro ou a busca.</p>}</section>}
 {tab===5&&<>{financial}<section className="gb-card gb-table"><h2>Mensalidades por plano</h2><p>{live?'Resumo do mês atual.':'Valores de demonstração do mês.'} Clique em um plano para ver os valores previstos.</p>
 {fees.map(plan=>{const list=students.filter(s=>s.plan===plan);return <details key={plan}><summary>{plan} · {count(list.length,'aluno')} · {money(sum(list))} no mês</summary><p>Previsto {money(sum(list))} · Recebido {money(sum(list.filter(s=>s.paid)))}</p></details>})}</section></>}
 {tab===6&&live&&<section className="gb-card"><UnitForm unit={unit} busy={busy} run={async(...args)=>{if(await run(...args))say('Unidade atualizada.');}}/></section>}
 {tab===6&&!live&&<section className="gb-card gb-table"><h2>Ambiente de demonstração</h2><p>Os dados são exemplos temporários. Recarregar a página restaura a turma inicial. Use apenas dados de teste.</p><p>Os perfis simulam a navegação. Nenhum pagamento é processado e nenhuma catraca ou conta real é conectada.</p><button className="gb-btn" onClick={()=>{set(sample());go(owner?0:1);}}><FiRefreshCw/> Restaurar demonstração</button></section>}
 </main></div>
 <dialog aria-label={current?"Ficha do aluno":"Nova matrícula"} ref={dialog} onCancel={()=>open(null)}><div className="gb-line"><h2>{current?'Ficha do aluno':'Nova matrícula'}</h2><button aria-label="Fechar" onClick={()=>open(null)}><FiX/></button></div>
 {popup==='new'&&live&&<Registration unit={unit} busy={busy} run={async(...args)=>{
   const next=await run(...args);
   if(next){go(2);show(next.target);say('Matrícula criada. Confira a mensalidade antes da entrada.');}
 }}/>}
 {popup==='new'&&!live&&<form onSubmit={enroll}><p>Simulação temporária. Use um nome de teste.</p><label>Nome<input name="name" required maxLength={50} pattern=".*\S.*"/></label><label>Plano<select name="plan">{Object.entries(plans).map(([key,value])=><option key={key} value={key}>{key} · {money(value)}</option>)}</select></label><button className="gb-btn primary">Criar matrícula de teste</button></form>}
 {current&&<>{person(current)}<div className="gb-line">{status(current)}<b>{money(price(current))} por mês</b></div>
 <p>{current.inside?'Na unidade':'Fora da unidade'} · {live?'Acesso manual':'Simulação de acesso'}</p>
 {live&&!current.paid&&<p>Dar baixa registra um valor já recebido. Nenhuma cobrança será enviada.</p>}
 <div className="gb-actions"><button className="gb-btn primary" disabled={busy} onClick={()=>change(current.id,'gate')}>{current.inside?'Registrar saída':live?'Registrar entrada':'Simular entrada'}</button>{!current.paid&&<button className="gb-btn" disabled={busy} onClick={()=>change(current.id,'pay')}>{live?'Dar baixa':'Simular pagamento'}</button>}</div>
 </>}{message&&<p role="status">{message}</p>}</dialog>
 </div>;
}
