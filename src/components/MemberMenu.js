import GoogleAccess from '../components/GoogleAccess';
import React,{useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {FiUsers,FiMenu,FiSettings,FiClock,FiUser,FiX,FiTarget,FiChevronRight} from 'react-icons/fi';
import {AudioShelf} from './Sound';

export default function MemberMenu(){
 const ref=useRef(null);
 const [tips,setTips]=useState(()=>localStorage.getItem('gg:tips')!=='off');
 return <>
 <button type="button" data-cue="open" aria-label="Abrir menu" className="member-trigger" onClick={()=>ref.current.showModal()}><FiMenu/></button>
 {createPortal(<dialog className="member-menu" ref={ref} aria-label="Menu pessoal" onClick={e=>{if(e.target===ref.current)ref.current.close();}}>
 <div><header>Minha conta<button data-cue="back" aria-label="Fechar menu" onClick={()=>ref.current.close()}><FiX/></button></header>
 {[[FiUser,'Perfil e evolução','/perfil'],[FiUsers,'Meu personal','/meu-personal'],[FiClock,'Histórico','/historico'],[FiTarget,'Minhas metas','/minhas-metas'],[FiSettings,'Configurações','/configuracoes']].map(([Icon,name,to])=><Link key={to} to={to} onClick={()=>ref.current.close()}><Icon/>{name}<FiChevronRight/></Link>)}

    <GoogleAccess link/>
 <h3>Sons do app</h3><AudioShelf/>
 <label className="tip-switch"><input type="checkbox" checked={tips} onChange={()=>{localStorage.setItem('gg:tips',tips?'off':'on');setTips(!tips);window.dispatchEvent(new Event('gg-tips'));}}/> Dicas espontâneas do Mamaco</label>
 </div></dialog>,document.body)}
 </>;
}
