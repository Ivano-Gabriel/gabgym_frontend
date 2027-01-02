import {professionalLanding} from '../services/businessRoute';
import React,{useEffect,useState} from 'react';
import {FcGoogle} from 'react-icons/fc';
import {googleStatus,startGoogle,createGoogleProfile,logoutUser} from '../services/apiService';
import './GoogleAccess.css';

export default function GoogleAccess({role='ALUNO',link=false}){
  const [status,set]=useState(null);
  const [busy,wait]=useState(false);
  const [error,warn]=useState('');
  useEffect(()=>{
    let active=true;
    googleStatus?.(link).then(result=>{if(active)set(result);}).catch(()=>{});
    return ()=>{active=false;};
  },[link]);
  if(!status)return null;
  if(status==='linked')return <div className="gg-google"><span><FcGoogle/> Google vinculado</span></div>;
  async function begin(){
    wait(true);
    warn('');
    try{await startGoogle(role,link);}
    catch{wait(false);warn('Google indisponível agora. Tente novamente mais tarde.');}
  }
  return <div className="gg-google">
    <button type="button" onClick={begin} disabled={busy}><FcGoogle/>
      {busy?'Abrindo Google…':link?'Vincular Google':'Continuar com Google'}
    </button>
    {!link&&<small>Já usa senha? Entre com ela primeiro e vincule o Google em {role==='ALUNO'?'Minha conta':'Meu perfil'} para manter seu histórico.</small>}
    {error&&<small role="alert">{error}</small>}
  </div>;
}

export function GoogleSetup({role,setup}){
  const [kind,choose]=useState(role);
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  async function save(e){
    e.preventDefault();
    const handle=e.target.elements.handle.value.trim().toLowerCase();
    if(!/^[a-z0-9_.-]{3,40}$/.test(handle))return warn('Use de 3 a 40 letras sem acento, números, pontos, traços ou sublinhados.');
    wait(true);
    try{
      const actual=await createGoogleProfile(handle,kind,setup);
      window.location.replace(professionalLanding(actual));
    }catch(err){
      wait(false);
      warn(err.response?.status===409?'Esse usuário já existe. Escolha outro.':'Não foi possível salvar. Tente novamente.');
    }
  }
  return <main className="gg-google-setup">
    <form onSubmit={save}>
      <img width="48" src="/volt.svg" alt="GabGym"/>
      <h1>Crie seu perfil</h1>
      <label>Tipo de conta<select value={kind} onChange={e=>choose(e.target.value)}>
        <option value="ALUNO">Aluno</option><option value="PERSONAL">Personal</option>
      </select></label>
      <label>Nome de usuário<input autoComplete="username" name="handle" required minLength={3} maxLength={40} placeholder="Seu nome no GabGym"/></label>
      {error&&<p role="alert">{error}</p>}
      <button disabled={busy}>Criar perfil de {kind==='PERSONAL'?'personal':'aluno'}</button>
      <button type="button" disabled={busy} onClick={async()=>{sessionStorage.removeItem('gg:open-business');try{await logoutUser();}finally{window.location.replace(kind==='PERSONAL'?'/login-personal':'/login');}}}>Cancelar e voltar ao login</button>
    </form>
  </main>;
}
