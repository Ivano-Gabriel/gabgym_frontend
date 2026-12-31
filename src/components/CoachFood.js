import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {FiCheck,FiEdit3,FiMessageCircle,FiPlus,FiRefreshCw,FiSend,FiTrash2} from 'react-icons/fi';
import {getFoods} from '../services/apiService';
import {coach} from '../services/coachService';
import {dayKey,summarizeDay,scaleFood,isValidServingCount,estimateRestingEnergy} from '../utils/nutrition';
import {suggestDailyGoals} from '../utils/nutritionGoals';
import './CoachFood.css';

const fmt=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:1});
const desc=f=>f.unit||f.servingDesc||'porção';
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fresh=()=>({title:'Minha rotina alimentar',energy:null,note:'',meals:[]});
const validEnergy=n=>Number.isInteger(n)&&n>=1200&&n<=7000;
const validText=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
const validKcal=n=>n===null||(Number.isInteger(n)&&n>=0&&n<=5000);
function valid(plan){
 return plan&&validText(plan.title,60)&&typeof plan.note==='string'&&plan.note.length<=600&&
 (plan.energy===null||validEnergy(plan.energy))&&Array.isArray(plan.meals)&&plan.meals.length>0&&plan.meals.length<=10&&
 plan.meals.every(m=>validText(m?.name,45)&&Array.isArray(m.items)&&m.items.length>0&&m.items.length<=15&&
 m.items.every(i=>validText(i?.name,65)&&validText(i.portion,90)&&validKcal(i.calories)));
}

export function useCoachDiet(student,refresh=0){
 const [record,setRecord]=useState(null);
 useEffect(()=>{
   if(!student)return;
   let alive=true;
   const read=()=>coach('food.mine',{}).then(data=>{
     if(alive)setRecord(data?.student===student&&valid(data.plan)?data:null);
   }).catch(()=>{if(alive)setRecord(null);});
   read();
   window.addEventListener('focus',read);
   return ()=>{alive=false;window.removeEventListener('focus',read);};
 },[student,refresh]);
 const diet=record&&record.student===student?record:null;
 const energy=valid(diet?.activePlan)?diet.activePlan.energy:null;
 return {diet,energy};
}

export function DietNotice({diet}){
 return diet?.status==='PENDING'?<Link className="cf-notice" to="/alimentacao"><FiSend/> Nova ficha alimentar · Conferir agora</Link>:null;
}

function Meals({plan,remove,onChat,pick}){
 return <div className="cf-meals">{plan.meals.map((meal,i)=><div className="cf-meal" key={i}>
   <strong>{meal.name}</strong>
   {meal.items.map((f,j)=><div key={j} className="cf-line">
    <span>{f.name}<small>{f.portion}{f.calories!=null?' · '+fmt(f.calories)+' kcal':''}</small></span>
    {remove&&<button type="button" aria-label={'Remover '+f.name} onClick={()=>remove(i,j)}><FiTrash2/></button>}
    {pick&&<button type="button" onClick={()=>pick(f)} aria-label={'Preparar registro de '+f.name}><FiPlus/> Registrar</button>}
   </div>)}
   {onChat&&<button type="button" className="cf-link" onClick={()=>onChat('Sobre '+meal.name+' ('+meal.items.map(f=>f.name).join(', ')+') — ')}><FiMessageCircle/> Conversar sobre a refeição</button>}
 </div>)}</div>;
}

function Plan({data,onChat,decide,busy,pick}){
 const {plan,status}=data;
 if(!plan)return null;
 if(!valid(plan))return <p role="alert">Ficha incompatível. Peça uma atualização no chat.</p>;
 return <div className="cf-box">
 <small>{status==='ACTIVE'?'EM USO':status==='PENDING'?'AGUARDANDO ACEITE':'MODO LIVRE'}</small>
 <h3>{plan.title}</h3>
 {plan.energy&&<p>Referência diária · {fmt(plan.energy)} kcal</p>}
 {plan.note&&<p className="cf-note">{plan.note}</p>}
 <Meals plan={plan} onChat={onChat} pick={status==='ACTIVE'?pick:null}/>
 {decide&&<>
 <p>{status==='ACTIVE'?'Continue registrando o que consumiu. Você pode trocar para o modo livre quando quiser.':'Ao usar esta ficha, a referência dela, se houver, terá prioridade em Hoje e Alimentação. Seus registros e ajustes pessoais serão mantidos.'}</p>
 <div className="cf-actions">
 {status!=='ACTIVE'&&<button type="button" disabled={busy} className="cf-primary" onClick={()=>decide('ACTIVE')}><FiCheck/> Usar esta ficha</button>}
 {status!=='OFF'&&<button type="button" disabled={busy} onClick={()=>decide('OFF')}>Seguir livre</button>}
 </div></>}
 </div>;
}

export function DietPanel({diet,total,reload,pick}){
 const [busy,lock]=useState(false),[error,fail]=useState('');
 if(!diet||diet.status==='OFF')return null;
 const energy=valid(diet.activePlan)?diet.activePlan.energy:null;
 const decide=async status=>{
   lock(true);fail('');
   try{
    await coach('food.decide',{student:diet.student,linkId:diet.linkId,version:diet.version,status});
    reload();
   }catch{fail('Ficha indisponível ou atualizada. Reabra a página para conferir.');}
   finally{lock(false);}
 };
 return <section className="cf-food cf-daily">
 <details open={diet.status==='PENDING'}>
 <summary>{diet.status==='PENDING'?'Nova ficha do personal':'Minha ficha alimentar'} · {diet.plan.title}</summary>
 {diet.status==='PENDING'&&valid(diet.activePlan)&&<><Plan data={{plan:diet.activePlan,status:'ACTIVE'}} pick={pick}/><p>Esta ficha fica ativa até você usar a nova ou escolher o modo livre.</p></>}
 <Plan data={diet} decide={decide} busy={busy} pick={pick}/>
 {error&&<p role="alert">{error}</p>}
 <Link to="/meu-personal">Conversar com o personal →</Link>
 </details>
 {energy>0&&<p role="status">{total>energy?fmt(total-energy)+' kcal acima da referência da ficha. Continue registrando normalmente e tire dúvidas no chat.':fmt(total)+' de '+fmt(energy)+' kcal na referência da ficha.'}</p>}
 </section>;
}

function Editor({initial,estimate,send,busy}){
 const [plan,set]=useState(()=>valid(initial)?initial:fresh());
 const [meal,select]=useState('Café da manhã');
 const [query,search]=useState(''),[food,choose]=useState(null),[amount,count]=useState('1');
 const [catalog,store]=useState([]),[manual,toggle]=useState(false),[portion,quantity]=useState(''),[kcal,energy]=useState('');
 const [error,fail]=useState('');
 useEffect(()=>{
  let alive=true;
  getFoods().then(r=>{if(alive)store(Array.isArray(r.data)?r.data:[]);}).catch(()=>{if(alive)fail('Catálogo indisponível. Use o registro manual.');});
  return ()=>{alive=false;};
 },[]);
 const patch=diff=>set(old=>({...old,...diff}));
 const results=query.trim()&&!manual&&!food?catalog.filter(f=>fold(f.name).includes(fold(query.trim()))).slice(0,8):[];
 const scaled=food&&isValidServingCount(amount)?scaleFood(food,amount):null;
 function add(){
   const item=manual?{name:query.trim(),portion:portion.trim(),calories:kcal===''?null:Number(kcal)}:
     scaled?{name:food.name,portion:fmt(amount)+' × '+desc(food),...scaled,foodId:food.id,servings:Number(amount)}:null;
   if(!meal.trim()||!item||!validText(item.name,65)||!validText(item.portion,90)||!validKcal(item.calories)){
      fail('Confira refeição, alimento, porção e calorias.');return;
   }
   const index=plan.meals.findIndex(m=>fold(m.name)===fold(meal.trim()));
   if(index===-1&&plan.meals.length>=10){fail('Limite de 10 refeições por ficha.');return;}
   if(index>=0&&plan.meals[index].items.length>=15){fail('Limite de 15 alimentos na refeição.');return;}
   patch({meals:index===-1?[...plan.meals,{name:meal.trim(),items:[item]}]:
     plan.meals.map((m,i)=>index===i?{...m,items:[...m.items,item]}:m)});
   search('');choose(null);count('1');quantity('');energy('');fail('');
 }
 function remove(i,j){
   patch({meals:plan.meals.map((m,k)=>i===k?{...m,items:m.items.filter((_,l)=>l!==j)}:m).filter(m=>m.items.length)});
 }
 const validDraft=valid(plan);
 const pending=!!(query.trim()||food||portion.trim()||kcal);
 const tooLarge=new Blob([JSON.stringify(plan)]).size>21000;
 const items=plan.meals.flatMap(m=>m.items);
 return <div className="cf-box">
 <h3>Organizar ficha alimentar</h3>
 <p>Transcreva o plano elaborado por nutricionista. O aluno escolhe se quer seguir a ficha.</p>
 <label>Título<input value={plan.title} maxLength={60} onChange={e=>patch({title:e.target.value})}/></label>
 <label>Referência diária em kcal (opcional)<input type="number" inputMode="numeric" min={1200} max={7000} placeholder="Usar a referência do aluno" value={plan.energy??''} onChange={e=>patch({energy:e.target.value===''?null:Number(e.target.value)})}/></label>
 {plan.energy!==null&&!validEnergy(plan.energy)&&<p role="alert">Informe de 1.200 a 7.000 kcal ou deixe em branco.</p>}
 {estimate&&<button type="button" className="cf-link" onClick={()=>patch({energy:estimate.calories})}>Usar estimativa do perfil · {fmt(estimate.calories)} kcal</button>}
 <Meals plan={plan} remove={remove}/>
 <div className="cf-meal">
 <label>Refeição<input value={meal} maxLength={45} onChange={e=>select(e.target.value)} placeholder="Nome da refeição"/></label>
 <div className="cf-actions">{Array.from(new Set([...plan.meals.map(m=>m.name),'Café da manhã','Almoço','Lanche','Jantar'])).map(m=><button type="button" key={m} aria-pressed={m===meal} onClick={()=>select(m)}>{m}</button>)}</div>
 <label>{manual?'Alimento':'Buscar no catálogo'}<input value={query} maxLength={65} onChange={e=>{search(e.target.value);choose(null);}} placeholder="Ex. banana"/></label>
 {results.map(f=><button key={f.id} type="button" className="cf-result" onClick={()=>{choose(f);search(f.name);count('1');}}>{f.name}<small>{desc(f)} · {fmt(f.calories)} kcal</small></button>)}
 {!manual&&query.trim()&&!food&&!results.length&&<p>Sem resultados. Experimente o modo manual.</p>}
 {manual?<><label>Porção<input value={portion} maxLength={90} onChange={e=>quantity(e.target.value)} placeholder="Ex. 1 unidade"/></label>
 <label>Calorias da porção (opcional)<input type="number" min={0} max={5000} value={kcal} onChange={e=>energy(e.target.value)}/></label></>:food&&<>
 <label>Porções de {desc(food)}<input type="number" min={0.25} max={20} step={0.25} inputMode="decimal" value={amount} onChange={e=>count(e.target.value)}/></label>
 <p>{scaled?fmt(scaled.calories)+' kcal · '+fmt(scaled.protein)+' g de proteína':'Use entre 0,25 e 20 porções.'}</p></>}
 <div className="cf-actions">
 <button type="button" className="cf-link" onClick={()=>{toggle(!manual);choose(null);quantity('');energy('');}}>{manual?'Usar catálogo':'Modo manual'}</button>
 {pending&&<button type="button" className="cf-link" onClick={()=>{search('');choose(null);quantity('');energy('');fail('');}}>Limpar</button>}
 <button type="button" disabled={manual?!query.trim()||!portion.trim():!scaled} onClick={add}><FiPlus/> Incluir alimento</button>
 </div>
 {error&&<p role="alert">{error}</p>}
 </div>
 <label>Observação para o aluno<textarea maxLength={600} value={plan.note} onChange={e=>patch({note:e.target.value})}/></label>
 {items.length>0&&<p>Itens com calorias informadas · {fmt(items.reduce((acc,f)=>acc+(f.calories||0),0))} kcal ({items.filter(f=>f.calories!=null).length}/{items.length})</p>}
 {pending&&<p>Inclua ou limpe o alimento em edição antes de enviar.</p>}
 {tooLarge&&<p>Reduza a quantidade de itens antes de enviar.</p>}
 {initial&&<p>A ficha em uso continua ativa até a aprovação da nova ou a escolha do modo livre.</p>}
 <button type="button" className="cf-primary" disabled={!validDraft||pending||tooLarge||busy} onClick={()=>send(plan)}><FiSend/> {busy?'Enviando…':'Enviar para aprovação'}</button>
 </div>;
}

function History({logs,onChat}){
 const days={};
 for(const row of logs||[])if(row.type==='food')(days[row.logDate]??=[]).push(row);
 return <div className="cf-box"><h3>Últimos 7 dias</h3>
 {!Object.keys(days).length&&<p>Nenhum alimento registrado nesse período.</p>}
 {Object.keys(days).sort().reverse().map(d=>{
  const stats=summarizeDay(days[d]);
  return <details key={d} open={d===dayKey()}>
   <summary>{d.split('-').reverse().slice(0,2).join('/')} · {stats.meals} registros · {fmt(stats.calories)} kcal</summary>
   <p>Proteína {fmt(stats.protein)} g · Carboidrato {fmt(stats.carbs)} g · Gordura {fmt(stats.fat)} g</p>
   {days[d].map(r=><div key={r.id} className="cf-line">
   <span>{String(r.name)}<small>{fmt(r.calories)} kcal</small></span>
   {onChat&&<button type="button" aria-label={'Conversar sobre '+String(r.name)} onClick={()=>onChat('Sobre '+String(r.name)+' em '+d.split('-').reverse().join('/')+' — ')}><FiMessageCircle/></button>}
   </div>)}
  </details>;
 })}</div>;
}

export default function CoachFood({studentId,linkId,user,studentMode=false,onChat,studentName}){
 const [data,set]=useState(null),[edit,change]=useState(false),[busy,lock]=useState(false);
 const [reload,bump]=useState(0),[error,fail]=useState(''),[notice,say]=useState('');
 useEffect(()=>{
  let alive=true;
  coach('food',{student:studentId,linkId}).then(r=>{if(alive){set(r);fail('');}}).catch(()=>{if(alive){set(null);fail('Ficha indisponível. Verifique a conexão e o vínculo.');}});
  return ()=>{alive=false;};
 },[studentId,linkId,reload]);
 const save=async(op,p,success)=>{
   if(busy)return;
   lock(true);fail('');say('');
   try{
     await coach(op,{student:studentId,linkId,...p});
     change(false);say(success);bump(v=>v+1);
   }catch(e){fail('Não foi possível salvar. Atualize a ficha e confira o vínculo.');}
   finally{lock(false);}
 };
 const profile=studentMode?user:data?.share?data.profile:null;
 const estimate=suggestDailyGoals(profile),rest=estimateRestingEnergy(profile);
 const today=summarizeDay((data?.logs||[]).filter(r=>r.logDate===dayKey()));
 return <section className="cf-food">
 <div className="cf-cover" style={{'--cf-cover':'url(/coach/15.webp)'}}>
 <small>{studentName||'Alimentação'} · Hoje</small>
 <strong>{fmt(today.calories)} <span>kcal</span></strong>
 <p>{today.meals} {today.meals===1?'registro':'registros'} · {fmt(today.water)} ml de água</p>
 </div>
 <div className="cf-actions">
 <button type="button" disabled={busy} onClick={()=>bump(v=>v+1)}><FiRefreshCw/> Atualizar</button>
 {onChat&&<button type="button" onClick={()=>onChat('Sobre a alimentação de hoje — ')}><FiMessageCircle/> Conversar</button>}
 </div>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {!data&&!error&&<p>Buscando ficha…</p>}
 {data&&<>
 {studentMode&&<div className="cf-box">
 <p>O personal {data.share?'pode usar':'só poderá usar com sua autorização'} seu peso, altura, idade, gênero, atividade e objetivo nas estimativas.</p>
 <button type="button" disabled={busy} onClick={()=>save('food.share',{share:!data.share},data.share?'Compartilhamento encerrado.':'Perfil compartilhado.')}>{data.share?'Parar de compartilhar perfil':'Autorizar compartilhamento do perfil'}</button>
 </div>}
 <div className="cf-box">
 <h3>Estimativas do perfil</h3>
 {!studentMode&&!data.share?<p>O aluno pode autorizar as estimativas em Meu personal.</p>:<>
 {rest&&<p>Repouso · {fmt(rest)} kcal por dia</p>}
 {estimate?<p>Manutenção · {fmt(estimate.maintenance)} kcal<br/>Referência do app · {fmt(estimate.calories)} kcal</p>:<p>Estimativa indisponível. Confira se o perfil está completo.</p>}
 <small>Valores aproximados. O gasto em repouso não é a meta de alimentação.</small></>}
 </div>
 {!studentMode&&<button type="button" className="cf-primary" onClick={()=>change(!edit)} disabled={busy}><FiEdit3/>{edit?'Cancelar edição':data.plan?'Editar ficha':'Montar ficha alimentar'}</button>}
 {edit&&!studentMode?<Editor initial={data.plan} estimate={estimate} send={plan=>save('food.send',{plan},'Ficha enviada ao aluno.')} busy={busy}/>:<>
 {!data.plan&&studentMode&&<p>Você está no modo livre. Quando chegar uma ficha, ela aparecerá aqui.</p>}
 {data.status==='PENDING'&&valid(data.activePlan)&&<Plan data={{plan:data.activePlan,status:'ACTIVE'}} onChat={onChat}/>}
 <Plan data={data} busy={busy} onChat={onChat} decide={studentMode?status=>save('food.decide',{status,version:data.version},status==='ACTIVE'?'Ficha ativa na Alimentação.':'Modo livre ativado.'):null}/>
 {studentMode&&<Link to="/alimentacao">Abrir alimentação →</Link>}
 </>}
 <History logs={data.logs} onChat={onChat}/>
 </>}
 </section>;
}
