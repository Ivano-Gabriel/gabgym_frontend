import React,{useState} from 'react';
import {FiChevronRight,FiCopy,FiArrowLeft,FiEye,FiEyeOff} from 'react-icons/fi';
import {pupilAccess} from '../services/apiService';
import {coach} from '../services/coachService';
import {metrics} from './CoachHome';
import './CoachDesk.css';

const title=s=>s.name||s.username;
const date=d=>d.slice(5).split('-').reverse().join('/');
export function AccessForm({student,onClose,load}){
 const [name,setName]=useState(student?.name||''),[handle,setHandle]=useState(student?.username||'');
 const [busy,setBusy]=useState(false),[error,fail]=useState(''),[ticket,setTicket]=useState('');
 const [copied,copy]=useState(''),[visible,reveal]=useState(false);
 const username=handle.trim().toLowerCase();
 const message='Seu acesso ao GabGym\n'+window.location.origin+'/login\nUsuário: '+username+'\nSenha temporária: '+ticket+'\nEntre em até 72 horas e defina sua senha pessoal.';
 async function submit(e){
   e.preventDefault();if(busy)return;
   setBusy(true);fail('');
   try{
     const data=await pupilAccess({op:student?'renew':'create',name:name.trim(),username});
     setTicket(data.ticket);load();
   }catch(err){
     fail(({409:'Este login já existe. Use outro ou convide a pessoa pelo link.',429:'Limite de tentativas atingido. Tente mais tarde.',403:'Acesso já ativado ou indisponível.',400:'Confira o nome e o login.'})[err.response?.status]||'Não foi possível confirmar. Atualize Alunos antes de tentar de novo.');
   }finally{setBusy(false);}
 }
 return <section className="pd-panel">
 <button className="pc-back" disabled={busy} onClick={onClose}><FiArrowLeft/> Alunos</button>
 {ticket?<><h2>Acesso de {name}</h2>
 <p>Login <strong>@{username}</strong> · Senha de uso único, válida por 72 horas. Envie em particular antes de sair desta tela.</p>
 <button type="button" className="pc-back" aria-expanded={visible} onClick={()=>reveal(!visible)}>
   {visible?<><FiEyeOff/>Ocultar acesso</>:<><FiEye/>Mostrar acesso</>}
 </button>
 {visible&&
 <textarea aria-label="Acesso do aluno" readOnly rows={7} value={message} spellCheck={false} autoComplete="off" onFocus={e=>e.target.select()}/>}
 <button className="pc-primary" onClick={async()=>{try{await navigator.clipboard.writeText(message);copy('Dados copiados');}catch{reveal(true);copy('Selecione o texto para copiar.');}}}><FiCopy/> Copiar acesso</button>
 <p role="status">{copied}</p><button className="pc-back" onClick={onClose}>Concluir</button></>:
 <form onSubmit={submit}>
 <h2>{student?'Renovar acesso de '+title(student):'Criar conta de aluno'}</h2>
 {student?<p>A senha anterior de @{username} deixará de funcionar. Só é possível renovar antes do primeiro acesso.</p>:<>
 <p>A conta já nasce vinculada à sua turma. O aluno só precisa entrar pelo navegador, confirmar o vínculo e definir uma senha.</p>
 <label>Nome do aluno<input required disabled={busy} value={name} maxLength={80} autoComplete="off" onChange={e=>setName(e.target.value)}/></label>
 <label>Login do aluno<input required disabled={busy} value={handle} pattern="[a-zA-Z0-9_.\-]{3,40}" maxLength={40} autoCapitalize="none" autoComplete="off" spellCheck="false" onChange={e=>setHandle(e.target.value)}/></label>
 {name.trim().length>=3&&<button className="pc-back" disabled={busy} type="button" onClick={()=>{
    const suggestion=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').slice(0,40).replace(/^\.|\.$/g,'');
    if(suggestion.length>=3){setHandle(suggestion);fail('');}
    else fail('Escolha um login com ao menos 3 letras ou números.');
 }}>Sugerir login pelo nome</button>}
 <p>De 3 a 40 caracteres. Use letras sem acento, números, ponto, traço ou sublinhado.</p></>}
 {error&&<p role="alert">{error}</p>}
 <button className="pc-primary" disabled={busy||!name.trim()}>{busy?'Gerando…':student?'Gerar nova senha':'Criar e gerar senha'}</button></form>}
 </section>;
}
export function Setting({s,kind,load}){
 const bill=kind==='payments';
 const initial=bill?s.payment||'NONE':String(s.target||'');
 const [amount,setAmount]=useState(s.amount==null?'':String(s.amount).replace('.',','));
 const current=(bill?s.dueDate:s.nextDate)||'';
 const [value,change]=useState(initial),[day,pick]=useState(current),[status,set]=useState('');
 const today=s.days.at(-1)?.date;
 async function submit(e){
   e.preventDefault();if(status==='Salvando…')return;
   set('Salvando…');
   try{
     await coach(bill?'payment':'schedule',{student:s.id,linkId:s.linkId,...bill?{payment:value,amount:amount?Number(amount.replace(',','.')):null,dueDate:value==='NONE'?null:day||null,period:s.period}:{target:Number(value)||null,nextDate:day||null}});
     set('Salvo');await load();
   }catch{set('Erro ao salvar. Confira a data e atualize a turma.');}
 }
 return <form className="pd-setting" onSubmit={submit}>
 <label>{bill?'Pagamento do mês':'Dias de treino por semana'}
 <select value={value} onChange={e=>{change(e.target.value);set('');}}>
 {bill?<><option value="NONE">Sem cobrança</option><option value="DUE">Em aberto</option><option value="PAID">Pago</option></>:<>
 <option value="">Sem meta</option>{[1,2,3,4,5,6,7].map(n=><option key={n} value={n}>{n}</option>)}</>}
 </select></label>
 {bill&&value!=='NONE'&&<label>Valor da mensalidade (R$)<input type="text" inputMode="decimal" pattern="[0-9]{1,8}([.,][0-9]{1,2})?" placeholder="0,00" value={amount} onChange={e=>{setAmount(e.target.value);set('');}}/></label>}
 {(!bill||value!=='NONE')&&<label>{bill?'Vencimento neste mês':'Próxima aula'} (opcional)
 <input type="date" value={day} min={bill?s.period:day===current?undefined:today} max={bill&&s.period?new Date(Date.UTC(Number(s.period.slice(0,4)),Number(s.period.slice(5,7)),0)).toISOString().slice(0,10):undefined} onChange={e=>{pick(e.target.value);set('');}}/></label>}
 <button className="pc-primary" disabled={status==='Salvando…'}>Salvar</button> <small role="status">{status}</small>
 </form>;
}
const labels={
 payments:['Pagamentos do mês','Pagaram','Em aberto','Sem cobrança'],
 training:['Treinos em 7 dias','Meta atingida','Em andamento','Sem meta'],
 food:['Alimentação de hoje','Com registro','Sem registro','Sem dados'],
 streak:['Halter da turma','Em sequência','Sem sequência','Sem dados']
};
function detail(s,k){
 const today=s.days?.at(-1);
 if(k==='training')return s.workoutDays==null?'Sem dados':s.workoutDays+(s.target?' de '+s.target:'')+((s.target||s.workoutDays)===1?' dia com treino':' dias com treino')+(s.nextDate?' · Aula '+date(s.nextDate):'');
 if(k==='payments')return !s.payment?'Configurar':s.payment==='PAID'?'Recebido'+(s.amount!=null?' · '+Number(s.amount).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):''):!s.dueDate?'Em aberto':(s.dueDate<today?.date?'Em atraso desde ':'Vence em ')+date(s.dueDate);
 if(k==='food')return !today?'Sem dados':today.meals+' registros · '+Math.round(today.calories||0)+' kcal';
 return s.streak+' dias seguidos'+(s.lastActive?' · Último registro '+date(s.lastActive):'');
}
export function Breakdown({kind,active,go,load}){
 const totals=metrics(active);
 const recorded=kind==='training'&&!totals.training.done.length&&!totals.training.remaining.length;
 const group=recorded?totals.recorded:totals[kind];
 const headings=recorded?['Treinos em 7 dias','Com treino','Sem treino registrado','Sem dados']:labels[kind];
 return <section className="pd-summary">
 <h2>{headings[0]}</h2>
 {kind==='payments'&&<p>Controle manual do mês atual. Marcar um pagamento não envia cobranças.</p>}
 {kind==='training'&&<p>{recorded?'Dias com treino registrado. Defina uma meta individual em “Editar meta e aula”.':'Percentual calculado apenas entre alunos com meta semanal definida.'}</p>}
 {['remaining','unknown','done'].map(key=>!!group[key].length&&<section key={key}>
 <h3>{headings[['done','remaining','unknown'].indexOf(key)+1]} · {group[key].length}</h3>
 {group[key].map(s=><div className="pd-person" key={s.id}>
 <button onClick={()=>go('Alunos',s.id,kind==='food'?'Dieta':kind==='training'?'Planos':'Diário')}><span><strong>{title(s)}</strong><small>{detail(s,kind)}</small></span><FiChevronRight/></button>
 {['training','payments'].includes(kind)&&<details><summary>{kind==='payments'?'Editar pagamento':'Editar meta e aula'}</summary>
 <Setting s={s} kind={kind} load={load}/></details>}
 </div>)}</section>)}
 </section>;
}
