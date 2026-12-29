import React from 'react';
import {FiArrowLeft,FiChevronRight,FiCheckCircle,FiHome,FiPlay,FiBookOpen} from 'react-icons/fi';

const paths={
 guide:['Treino guiado','Escolha o equipamento e siga a sessão',FiPlay,'bar'],
 explore:['Exercícios e vídeos','Toque no músculo e veja a execução',FiBookOpen,'rack'],
 home:['Treino em casa','Três blocos sem aparelhos',FiHome,'bell'],
 log:['Já treinei','Duração, esforço e cargas',FiCheckCircle,'rest']
};
export default function GymMenu({panel,select,previous}){
 const menu=panel==='gym';
 return <div className="gym-flow">
 <button type="button" data-cue="back" className="gym-return" onClick={()=>select(previous)}><FiArrowLeft/>{previous?'Musculação':'Atividades'}</button>
 <h1>{menu?'Musculação':paths[panel][0]}</h1>
 {menu&&<div className="gym-options lab-menu">
 {Object.entries(paths).map(([id,[title,caption,Icon,pic]])=>
 <button type="button" key={id} data-cue="open" className={'gym-choice gym-'+id} onClick={()=>select(id)}>
 <img alt="" src={'/training/'+pic+'.webp'}/>
 <i><Icon/></i><span>{title}<small>{caption}</small></span><FiChevronRight/>
 </button>)}
 </div>}
 </div>;
}
