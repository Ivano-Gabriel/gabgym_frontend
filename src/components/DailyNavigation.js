import {FiMoon} from 'react-icons/fi';
import React,{useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {NavLink,Link,useLocation} from 'react-router-dom';
import {FiHelpCircle,FiEdit3,FiHome,FiActivity,FiCoffee,FiUser,FiShield,FiX,FiTarget,
  FiHeart,FiBarChart2,FiChevronRight,FiBookOpen,FiUsers,FiSettings} from 'react-icons/fi';
import {isSuperAdmin} from '../utils/auth';
import {useExperience} from '../context/ExperienceContext';
import {experienceNavigation} from '../utils/experienceNavigation';
import './DailyNavigation.css';

const icons={sleep:FiMoon,
 help:FiHelpCircle,measure:FiEdit3,today:FiHome,food:FiCoffee,workout:FiActivity,weight:FiBarChart2,
 coach:FiUsers,profile:FiUser,cardio:FiHeart,goals:FiTarget,
 library:FiBookOpen,history:FiBarChart2,records:FiActivity,experience:FiSettings
};

export default function DailyNavigation() {
  const {t}=useTranslation();
  const admin=isSuperAdmin();
  const {settings}=useExperience();
  const [open,setOpen]=useState(false);
  const closeRef=useRef(null);
  const triggerRef=useRef(null);
  const dragStart=useRef(null);
  const {pathname}=useLocation();
  useEffect(()=>{setOpen(false);},[pathname]);
  useEffect(()=>{
    if(!open)return undefined;
    const onKey=event=>{
      if(event.key==='Escape')setOpen(false);
      if(event.key==='Tab'){
        const focusable=Array.from(document.querySelectorAll('.gg-hub-sheet a, .gg-hub-sheet button'));
        if(!focusable.length)return;
        const first=focusable[0],last=focusable[focusable.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    };
    document.addEventListener('keydown',onKey);
    const trigger=triggerRef.current;
    closeRef.current?.focus();
    return()=>{document.removeEventListener('keydown',onKey);trigger?.focus();};
  },[open]);
  const model=experienceNavigation(settings);
  const primary=admin?[
    {key:'today',label:'Hoje',to:'/'},{key:'food',label:'Comer',to:'/alimentacao'},
    {key:'workout',label:'Treino',to:'/treino'},{key:'profile',label:'Admin',to:'/admin'}
  ]:model.primary;
  const menu=admin?model.menu:[
    ...(settings.weight?[{key:'measure',title:t('profilePage.editMeasures'),summary:t('profilePage.editDetail'),to:'/profile-form'}]:[]),
    ...model.menu.filter(x=>['coach','records','library'].includes(x.key)&&!primary.some(item=>item.to===x.to)),
    ...(settings.mode==='normal'?[{key:'goals',to:'/minhas-metas'},{key:'records',to:'/registros'}]:[]),
    ...(settings.mode==='simple'?[{key:'records',to:'/registros'}]:[]),
    {key:'help',to:'/me-ajude',summary:t('nav.helpDetail',{defaultValue:'GabGym'})}
  ];
  return <>
    <nav className="gg-daily-navigation" style={{gridTemplateColumns:'repeat('+(primary.length+1)+',minmax(0,1fr))'}} aria-label={t('nav.main')}>
      {primary.slice(0,Math.ceil(primary.length/2)).map(({key,label,to})=>{
        const Icon=admin&&key==='profile'?FiShield:(icons[key]||FiHome);
        return <NavLink key={key} to={to} end={to==='/'} className={({isActive})=>'gg-daily-navitem'+(isActive?' active':'')}>
          <Icon aria-hidden="true"/><span>{t('nav.'+(admin&&key==='profile'?'admin':key),{defaultValue:label})}</span>
        </NavLink>;
      })}
      <button data-cue={open?'back':'hub'} ref={triggerRef} type="button" className={'gg-hub-trigger'+(open?' active':'')}
        aria-label={open?t('nav.collapseHub'):t('nav.openHub')} aria-expanded={open} aria-controls="gg-hub-sheet"
        onClick={()=>setOpen(value=>!value)}>
        <span className="gg-hub-glyph" aria-hidden="true"><img src="/volt.svg" alt=""/></span><span>{t('nav.hub')}</span>
      </button>
      {primary.slice(Math.ceil(primary.length/2)).map(({key,label,to})=>{
        const Icon=admin&&key==='profile'?FiShield:(icons[key]||FiUser);
        return <NavLink key={key} to={to} className={({isActive})=>'gg-daily-navitem'+(isActive?' active':'')}>
          <Icon aria-hidden="true"/><span>{t('nav.'+(admin&&key==='profile'?'admin':key),{defaultValue:label})}</span>
        </NavLink>;
      })}
    </nav>
    <button type="button" tabIndex={open?0:-1} aria-hidden={!open}
      className={'gg-hub-overlay'+(open?' is-visible':'')} aria-label={t('nav.closePanel')} onClick={()=>setOpen(false)}/>
    <section className={'gg-hub-sheet'+(open?' is-visible':'')} id="gg-hub-sheet" role="dialog"
      aria-modal={open?'true':undefined} aria-hidden={!open} aria-label={t('nav.hubDialog')}>
      <div className="gg-hub-handle" aria-hidden="true"
        onTouchStart={e=>{dragStart.current=e.touches[0]?.clientY??null;}}
        onTouchEnd={e=>{const y=e.changedTouches[0]?.clientY;
          if(dragStart.current!==null&&y!=null&&y-dragStart.current>65)setOpen(false);
          dragStart.current=null;}}/>
      <div className="gg-hub-sheet-head">
        <div><h2>{t('nav.hubTitle')}<span>.</span></h2></div>
        <button ref={closeRef} tabIndex={open?0:-1} type="button" aria-label={t('nav.closeHub')}
          onClick={()=>setOpen(false)}><FiX/></button>
      </div>
      <div className="gg-hub-links">
        {menu.map(({key,to,summary,title},index)=>{
          const Icon=icons[key]||FiTarget;
          return <Link key={key} to={to} tabIndex={open?0:-1}
            onClick={()=>setOpen(false)} style={{'--gg-card-index':index}}
            className="gg-hub-link">
            <Icon aria-hidden="true"/>
            <span><strong>{t('nav.'+key,{defaultValue:title})}</strong><small>{t('nav.summary_'+key,{defaultValue:summary})}</small></span>
            <FiChevronRight aria-hidden="true"/>
          </Link>;
        })}
      </div>

    </section>
  </>;
}
