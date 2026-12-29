import {pageTop} from '../utils/pageTop';
import Mamaco from '../components/Mamaco';
import React,{useState} from 'react';
import {FiMoon,FiSun} from 'react-icons/fi';
import {useExperience} from '../context/ExperienceContext';
import {Meter,celebrate} from '../components/Pulse';
import {dayKey} from '../utils/nutrition';
import {sleepLog,sleepMinutes,sleepKey,duration} from '../utils/sleep';

function Sleep({id}){
 const today=dayKey(),[log,set]=useState(()=>sleepLog(id));
 const [day,date]=useState(today),[draft,edit]=useState(log.entries[day]||{}),[goal,target]=useState(log.goal),[error,fail]=useState('');
 const minutes=sleepMinutes(draft.start,draft.end,Number(draft.awake||0));
 const pct=n=>Math.floor(n*100/(log.goal*60));
 const week=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return {d,n:log.entries[dayKey(d)]?.minutes};});
 const nights=week.filter(x=>x.n);
 const current=log.entries[day]?.minutes;
 function update(k,v){edit({...draft,[k]:v});fail('');}
 function choose(d){date(d);edit(log.entries[d]||{});fail('');}
 function save(remove=false){
  if(!remove&&(!day||day>today||!minutes||!Number.isFinite(+goal)||goal<1||goal>23))return fail('Confira a data, a meta e os horários. O tempo acordado precisa ser menor que o intervalo.');
  if(!remove&&day===dayKey()&&draft.end>new Date().toTimeString().slice(0,5))return fail('Esse horário de despertar ainda não chegou. Confira a data.');
  const entries={...log.entries};
  if(remove)delete entries[day];else entries[day]={...draft,minutes};
  const next={goal:remove?log.goal:+goal,entries};
  try{localStorage.setItem(sleepKey(id),JSON.stringify(next));}
  catch{return fail('Sem espaço para salvar neste aparelho.');}
  set(next);fail('');
  if(remove)edit({});else celebrate('Sono registrado · '+duration(minutes),'sleep');
 }
 return <main className="rest-page">
 <section className="rest-sky">
 <FiMoon/><span>RECUPERAÇÃO · {day===today?'HOJE':day.split('-').reverse().join('/')}</span>
 <h1>{current?duration(current):'Meu sono'}</h1>
 <div className="pulse-between">Meta pessoal · {String(log.goal).replace('.',',')} h <b>{current?pct(current)+'%':'—'}</b></div>
 <Meter label="Meta de sono" value={current?pct(current):0}/>
 <p>{!current?'Como foi sua noite?':pct(current)<100?'Abaixo da sua meta. Que tal planejar um horário para desacelerar hoje?':'Você atingiu sua meta de duração. Como acordou?'}</p>
 </section>
 <form className="pulse-box" onSubmit={e=>{e.preventDefault();save();}}>
 <h2>{current?'Editar noite':'Registrar noite'}</h2>
 <label>Data em que acordou<input type="date" value={day} max={today} required onChange={e=>choose(e.target.value)}/></label>
 <div className="rest-fields">{[['start','Dormi às',FiMoon],['end','Acordei às',FiSun]].map(([k,label,Icon])=><label key={k}><Icon/> {label}<input type="time" required value={draft[k]||''} onChange={e=>update(k,e.target.value)}/></label>)}</div>
 <details><summary>Pausas e meta pessoal</summary>
 <div className="rest-fields"><label>Acordado (min)<input type="number" min="0" max="1439" value={draft.awake??''} placeholder="0" onChange={e=>update('awake',e.target.value)}/></label>
 <label>Meta em horas<input type="number" min="1" step=".5" max="23" value={goal} onChange={e=>target(e.target.value)}/></label></div></details>
 <label>Como acordou?<select value={draft.feel||''} onChange={e=>update('feel',e.target.value)}><option value="">Opcional</option><option>Com energia</option><option>Mais ou menos</option><option>Com sono</option></select></label>
 {minutes&&<small>{draft.start>draft.end?'Início na véspera · ':''}{duration(minutes)} de sono estimado</small>}
 {error&&<p role="alert">{error}</p>}
 <button className="pulse-go">{current?'Salvar alterações':'Salvar noite'}</button>
 {current&&<button type="button" onClick={()=>{if(window.confirm('Excluir esta noite?'))save(true);}}>Excluir esta noite</button>}
 <small>Dados de sono salvos só neste navegador. A meta inicial de 8 h é editável.</small>
 </form>
 <section className="pulse-box"><h2>Últimas 7 noites</h2>
 <div className="rest-chart">{week.map(({d,n})=><button key={dayKey(d)} onClick={()=>{choose(dayKey(d));pageTop();}} aria-label={dayKey(d)+(n?' '+duration(n):' sem registro')} aria-pressed={day===dayKey(d)}><i style={{height:n?Math.min(100,pct(n))+'px':'3px'}}/>{'DSTQQSS'[d.getDay()]}</button>)}</div>
 <p>{nights.length?'Média de '+duration(Math.round(nights.reduce((sum,item)=>sum+item.n,0)/nights.length))+' · '+nights.length+' de 7 noites registradas':'Toque em um dia para preencher sua semana.'}</p>
 <details><summary>Quanto sono eu preciso?</summary><p>O CDC indica 8 a 10 horas dos 13 aos 17 anos, pelo menos 7 dos 18 aos 60, 7 a 9 dos 61 aos 64 e 7 a 8 a partir dos 65. A qualidade também importa.</p>
 <p>Tente manter horários regulares e um quarto silencioso. Se os problemas de sono persistirem, converse com um profissional de saúde.</p>
 <a href="https://www.cdc.gov/sleep/about/index.html" target="_blank" rel="noreferrer">Consultar orientações do CDC ↗</a></details>
 </section></main>;
}
export default function SleepPage(){
 const {accountId,settings}=useExperience();
 return accountId?<><Mamaco settings={settings} page="rest"/><Sleep id={accountId} key={accountId}/></>:<p role="status">Carregando perfil…</p>;
}
