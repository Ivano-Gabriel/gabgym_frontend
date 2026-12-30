import React, {useState,useRef} from 'react';
import {addDiaryLog,getDiaryLogs} from '../services/apiService';
import {efforts,sessionEnergy} from '../utils/sessionEnergy';
import {dayKey} from '../utils/nutrition';
import {
  FiArrowDown, FiArrowUp, FiBookmark, FiCheck, FiChevronDown, FiEye,
  FiLayers, FiMessageCircle, FiPlayCircle, FiPlus, FiSend, FiTrash2, FiX
} from 'react-icons/fi';
import {EXERCISE_LIBRARY as library, ROUTINE_DATABASE} from '../data/workoutDatabase';
import {cues} from '../data/trainingCues';
import {MuscleMap, movementFocus} from './MuscleAtlas';
import LazyLoadVideo from './LazyLoadVideo';
import '../styles/trainingLab.css';
import './CoachPlan.css';

const groups = {
  peito:'Peito', costas:'Costas', ombros:'Ombros', biceps:'Bíceps', triceps:'Tríceps',
  quadriceps:'Quadríceps', 'posterior-coxa':'Posterior de coxa', gluteos:'Glúteos',
  'adutores-abdutores':'Adutores e abdutores', panturrilhas:'Panturrilhas',
  abdomen:'Abdômen', trapezio:'Trapézio', antebraco:'Antebraço'
};
const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const plank = id => id === 'prancha-isometrica';
const makeRow = ({exerciseId, sets=3, reps=plank(exerciseId)?'30':'10'}) =>
  ({exerciseId,sets,reps,kg:'',rest:60});
const presets = Object.values(ROUTINE_DATABASE).map(({title,plan}) => ({
  title, rows:plan.filter(r=>library[r.exerciseId]).map(makeRow)
}));
const validRow = row => row && typeof row.exerciseId === 'string'
  && Object.prototype.hasOwnProperty.call(library,row.exerciseId)
  && Number.isInteger(row.sets) && row.sets >= 1 && row.sets <= 15
  && typeof row.reps === 'string' && row.reps.trim() && row.reps.length <= 24
  && typeof row.kg === 'string' && (!row.kg || /^\d{1,4}([.,]\d{1,2})?$/.test(row.kg))
  && Number.isInteger(row.rest) && row.rest >= 0 && row.rest <= 999;
const validPlan = plan => plan && typeof plan.title === 'string' && plan.title.trim()
  && plan.title.length <= 60 && Array.isArray(plan.rows) && plan.rows.length > 0 && plan.rows.length <= 20
  && plan.rows.every(validRow);

export function ExerciseDemo({exerciseId,user}) {
  const ex=typeof exerciseId==='string' && Object.prototype.hasOwnProperty.call(library,exerciseId) && library[exerciseId];
  return ex ? <div className="cp-plan"><Demo ex={ex} user={user}/></div> : null;
}

function Demo({ex,user,children}) {
  const [open,setOpen] = useState(false);
  const [atlas,setAtlas] = useState(false);
  return <>
    <div className="cp-line">
      <button type="button" className="cp-play" aria-expanded={open} onClick={()=>setOpen(!open)}>
        <span className="cp-thumb" style={{backgroundImage:'url("'+ex.image+'")'}}><FiPlayCircle/></span>
        <span><b>{ex.name}</b><small>{groups[ex.muscleGroup]} · {open?'Fechar vídeo':'Ver vídeo'}</small></span>
      </button>
      {children}
    </div>
    {open && <div className="cp-demo">
      <LazyLoadVideo src={ex.localVideo}/>
      <p>{cues[ex.id] || ex.description}</p>
      <button type="button" aria-expanded={atlas} onClick={()=>setAtlas(!atlas)}>Mapa muscular <FiChevronDown/></button>
      {atlas && <div className="studio"><MuscleMap user={user} focus={movementFocus(ex)}/></div>}
    </div>}
  </>;
}

function readProgress(key,rows) {
  try {
    const saved=JSON.parse(sessionStorage.getItem(key));
    if (!Array.isArray(saved)) return [];
    return rows.flatMap((r,i)=>Array.from({length:r.sets},(_,j)=>i+':'+j)).filter(id=>saved.includes(id));
  } catch {return [];}
}

function Summary({plan,user,onAsk,approved,planId}) {
  const storage=approved && user?.id && planId ? 'gabgym:coach:sets:'+user.id+':'+planId+':'+dayKey():null;
  const [done,setDone]=useState(()=>storage?readProgress(storage,plan.rows):[]);
  const [minutes,setMinutes]=useState('');
  const [met,setMet]=useState(3.5);
  const [notice,notify]=useState('');
  const [saved,setSaved]=useState(false);
  const [busy,lock]=useState(false);
  const saving=useRef(false);
  const duration=Number(minutes)*60;
  const calories=sessionEnergy(user?.weight,duration,met);
  const validTime=Number.isInteger(Number(minutes)) && minutes>=1 && minutes<=600;
  function mark(next) {
    setDone(next);
    try {sessionStorage.setItem(storage,JSON.stringify(next));} catch {}
  }
  async function record() {
    if (!storage || saving.current || !validTime || !done.length) return;
    saving.current=true;
    lock(true);
    notify('');
    try {
      const today=dayKey();
      const {data}=await getDiaryLogs(user.id,today);
      if (!Array.isArray(data)) throw Error();
      const exists=data.some(log=>String(log.coachPlanId)===String(planId));
      if (!exists) {
        // Only checked sets are confirmed. Prescribed load and reps are not measured performance.
        const trainingDetails=plan.rows.map(({exerciseId:id},i)=>({
          id,name:library[id].name,sets:done.filter(k=>k.startsWith(i+':')).length
        })).filter(r=>r.sets>0);
        await addDiaryLog({userId:user.id,coachPlanId:planId,type:'exercise',name:'Personal · '+plan.title,
          durationSeconds:duration,trainingDetails,met,calories,calorieSource:user.weight>0?'estimate':'unknown',
          timestamp:Date.now(),logDate:today});
      }
      setSaved(true);
      notify(exists?'Este treino já está no diário de hoje.':'Treino registrado no diário de hoje.');
      try {sessionStorage.removeItem(storage);} catch {}
    } catch {notify('Não foi possível confirmar o registro. Confira a conexão e tente novamente.');}
    finally {saving.current=false;lock(false);}
  }
  const total=plan.rows.reduce((n,r)=>n+r.sets,0);
  return <div className="cp-plan">
    <div className="cp-cover" style={{'--cp-photo':'url(/coach/3.webp)'}}>
      <small>{plan.rows.length} {plan.rows.length===1?'exercício':'exercícios'} · {total} {total===1?"série":"séries"}</small>
      <strong>{plan.title}</strong>
    </div>
    {storage && <div className="cp-session">
      <b>{done.length} de {total} séries feitas</b>
      <small>Marque as séries feitas e confirme a duração ao final.</small>
    </div>}
    {plan.rows.map((row,i)=>{
      const ex=library[row.exerciseId];
      return <div className="cp-ex" key={i+ex.id}>
        <Demo ex={ex} user={user}>
          {onAsk && <button type="button" aria-label={'Tirar dúvida sobre '+ex.name} onClick={()=>onAsk(ex)}><FiMessageCircle/></button>}
        </Demo>
        <div className="cp-prescription">
          <b>{row.sets} × {row.reps}{plank(ex.id)?' s':''}</b>
          {row.kg && <b>{row.kg.replace('.',',')} kg</b>}
          <small>{row.rest?row.rest+' s de descanso':'Sem pausa'}</small>
        </div>
        {storage && <div className="cp-actions">
          {Array.from({length:row.sets},(_,j)=>{
            const key=i+':'+j, checked=done.includes(key);
            return <button key={key} disabled={busy||saved} type="button" aria-pressed={checked} aria-label={ex.name+' • série '+(j+1)}
              onClick={()=>mark(checked?done.filter(k=>k!==key):[...done,key])}>{checked?<FiCheck/>:j+1}</button>;
          })}
        </div>}
      </div>;
    })}
    {storage && done.length>0 && !saved && <div className="cp-session">
      <b>Registrar {done.length} de {total} séries</b>
      <label>Duração em minutos
        <input type="number" disabled={busy} inputMode="numeric" min="1" max="600" value={minutes} placeholder="1 a 600" onChange={e=>setMinutes(e.target.value)}/>
      </label>
      <label>Intensidade
        <select disabled={busy} value={met} onChange={e=>setMet(Number(e.target.value))}>
          {efforts.map(e=><option key={e.met} value={e.met}>{e.label}</option>)}
        </select>
      </label>
      {validTime && user.weight>0 && <small>Gasto estimado de {calories} kcal</small>}
      <button type="button" disabled={busy || !validTime} className="cp-primary" onClick={record}>
        <FiCheck/> {busy?'Conferindo…':'Confirmar no diário de hoje'}
      </button>
    </div>}
    {notice && <small role="status">{notice}</small>}
  </div>;
}

export function PlanView({content,plan,user,onAsk,approved,planId}) {
  return validPlan(plan)
    ? <Summary key={String(planId)+':'+user?.id+':'+dayKey()+':'+approved} plan={plan} user={user} onAsk={onAsk} approved={approved} planId={planId}/>
    : <p>{content}</p>;
}

function Catalog({rows,onToggle,onClose}) {
  const [query,search]=useState('');
  const [group,filter]=useState('');
  const matches = Object.values(library).filter(ex=>
    (!group || ex.muscleGroup===group) &&
    normalize(ex.name+' '+groups[ex.muscleGroup]).includes(normalize(query.trim()))
  );
  return <div className="cp-catalog">
    <div className="cp-line"><b>Biblioteca · {matches.length}</b>
      <button type="button" className="cp-primary" onClick={onClose}><FiCheck/> Concluir ({rows.length})</button>
    </div>
    <input type="search" aria-label="Buscar exercício" placeholder="Buscar exercício ou músculo" value={query} onChange={e=>search(e.target.value)}/>
    <select aria-label="Filtrar por músculo" value={group} onChange={e=>filter(e.target.value)}>
      <option value="">Todos os músculos</option>
      {Object.entries(groups).map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select>
    <div className="cp-results">
      {!matches.length && <p>Nenhum exercício encontrado.</p>}
      {matches.map(ex=>{
        const added=rows.some(r=>r.exerciseId===ex.id);
        return <div key={ex.id} className="cp-ex">
          <Demo ex={ex}>
            <button type="button" disabled={!added && rows.length>=20} aria-pressed={added} aria-label={(added?'Remover ':'Adicionar ')+ex.name}
              onClick={()=>onToggle(ex.id)}>{added?<FiCheck/>:<FiPlus/>}</button>
          </Demo>
        </div>;
      })}
    </div>
  </div>;
}

function readTemplates(key) {
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved)?saved.filter(validPlan):[];
  } catch {return [];}
}

export default function CoachPlan({coachId,...props}) {
  return <Editor key={coachId} storageKey={coachId?'gabgym:coach:templates:'+coachId:null} {...props}/>;
}

function Editor({storageKey,onSend,busy,user}) {
  const [saved,setSaved]=useState(()=>storageKey?readTemplates(storageKey):[]);
  const [title,setTitle]=useState('');
  const [rows,setRows]=useState([]);
  const [panel,open]=useState('');
  const [notice,setNotice]=useState('');
  const [sending,setSending]=useState(false);
  const plan={title:title.trim(),rows};
  const ok=validPlan(plan);
  const locked=busy||sending;
  function toggle(id) {
    setNotice('');
    setRows(rows.some(r=>r.exerciseId===id)
      ?rows.filter(r=>r.exerciseId!==id)
      :[...rows,makeRow({exerciseId:id})]);
  }
  function patch(i,key,value) {
    setRows(rows.map((r,j)=>i===j?{...r,[key]:value}:r));
    setNotice('');
  }
  function move(i,to) {
    const next=rows.slice();
    next.splice(to,0,...next.splice(i,1));
    setRows(next);
  }
  function load(template) {
    if ((rows.length || title.trim()) && !window.confirm('Substituir o rascunho pelo modelo '+template.title+'?')) return;
    setTitle(template.title);
    setRows(template.rows);
    setNotice('');
    open('');
  }
  function saveTemplates(next,message) {
    try {
      localStorage.setItem(storageKey,JSON.stringify(next));
      setSaved(next);
      setNotice(message);
    } catch {setNotice('Sem espaço para salvar modelos neste navegador.');}
  }
  function save() {
    const rest=saved.filter(t=>t.title!==plan.title);
    if (rest.length!==saved.length && !window.confirm('Atualizar o modelo '+plan.title+'?')) return;
    saveTemplates([plan,...rest],'Modelo salvo neste navegador.');
  }
  async function send() {
    if (!ok || locked) return;
    setSending(true);
    setNotice('');
    try {
      const result=await onSend(plan.title,plan);
      if (result===false) return;
      setTitle('');
      setRows([]);
      open('');
      setNotice('Proposta enviada para aprovação.');
    } catch {setNotice('Não foi possível enviar. Revise a conexão e tente de novo.');}
    finally {setSending(false);}
  }
  return <fieldset className="cp-plan" disabled={locked} data-no-tab-swipe="">
    {panel==='preview'
      ? <>
        <button type="button" onClick={()=>open('')}><FiX/> Voltar à edição</button>
        <Summary plan={plan} user={user}/>
      </>
      : <>
        <div className="cp-cover" style={{'--cp-photo':'url(/coach/3.webp)'}}><small>Treino personalizado</small>
          <strong>{rows.length?rows.length+(rows.length===1?' exercício':' exercícios'):'Monte um treino'}</strong>
        </div>
        <div className="cp-actions">
          <button type="button" aria-expanded={panel==='models'} onClick={()=>open(panel==='models'?'':'models')}><FiLayers/> Modelos</button>
          <button type="button" className="cp-primary" aria-expanded={panel==='catalog'} onClick={()=>open(panel==='catalog'?'':'catalog')}><FiPlus/> Exercícios</button>
        </div>
        {panel==='models' && <div className="cp-models">
          <small>Seus modelos ficam neste navegador.</small>
          {[...saved,...presets].map((t,i)=><div key={i} className="cp-line">
            <button type="button" className="cp-play" onClick={()=>load(t)}><span><b>{t.title}</b>
              <small>{i<saved.length?'Meu modelo':'GabGym'} · {t.rows.length} exercícios</small></span>
            </button>
            {i<saved.length && <button type="button" aria-label={'Excluir modelo '+t.title} onClick={()=>{
              if (window.confirm('Excluir o modelo '+t.title+'?')) saveTemplates(saved.filter(s=>s!==t),'Modelo excluído.');
            }}><FiTrash2/></button>}
          </div>)}
        </div>}
        {panel==='catalog' && <Catalog rows={rows} onToggle={toggle} onClose={()=>open('')}/>}
        <label>Nome do treino
          <input maxLength={60} placeholder="Ex.: Treino A · Superiores" value={title} onChange={e=>{setTitle(e.target.value);setNotice('');}}/>
        </label>
        {rows.map((r,i)=>{
          const ex=library[r.exerciseId];
          return <div className="cp-ex" key={ex.id}>
            <Demo ex={ex} user={user}>
              <button type="button" aria-label={'Remover '+ex.name} onClick={()=>toggle(ex.id)}><FiTrash2/></button>
            </Demo>
            <div className="cp-fields">
              <label>Séries<input type="number" inputMode="numeric" min="1" max="15" value={r.sets}
                onChange={e=>patch(i,'sets',e.target.value===''?'':Number(e.target.value))}/></label>
              <label>{plank(ex.id)?'Segundos':'Repetições'}<input value={r.reps} maxLength={24}
                onChange={e=>patch(i,'reps',e.target.value)}/></label>
              <label>Carga (kg)<input inputMode="decimal" placeholder="Livre" maxLength={7} value={r.kg}
                onChange={e=>patch(i,'kg',e.target.value)}/></label>
              <label>Pausa (s)<input type="number" inputMode="numeric" min="0" max="999" value={r.rest}
                onChange={e=>patch(i,'rest',e.target.value===''?'':Number(e.target.value))}/></label>
            </div>
            {!validRow(r) && <small role="alert">Use 1 a 15 séries, informe repetições ou tempo, carga opcional em kg e pausa de 0 a 999 s.</small>}
            {rows.length>1 && <div className="cp-line">
              <small>Posição {i+1} de {rows.length}</small>
              <button type="button" disabled={!i} aria-label={'Subir '+ex.name} onClick={()=>move(i,i-1)}><FiArrowUp/></button>
              <button type="button" disabled={i===rows.length-1} aria-label={'Descer '+ex.name} onClick={()=>move(i,i+1)}><FiArrowDown/></button>
            </div>}
          </div>;
        })}
        {rows.length>0 && <div className="cp-actions">
          {storageKey && <button type="button" disabled={!ok} onClick={save}><FiBookmark/> Salvar modelo</button>}
          <button type="button" disabled={!ok} onClick={()=>open('preview')}><FiEye/> Prévia</button>
        </div>}
      </>}
    {rows.length>0 && !plan.title && <small>Dê um nome ao treino para continuar.</small>}
    {notice && <small role="status">{notice}</small>}
    {rows.length>0 && <button type="button" disabled={!ok} className="cp-primary" onClick={send}>
      <FiSend/> {sending?'Enviando…':'Enviar para aprovação'}
    </button>}
  </fieldset>;
}
