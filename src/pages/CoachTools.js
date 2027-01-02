import GoogleAccess from '../components/GoogleAccess';
import React,{useEffect,useRef,useState} from 'react';
import {FiHome,FiUsers,FiCalendar,FiBookOpen,FiMessageCircle,FiX,FiArrowRight,FiLogOut,FiUser,FiSliders,FiCreditCard,FiActivity,FiCoffee,FiCheck} from 'react-icons/fi';
import {updateUser} from '../services/apiService';
import {Setting} from './CoachDesk';
import './CoachTools.css';

const destinations=[[FiHome,'Hoje'],[FiUsers,'Alunos'],[FiCalendar,'Agenda'],[FiBookOpen,'Diário'],[FiMessageCircle,'Conversas','Chat'],[FiCreditCard,'Pagamentos','payments'],[FiActivity,'Treinos','training'],[FiCoffee,'Alimentação','food']];
export const themes={azul:['Azul elétrico','97,193,255',78],verde:['Verde clássico','103,255,145',0],cromo:['Preto cromado','220,229,243',0]};
export const themeKey=id=>'gg:personal:cor:'+id;
export function palette(key){
 const [,rgb,hue]=themes[key]||themes.azul;
 return {'--pc-rgb':rgb,'--lime':'rgb('+rgb+')','--pc-ink':'#04121d','--pc-symbol':key==='cromo'?'grayscale(1) brightness(1.14)':'hue-rotate('+hue+'deg)'};
}
export function Sheet({type,close,go,openMetric,logout,waiting}){
 const ref=useRef(null),hub=type==='Hub';
 const [leaving,leave]=useState(false);
 useEffect(()=>{
   const el=ref.current;
   el.showModal?.();
   const old=document.body.style.overflow;
   document.body.style.overflow='hidden';
   return ()=>{el.close?.();document.body.style.overflow=old;};
 },[]);
 function hide(action){
   if(leaving)return;
   leave(true);
   setTimeout(()=>{close();action?.();},190);
 }
 const items=hub?destinations:[[FiUser,'Meu perfil'],[FiSliders,'Preferências'],[FiMessageCircle,'Conversas','Chat'],[FiLogOut,'Sair']];
 return <dialog ref={ref} className={'pt-sheet '+(leaving?'pt-leave':'')} aria-label={hub?'Hub do personal':'Menu'} onCancel={e=>{e.preventDefault();hide();}} onClick={e=>{if(e.target===ref.current)hide();}}>
 <section><header><h2>{hub?'Hub do personal':'Minha conta'}</h2><button aria-label="Fechar" onClick={()=>hide()}><FiX/></button></header>
 <div className={hub?'pt-grid':'pt-list'}>{items.map(([Icon,label,key])=><button key={label} onClick={()=>hide(()=>label==='Sair'?logout():['training','payments','food'].includes(key)?openMetric(key):go(key||label))}><Icon/>{label}{key==='Chat'&&waiting>0?' ('+waiting+')':''}</button>)}</div>
 </section></dialog>;
}

export function Account({tab,user,theme,choose,load,go}){
 const [name,setName]=useState(user.name||''),[status,set]=useState('');
 const prefs=tab==='Preferências';
 return <div className="pt-account">
 <div className="pt-banner" style={{'--pt-img':'url(/coach/6.webp)'}}><small>@{user.username}</small><h2>{tab}</h2></div>
 {prefs?<><h3>Aparência</h3><p>Escolha a cor do seu painel neste dispositivo.</p>
 {Object.entries(themes).map(([key,[label,rgb]])=><button key={key} aria-pressed={theme===key} onClick={()=>{localStorage.setItem(themeKey(user.id),key);choose(key);}}><i style={{background:'rgb('+rgb+')'}}/>{label}{theme===key&&<FiCheck/>}</button>)}</>:
 <><form className="pd-setting" onSubmit={async e=>{
   e.preventDefault();set('Salvando…');
   try{await updateUser(user.id,{name:name.trim()});await load();set('Perfil atualizado.');}catch{set('Não foi possível salvar o perfil.');}
 }}><label>Nome profissional<input required value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label>
 <button disabled={!name.trim()||status==='Salvando…'} className="pc-primary">Salvar perfil</button> <small role="status">{status}</small></form>
    <GoogleAccess link role="PERSONAL"/>

 <button onClick={()=>go('Preferências')}><FiSliders/> Preferências <FiArrowRight/></button></>}
 </div>;
}
const fmt=d=>new Date(d+'T12:00:00-03:00').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short',timeZone:'America/Maceio'});
export function Agenda({active,go,load}){
 const today=active[0]?.days.at(-1)?.date;
 const sorted=[...active].sort((a,b)=>(a.nextDate||'9999').localeCompare(b.nextDate||'9999'));
 return <section className="pt-agenda"><div className="pt-banner" style={{'--pt-img':'url(/coach/3.webp)'}}><small>Próximas aulas</small><h2>Agenda</h2><p>{active.filter(s=>s.nextDate&&s.nextDate===today).length} para hoje</p></div>
 {!active.length&&<button className="pc-primary" onClick={()=>go('Alunos')}>Ver alunos</button>}
 {['Hoje','A seguir','Reagendar','Sem data'].map((label,i)=>{
 const group=sorted.filter(s=>(!s.nextDate?3:s.nextDate===today?0:s.nextDate>today?1:2)===i);
 return group.length?<section key={label}><h3>{label} · {group.length}</h3>{group.map(s=><div key={s.linkId} className="pd-person">
 <button onClick={()=>go('Agenda',s.id)}><span><strong>{s.name||s.username}</strong><small>{s.nextDate?fmt(s.nextDate):'Combinar aula'}</small></span><FiArrowRight/></button>
 <details><summary>Agendar e ajustar meta</summary><Setting s={s} kind="training" load={load}/></details></div>)}</section>:null;
 })}</section>;
}
