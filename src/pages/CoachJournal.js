import React,{useCallback,useEffect,useRef,useState} from 'react';
import {
  FiArrowDownLeft,FiArrowUpRight,FiCheckCircle,FiChevronRight,FiEdit3,
  FiPlus,FiTrash2,FiX,FiBookOpen,FiUsers
} from 'react-icons/fi';
import {coach} from '../services/coachService';
import './CoachJournal.css';

const kinds={
  VISIT:{label:'Presença',icon:FiCheckCircle,example:'Aula presencial'},
  NOTE:{label:'Nota',icon:FiEdit3,example:'O que lembrar na próxima aula?'},
  IN:{label:'Receita extra',icon:FiArrowDownLeft,example:'Ex.: avaliação avulsa'},
  OUT:{label:'Despesa',icon:FiArrowUpRight,example:'Ex.: aluguel da sala'}
};
const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const format=cents=>currency.format(cents/100);
const cents=amount=>Math.round(Number(amount||0)*100);
const sum=list=>list.reduce((n,item)=>n+cents(item.amount),0);
const name=s=>s?.name||s?.username||'Aluno desvinculado';
const dayStamp=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Maceio'}).format(new Date());
const short=d=>d.slice(5).split('-').reverse().join('/');
const firstDay=date=>date.slice(0,7)+'-01';

function JournalForm({active,today,draft,busy,error,close,submit}){
 const [student,select]=useState(draft.student||'');
 const [date,setDate]=useState(today);
 const [title,setTitle]=useState('');
 const [value,setValue]=useState('');
 const dialog=useRef(null);
 const type=draft.type;
 const money=type==='IN'||type==='OUT';
 const visit=type==='VISIT';
 const amount=money?Number(value.replace(',','.')):0;
 const valid=(!money||(/^\d{1,7}([.,]\d{1,2})?$/.test(value)&&amount>0))&&
   (visit?!!student:!!title.trim())&&date<=today&&date>=firstDay(today);
 useEffect(()=>{
   const el=dialog.current;
   if(el.showModal)el.showModal();
   else el.open=true;
   return ()=>el.close?.();
 },[]);
 return <dialog ref={dialog} className="cj-dialog" aria-labelledby="cj-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
 <form onSubmit={e=>{
    e.preventDefault();
    if(valid&&!busy)submit({type,title:title.trim()||kinds.VISIT.example,amount,date,student:student?Number(student):null});
 }}>
  <div className="cj-line"><h2 id="cj-title">{kinds[type].label}</h2><button type="button" onClick={close} disabled={busy} aria-label="Fechar"><FiX/></button></div>
  {type==='IN'&&<p>Mensalidades pagas já entram no saldo. Registre aqui apenas outros recebimentos.</p>}
  {type==='NOTE'&&<p>Esta nota fica no seu diário profissional. Só você pode ler.</p>}
  {money&&<label>Valor (R$)<input inputMode="decimal" maxLength={10} required placeholder="0,00" value={value} onChange={e=>setValue(e.target.value.trim())}/></label>}
  <label>Aluno{!visit&&' (opcional)'}<select required={visit} value={student} onChange={e=>select(e.target.value)}>
    <option value="">{visit?'Escolher aluno':'Sem aluno específico'}</option>
    {active.map(s=><option key={s.id} value={s.id}>{name(s)} · @{s.username}</option>)}
  </select></label>
  {student&&<p>{money?"Ao encerrar o vínculo, o lançamento fica sem identificação do aluno.":"Ao encerrar o vínculo, este registro também será apagado."}</p>}
  <label>{type==='NOTE'?'Anotação':visit?'Atividade (opcional)':'Descrição'}<textarea rows={type==='NOTE'?4:2} maxLength={140} required={!visit} placeholder={kinds[type].example} value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <label>Data<input type="date" required min={firstDay(today)} max={today} value={date} onChange={e=>setDate(e.target.value)}/></label>
  {error&&<p role="alert">{error}</p>}
  <button type="submit" className="cj-save" disabled={!valid||busy}>{busy?'Salvando…':'Salvar no diário'}</button>
 </form></dialog>;
}

export default function CoachJournal({active,user,go,openMetric}){
 const [entries,setEntries]=useState(null);
 const [filter,setFilter]=useState('');
 const [person,select]=useState('');
 const [search,find]=useState('');
 const [draft,edit]=useState(null);
 const [busy,lock]=useState(false);
 const income=useRef(null),log=useRef(null);
 const [error,fail]=useState('');
 const [notice,report]=useState('');
 const today=dayStamp(),period=firstDay(today);
 const month=new Date(period+'T12:00:00Z').toLocaleString('pt-BR',{month:'long',year:'numeric'});
 const refresh=useCallback(async()=>{
   try{setEntries(await coach('journal',{}));fail('');}
   catch{setEntries(null);fail('Não foi possível abrir os lançamentos.');}
 },[]);
 useEffect(()=>{refresh();},[refresh,user.id,period]);
 async function change(op,p){
   if(busy)return;
   lock(true);fail('');report('');
   try{
     await coach(op,p);
     edit(null);
     if(op==='journal.add'){setFilter('');select('');}
     report(op==='journal.add'?'Registro salvo.':'Registro excluído.');
     await refresh();
   }catch{fail('Não foi possível salvar a alteração. Confira os dados e tente novamente.');}
   finally{lock(false);}
 }
 function create(type,id=person){
   fail('');report('');edit({type,student:id});
 }
 if(!entries)return <div className="cj">{error?<><p role="alert">{error}</p><button className="cj-link" onClick={refresh}>Tentar novamente</button></>:<p>Carregando diário…</p>}</div>;
 const paid=active.filter(s=>s.payment==='PAID'&&s.period===period);
 const missing=paid.filter(s=>s.amount==null).length;
 const fees=sum(paid),extra=sum(entries.filter(r=>r.type==='IN')),out=sum(entries.filter(r=>r.type==='OUT'));
 const visits=entries.filter(r=>r.type==='VISIT');
 const attended=new Set(visits.map(r=>r.student));
 const roster=active.filter(s=>(name(s)+' '+s.username).toLowerCase().includes(search.trim().toLowerCase()));
 const visible=entries.filter(r=>(!filter||r.type===filter)&&(!person||String(r.student)===person))
  .sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 function show(type){
   setFilter(type);select('');
   log.current?.scrollIntoView?.({block:'start'});
 }
 return <section className="cj" aria-label="Diário profissional">
  <div className="cj-hero">
   <small>DIÁRIO · {month}</small>
   <h1>Saldo do mês</h1>
   <strong>{format(fees+extra-out)}</strong>
   <div className="cj-totals">
    <button onClick={()=>income.current?.click()}><span><FiArrowDownLeft/> Receitas</span><b>{format(fees+extra)}</b></button>
    <button onClick={()=>show('OUT')}><span><FiArrowUpRight/> Despesas</span><b>{format(out)}</b></button>
   </div>
  </div>
  <details className="cj-income">
   <summary ref={income}>Mensalidades pagas · {format(fees)}</summary>
   <p>Somam-se as mensalidades dos alunos ativos e as receitas extras de {month}.</p>
   {paid.map(s=><button className="cj-line" key={s.id} onClick={()=>go('Alunos',s.id,'Diário')}><span>{name(s)}</span><b>{s.amount==null?'Sem valor':format(cents(s.amount))}</b><FiChevronRight/></button>)}
   <button className="cj-line" onClick={()=>show('IN')}><span>Receitas extras</span><b>{format(extra)}</b><FiChevronRight/></button>
   <button className="cj-link" onClick={()=>openMetric('payments')}>Gerenciar mensalidades <FiChevronRight/></button>
  </details>
  {missing>0&&<button className="cj-link" onClick={()=>openMetric('payments')}>Pagamentos sem valor no saldo ({missing}) <FiChevronRight/></button>}
  <h2>Registrar</h2>
  <div className="cj-actions">
   {Object.entries(kinds).map(([type,{label,icon:Icon}])=><button key={type} disabled={busy} onClick={()=>type==='VISIT'&&!active.length?go('Alunos'):create(type)}>
    <Icon/><span>{type==='VISIT'&&!active.length?'Vincular aluno':label}</span><FiPlus/></button>)}
  </div>
  <div className="cj-line"><h2>Presença nas aulas</h2><FiUsers/></div>
  <p>{active.filter(s=>attended.has(s.id)).length} de {active.length} alunos com presença marcada neste mês.</p>
  {active.length>4&&<input type="search" aria-label="Buscar aluno na chamada" value={search} placeholder="Buscar nome ou usuário" onChange={e=>find(e.target.value)}/>}
  {active.length>0&&<div className="cj-roster">{!roster.length&&<p>Nenhum aluno encontrado.</p>}{roster.map(s=>{
    const n=visits.filter(r=>r.student===s.id).length;
    return <details key={s.id}><summary>{name(s)} <small>{n} {n===1?'aula':'aulas'}</small></summary>
     <p>@{s.username} · {s.workoutDays} dias com treino registrado nos últimos 7 dias</p>
     <div className="cj-actions">
      <button disabled={busy} onClick={()=>create('VISIT',s.id)}><FiCheckCircle/>Presença</button>
      <button disabled={busy} onClick={()=>create('NOTE',s.id)}><FiEdit3/>Anotar</button>
      <button onClick={()=>{show('NOTE');select(String(s.id));}}><FiBookOpen/>Ver notas</button>
      <button onClick={()=>go('Alunos',s.id,'Diário')}>Ver aluno<FiChevronRight/></button>
     </div>
    </details>;
  })}</div>}
  <div id="cj-log" ref={log} className="cj-line"><h2>Lançamentos</h2><small>{visible.length}</small></div>
  <div className="cj-filters">
   <select aria-label="Filtrar lançamentos" value={filter} onChange={e=>setFilter(e.target.value)}>
    <option value="">Todos os tipos</option>
    {Object.entries(kinds).map(([type,k])=><option key={type} value={type}>{k.label}</option>)}
   </select>
   <select aria-label="Filtrar por aluno" value={person} onChange={e=>select(e.target.value)}>
    <option value="">Toda a turma</option>
    {active.map(s=><option key={s.id} value={s.id}>{name(s)}</option>)}
   </select>
  </div>
  {!draft&&error&&<p role="alert">{error}</p>}
  <div role="status">{notice}</div>
  {!visible.length&&<p>Nenhum lançamento nesta seleção. As mensalidades aparecem no resumo acima.</p>}
  {visible.map(r=>{
   const {label,icon:Icon}=kinds[r.type];
   const s=active.find(a=>a.id===r.student);
   return <article className="cj-entry" key={r.id}>
    <Icon/><div><small>{short(r.date)} · {label}</small>
    <strong>{r.title}</strong>
    {r.student&&<button disabled={!s} onClick={()=>go('Alunos',s.id,'Diário')}>{name(s)} <FiChevronRight/></button>}
    {['IN','OUT'].includes(r.type)&&<b>{r.type==='OUT'?'−':'+'} {format(cents(r.amount))}</b>}</div>
    <button disabled={busy} aria-label={'Excluir '+r.title} onClick={()=>window.confirm('Excluir “'+r.title+'” do diário?')&&change('journal.delete',{id:r.id})}><FiTrash2/></button>
   </article>;
  })}
  {draft&&<JournalForm {...{draft,busy,error,today,active}} close={()=>{edit(null);fail('');}} submit={p=>change('journal.add',p)}/>}
 </section>;
}
