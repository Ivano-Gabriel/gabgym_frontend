import React,{useState} from 'react';
import {Link} from 'react-router-dom';

const key='gabgym:business:local-profile:v1';
function read(){
  try{
    const value=JSON.parse(localStorage.getItem(key));
    if(typeof value?.name==='string'&&typeof value?.city==='string')return value;
  }catch{}
  return {name:'',city:''};
}

export default function BusinessPage(){
  const [gym,setGym]=useState(read);
  const [message,setMessage]=useState('');
  function change(event){
    setMessage('');
    setGym({...gym,[event.target.name]:event.target.value});
  }
  function save(event){
    event.preventDefault();
    if(!gym.name.trim()||!gym.city.trim())return setMessage('Preencha o nome e a cidade.');
    try{
      localStorage.setItem(key,JSON.stringify(gym));
      setMessage('Perfil salvo neste navegador.');
    }catch{setMessage('Não consegui salvar. Confira o armazenamento do navegador.');}
  }
  function clear(){
    try{
      localStorage.removeItem(key);
      setGym({name:'',city:''});setMessage('Rascunho removido.');
    }catch{setMessage('Não consegui remover o rascunho.');}
  }
  return <main className="gg-business">
    <Link to="/">← Início</Link>
    <p>GABGYM BUSINESS · PRÉVIA</p>
    <h1>Perfil da academia</h1>
    <p>Rascunho local visível a quem usar este navegador. Use apenas informações públicas. Vínculos com professores e alunos ainda não estão disponíveis.</p>
    <form onSubmit={save}>
      <label>Nome da academia<input name="name" required maxLength={70} value={gym.name} onChange={change}/></label>
      <label>Cidade<input name="city" required maxLength={60} value={gym.city} onChange={change}/></label>
      <button className="gg-skip" type="submit">Salvar neste navegador</button>
      <button type="button" onClick={clear}>Apagar rascunho</button>
    </form>
    <p role="status">{message}</p>
  </main>;
}
