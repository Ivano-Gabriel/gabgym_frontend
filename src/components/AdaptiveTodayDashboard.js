import {DayGoal,RestLink} from './DayExtras';
import {playCue} from '../components/Sound';
import {DayPulse} from '../components/Pulse';
import Mamaco from './Mamaco';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Link} from 'react-router-dom';
import {FiActivity,FiArrowRight,FiCoffee,FiDroplet,FiRefreshCw,
  FiTarget,FiUsers} from 'react-icons/fi';
import {getCurrentUser,getDiaryLogs,addDiaryLog} from '../services/apiService';
import {dayKey,summarizeDay} from '../utils/nutrition';
import {makeWaterEntry} from '../utils/todayActions';
import {useExperience} from '../context/ExperienceContext';
import TodayDashboard from '../pages/TodayDashboard';
import './AdaptiveTodayDashboard.css';

const routes=[
  {key:'food',label:'REGISTRAR REFEIÇÃO',hint:'Alimentação e calorias',to:'/alimentacao',Icon:FiCoffee},
  {key:'workout',label:'INICIAR UM TREINO',hint:'Mapa muscular, séries e cargas',to:'/treino',Icon:FiActivity},
  {key:'weight',label:'ATUALIZAR PESO',hint:'Medidas e metas',to:'/profile-form',Icon:FiTarget},
  {key:'coach',label:'MEU PERSONAL',hint:'Acompanhamento e mensagens',to:'/meu-personal',Icon:FiUsers}
];

function SimpleToday({settings}){
  const {t,i18n}=useTranslation();
  const {accountId}=useExperience();
  const locale=({pt:'pt-BR',en:'en-US',es:'es-ES',fr:'fr-FR'})[(i18n.language||'pt').slice(0,2)]||'pt-BR';
  const [person,setPerson]=useState(null);
  const [logs,setLogs]=useState([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [revision,setRevision]=useState(0);
  const lock=useRef(false);
  useEffect(()=>{
    let alive=true;
    setLoading(true);setError('');
    (async()=>{
      try{
        const profile=(await getCurrentUser()).data;
        if(!profile?.id)throw new Error('Conta indisponível');
        const day=await getDiaryLogs(profile.id,dayKey());
        if(!alive)return;
        setPerson(profile);
        setLogs(Array.isArray(day.data)?day.data:[]);
      }catch{if(alive)setError('today.dayError');}
      finally{if(alive)setLoading(false);}
    })();
    return()=>{alive=false;};
  },[revision,accountId]);
  const totals=useMemo(()=>summarizeDay(logs),[logs]);
  const water=async()=>{
    if(!person?.id||lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{
      const entry=makeWaterEntry(person.id,250);
      await addDiaryLog(entry);
      try{
        const response=await getDiaryLogs(person.id,dayKey());
        setLogs(old=>Array.isArray(response.data)?response.data:[...old,entry]);
      }catch{setLogs(old=>[...old,entry]);}
      window.dispatchEvent(new CustomEvent('gg-cheer',{detail:'Mais 250 ml no diário. Valeu por registrar!'}));
      setMessage(t('simple.waterSaved'));
    }catch{playCue('alert');setMessage(t('today.waterError'));}
    finally{lock.current=false;setBusy(false);}
  };
  const enabled=routes.filter(r=>settings[r.key]).sort((a,b)=>Number(b.key==='workout')-Number(a.key==='workout'));
  return <main className="gg-simple-day">
    <div className="gg-simple-day-wrap">
      {!loading&&!error&&person&&locale==='pt-BR'&&<DayPulse user={person} logs={logs} settings={settings}/>}
      <header className="gg-simple-day-hero">
        <span>GABGYM / {t('simple.kicker')}</span>
        <h1>{t('simple.title')}<br/><em>{t('simple.accent')}</em></h1>
        <p>{typeof person?.name==='string'&&/[A-Za-zÀ-ÿ]/.test(person.name)&&!person.name.includes('@')&&person.name.split(' ')[0]+' · '}{t('simple.description')}</p>
        {settings.workout&&person&&<DayGoal user={person} logs={logs}/>}
        <Link to="/configuracoes">{t('simple.personalize')} <FiArrowRight aria-hidden="true"/></Link>
      </header>
      {loading&&<p role="status" className="gg-simple-day-notice">{t('simple.loading')}</p>}
      {error&&<div role="alert" className="gg-simple-day-notice">{t(error)}
        <button type="button" onClick={()=>setRevision(x=>x+1)}><FiRefreshCw/> {t('simple.retry')}</button>
      </div>}
      {!loading&&!error&&<>
        {locale==='pt-BR'&&<Mamaco settings={settings} logs={logs} totals={totals}/>}
        <section className="gg-simple-day-actions" aria-label="O que fazer agora">
          <span>{t('simple.actions')}</span>
          {enabled.map(({key,to,label,hint})=><Link key={key} to={to}>
            <img alt="" src={{food:"/food.webp",workout:"/goals.webp",weight:"/gym.webp",coach:"/barra.webp"}[key]}/>
            <span><strong>{t('simple.'+({food:'registerFood',workout:'startWorkout',weight:'updateWeight',coach:'coach'}[key]),{defaultValue:label})}</strong><small>{t('experience.'+key+'Detail',{defaultValue:hint})}</small></span><FiArrowRight aria-hidden="true"/>
          </Link>)}
        </section>
        {settings.food&&<section className="gg-simple-day-progress" aria-label="Meu resumo de alimentação">
          <div><span>{t('simple.foodToday')}</span><strong>{Number(totals.calories||0).toLocaleString(locale)} kcal</strong></div>
          <div><span>{t('simple.waterToday')}</span><strong>{Number(totals.water||0).toLocaleString(locale)} ml</strong></div>
          <button type="button" disabled={busy} data-cue="water" onClick={water}><FiDroplet aria-hidden="true"/> {busy?t('simple.registering'):t('simple.addWater')}</button>
        </section>}
        {person&&<RestLink id={person.id}/>}
        {message&&<p className="gg-simple-day-notice" role="status">{message}</p>}

      </>}
    </div>
  </main>;
}

export default function AdaptiveTodayDashboard(){
  const {t}=useTranslation();
  const {settings,ready}=useExperience();
  if(!ready)return <div className="gg-simple-day gg-simple-day-loading" role="status" >{t('experience.loading')}</div>;
  if(settings.mode==='simple')return <SimpleToday settings={settings}/>;
  return <div className={'gg-adaptive-home gg-adaptive-home--'+settings.mode+
    (!settings.food?' gg-adaptive-hide-food':'')+
    (!settings.workout?' gg-adaptive-hide-workout':'')+
    (!settings.weight?' gg-adaptive-hide-weight':'')}>
    <TodayDashboard settings={settings}/>
  </div>;
}
