import React,{useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {FiActivity,FiArrowUpRight,FiClock,FiRefreshCw,FiShield,FiUserCheck} from 'react-icons/fi';
import {getPersonalConnection,requestPersonal,getDiaryLogs} from '../services/apiService';
import {dayKey,summarizeDay} from '../utils/nutrition';
import {coach} from '../services/coachService';
import {useExperience} from '../context/ExperienceContext';
import CoachChat from './CoachChat';

const validName=/^[A-Za-z0-9_.-]{3,40}$/;
function readInvite(){
  const name=new URLSearchParams(window.location.search).get('personal')||sessionStorage.getItem('coachInvite')||'';
  return validName.test(name)?name:'';
}

function SharedDay({userId,version}){
  const {settings}=useExperience();
  const [logs,setLogs]=useState(null);
  const date=dayKey();
  useEffect(()=>{
    let alive=true;
    setLogs(null);
    getDiaryLogs(userId,date).then(({data})=>{
      if(alive)setLogs(Array.isArray(data)?data:false);
    }).catch(()=>{if(alive)setLogs(false);});
    return ()=>{alive=false;};
  },[userId,date,version]);
  if(!logs)return <p role="status">{logs===null?'Buscando registros de hoje…':'Diário indisponível. Atualize para tentar de novo.'}</p>;
  const total=summarizeDay(logs);
  const activity=logs.filter(x=>['exercise','cardio'].includes(x.type)).length;
  return <div className="gg-pupil-stats" aria-label="Registros compartilhados hoje">
    <Link to={settings.food?"/alimentacao":"/configuracoes"}>
      <span>Alimentação <FiArrowUpRight/></span>
      <strong>{total.calories.toLocaleString('pt-BR')} kcal</strong>
      <small>{settings.food?total.water.toLocaleString('pt-BR')+' ml':'Ativar alimentação'}</small>
    </Link>
    <Link to={settings.workout?"/treino":"/configuracoes"}>
      <span>Treino <FiArrowUpRight/></span>
      <strong>{activity} {activity===1?'atividade':'atividades'}</strong>
      <small><FiActivity/> {settings.workout?'Ir para treino':'Ativar treino'}</small>
    </Link>
  </div>;
}

export default function StudentCoachPanel({userId,user}){
  const [link,setLink]=useState(null);
  const [invite,setInvite]=useState(readInvite);
  const [name,setName]=useState(invite);
  const [consent,setConsent]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  const lock=useRef(false);
  const active=link?.status==='ACTIVE';
  const pending=link?.status==='PENDING';
  const username=name.trim().replace(/^@/,'');
  const refresh=()=>setVersion(x=>x+1);
  useEffect(()=>{sessionStorage.removeItem('coachInvite');},[]);
  useEffect(()=>{
    let alive=true;
    setBusy(true);
    setError('');
    setConfirm(false);
    getPersonalConnection().then(({data})=>{
      if(alive)setLink(data);
    }).catch(()=>{
      if(alive){setLink(null);setError('Não foi possível consultar o vínculo.');}
    }).finally(()=>{if(alive)setBusy(false);});
    return ()=>{alive=false;};
  },[userId,version]);
  const connect=async e=>{
    e.preventDefault();
    if(!consent||!validName.test(username)||lock.current||busy)return;
    lock.current=true;
    setBusy(true);setError('');setNotice('');
    try{
      const {data}=await requestPersonal(username);
      setInvite('');setName('');setConsent(false);
      setLink({...data,coachUsername:data.coachUsername||username});
    }catch(err){
      const status=err.response?.status;
      setError(status===404?'Personal não encontrado. Confira o usuário.':
        status===409?'Já existe um vínculo ou solicitação. Atualize para conferir.':
        'Não foi possível confirmar o envio. Atualize antes de tentar novamente.');
    }finally{lock.current=false;setBusy(false);}
  };
  const disconnect=async()=>{
    if(lock.current||busy)return;
    lock.current=true;
    setBusy(true);setError('');
    try{
      await coach('unlink',{student:userId,linkId:link.id});
      setNotice(active?'Acesso revogado.':'Solicitação cancelada.');
      setConfirm(false);setLink({status:'NONE'});
    }catch{setError('Não conseguimos confirmar o cancelamento. Atualize para conferir.');}
    finally{lock.current=false;setBusy(false);}
  };
  return <section className="gg-pupil-panel" aria-label="Meu acompanhamento">
    <div className="gg-pupil-card">
      <div className="gg-pupil-head">
        <div>
          <span className="gg-personal-kicker">{active?<FiUserCheck/>:pending?<FiClock/>:<FiShield/>}
            {active?'ACOMPANHAMENTO ATIVO':pending?'AGUARDANDO ACEITE':invite?'CONVITE':'ACOMPANHAMENTO'}
          </span>
          <h2>{active||pending?'@'+link.coachUsername:invite?'Conferir convite':'Conectar personal'}</h2>
        </div>
        <button type="button" disabled={busy} onClick={refresh} aria-label="Atualizar Meu Personal"><FiRefreshCw/></button>
      </div>
      {!link&&busy&&<p role="status">Consultando vínculo…</p>}
      {notice&&<p role="status">{notice}</p>}
      {error&&<p role="alert">{error}</p>}
      {(active||pending)&&invite&&invite.toLowerCase()!==link.coachUsername?.toLowerCase()&&
        <p>O convite de @{invite} não substitui seu vínculo atual.</p>}
      {pending&&<>
        <p>Seu personal precisa aceitar o pedido. Até lá, seu diário continua privado.</p>
        <button className="gg-pupil-secondary" disabled={busy} onClick={disconnect}>Cancelar solicitação</button>
      </>}
      {active&&<>
        <p>Compartilhado hoje</p>
        <SharedDay userId={userId} version={version}/>
      </>}
      {link&&!active&&!pending&&<>
        <p>Nenhum profissional tem acesso aos seus registros. Confira o usuário antes de enviar o pedido.</p>
        <form className="gg-pupil-request" onSubmit={connect}>
          <label>Usuário do personal
            <input value={name} maxLength={41} required pattern="@?[A-Za-z0-9_.\-]{3,40}"
              disabled={busy} autoCorrect="off" autoCapitalize="none" spellCheck={false}
              placeholder="Ex.: treinador.gab" onChange={e=>{setName(e.target.value);setConsent(false);}}/>
          </label>
          <label className="gg-pupil-consent">
            <input required type="checkbox" checked={consent} disabled={busy||!validName.test(username)}
              onChange={e=>setConsent(e.target.checked)}/>
            <span>Autorizo este personal {validName.test(username)&&<strong>@{username} </strong>}
              a ver meu nome, usuário, frequência, histórico de alimentação, água, treinos e metas após aceitar o pedido. Ele também verá as mensagens e fotos que eu enviar. Posso revogar o acesso quando quiser. Isso exclui a conversa, as fotos e os planos do vínculo.</span>
          </label>
          <button type="submit" className="gg-pupil-action" disabled={busy||!consent||!validName.test(username)}>SOLICITAR ACOMPANHAMENTO</button>
        </form>
      </>}
    </div>
    {active&&<>
      <CoachChat peer={'@'+link.coachUsername} key={link.id} linkId={link.id} studentId={userId} user={user} studentMode/>
      <div className="gg-pupil-manage">
        {confirm?<div className="gg-pupil-card">
          <strong>Encerrar o vínculo com @{link.coachUsername}?</strong>
          <p>O personal perderá acesso ao diário. A conversa, as fotos e os planos deste vínculo serão excluídos.</p>
          <div>
            <button disabled={busy} className="gg-pupil-secondary" onClick={()=>setConfirm(false)}>Manter vínculo</button>
            <button disabled={busy} className="gg-pupil-secondary" onClick={disconnect}>Confirmar revogação</button>
          </div>
        </div>:<button className="gg-pupil-secondary" disabled={busy} onClick={()=>setConfirm(true)}><FiShield/> Revogar acesso do personal</button>}
      </div>
    </>}
  </section>;
}
