import React from 'react';
import {Link} from 'react-router-dom';
import {FiActivity,FiCoffee,FiDroplet,FiMoon} from 'react-icons/fi';
import {dayKey} from '../utils/nutrition';
import {duration,sleepLog} from '../utils/sleep';

export function DayGoal({user,logs}){
 const movements=logs.filter(x=>['exercise','cardio'].includes(x.type));
 const kcal=movements.reduce((sum,x)=>sum+Math.max(0,Number(x.calories)||0),0);
 const goal=Number(localStorage.getItem('gabgym:burn-goal:'+user.id));
 const pct=goal>0?Math.floor(kcal*100/goal):movements.length?100:0;
 return <div className="day-goal"><div>{goal>0?Math.round(kcal)+' de '+goal+' kcal em movimento':'Primeira atividade do dia'} <b>{pct}%</b></div><div className="pulse-track"><i style={{width:Math.min(100,pct)+'%'}}/></div></div>;
}
export function RestLink({id}){
 const log=sleepLog(id),n=log.entries[dayKey()]?.minutes;
 return <Link className="rest-link" to="/sono"><FiMoon/> Sono <b>{n?duration(n)+' · '+Math.floor(100*n/(log.goal*60))+'%':'Registrar noite'} →</b></Link>;
}
export function RecordIcon({item}){
 const Icon=item.type==='water'?FiDroplet:item.type==='food'?FiCoffee:FiActivity;
 const time=new Date(item.timestamp);
 return <i className={'record-icon '+item.type}><Icon/>{Number.isFinite(time.getTime())&&<time>{time.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</time>}</i>;
}
