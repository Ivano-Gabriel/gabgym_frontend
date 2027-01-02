import React,{useState} from 'react';
import {FiHome} from 'react-icons/fi';
export function UnitForm({unit,run,busy}){
 return <form className="gb-config" onSubmit={e=>{
   e.preventDefault();
   run('setup',Object.fromEntries(new FormData(e.currentTarget)));
 }}>
 <h2><FiHome/> {unit.title?'Minha unidade':'Crie sua unidade'}</h2>
 <p>Somente seu perfil Personal acessa esta unidade. A matrícula é individual e as mensalidades ficam separadas da consultoria.</p>
 <label>Nome da academia<input name="title" required maxLength="60" defaultValue={unit.title} pattern=".*\S.*"/></label>
 <label>Capacidade simultânea<input type="number" name="capacity" required min="1" max="10000" defaultValue={unit.capacity}/></label>
 <button className="gb-btn primary" disabled={busy}>{busy?'Salvando…':unit.title?'Salvar alterações':'Criar unidade'}</button>
 {unit.title&&<small>Recebimentos e acessos são registrados manualmente. Não há cobrança automática ou catraca física. O mês segue o horário de Maceió.</small>}
 </form>;
}
export function Registration({unit,run,busy}){
 const [link,choose]=useState('');
 return <form onSubmit={e=>{
   e.preventDefault();
   run('enroll',Object.fromEntries(new FormData(e.currentTarget)));
 }}>
 <label>Origem<select value={link} onChange={e=>choose(e.target.value)}>
   <option value="">Cadastro manual</option>
   <optgroup label="Alunos do Personal">
    {unit.choices.map(s=><option key={s.id} value={s.id}>{s.name} · @{s.username}</option>)}
   </optgroup>
 </select></label>
 {link?<><input type="hidden" name="link" value={link}/><p>Confirme a autorização do aluno. Somente o nome será copiado para a matrícula.</p></>:<label>Nome do aluno<input name="name" required maxLength="60" pattern=".*\S.*"/></label>}
 <label>Plano<input name="plan" defaultValue="Mensal" required maxLength="40" pattern=".*\S.*"/></label>
 <label>Mensalidade (R$)<input name="amount" type="number" inputMode="decimal" required step=".01" min="0" max="999999"/></label>
 <button className="gb-btn primary" disabled={busy}>{busy?'Salvando…':'Confirmar matrícula'}</button>
 </form>;
}
