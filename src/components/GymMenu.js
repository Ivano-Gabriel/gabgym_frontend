import React from 'react';
import {FiArrowLeft,FiChevronRight,FiCheckCircle,FiList,FiPlay,FiBookOpen} from 'react-icons/fi';

const paths={
 guide:['Treino guiado','Escolha o equipamento e siga 3 movimentos',FiPlay],
 plans:['Minhas fichas','Montar treino, anotar séries e cargas',FiList],
 log:['Já treinei','Registrar uma sessão concluída',FiCheckCircle],
 explore:['Exercícios e vídeos','Buscar por músculo ou movimento',FiBookOpen]
};
export default function GymMenu({panel,select,simple}){
 const menu=panel==='gym',root=menu||panel==='home';
 return <div className="gym-flow">
 <button type="button" data-cue="back" className="gym-return" onClick={()=>select(root?'':'gym')}><FiArrowLeft/>{root?'Atividades':'Musculação'}</button>
 <h1>{menu?'Musculação':panel==='home'?'Treino em casa':paths[panel][0]}</h1>
 {menu&&<div className="gym-options">
 {Object.entries(paths).sort(([a],[b])=>['guide','explore','plans','log'].indexOf(a)-['guide','explore','plans','log'].indexOf(b)).map(([id,[title,caption,Icon]])=>simple&&id==='plans'?null:
 <button type="button" key={id} data-cue="open" className={'gym-choice gym-'+id} onClick={()=>select(id)}>
 {(id==='guide'||id==='explore')&&<img alt="" src={id==='guide'?'/barra.webp':'/atlas.webp'}/>}
 <i><Icon/></i><span>{title}<small>{caption}</small></span><FiChevronRight/>
 </button>)}
 </div>}
 </div>;
}
