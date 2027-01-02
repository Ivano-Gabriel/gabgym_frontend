import {professionalLanding,managementPath} from '../services/businessRoute';
import GoogleAccess from '../components/GoogleAccess';
import React,{useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {registerProfessional,loginUser,warmUpApi,logoutUser} from '../services/apiService';
import {FiArrowUpRight} from 'react-icons/fi';
import './ProfessionalAuth.css';
import {useApiReady} from '../hooks/useApiReady';
import ApiWakeNotice from '../components/ApiWakeNotice';

/** A mesma autenticação JWT do GabGym, mas com conta e experiência PERSONAL. */
export default function ProfessionalAuthPage({mode='login'}) {
  const signup=mode==='signup';
  const [username,setUsername]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const navigate=useNavigate();
  const connection=useApiReady();
  useEffect(()=>{warmUpApi();},[]);

  const submit=async e=>{
    e.preventDefault();
    if(loading||!connection.ready)return;
    setLoading(true);setError('');
    try {
      if(signup){
        await registerProfessional({username:username.trim(),password});
        navigate('/login-personal',{replace:true});
      } else {
        const response=await loginUser({username:username.trim(),password,codigoMfa:null});
        if(response.data.role!=='PERSONAL'){
          await logoutUser();
          setError('Esta conta pertence à área de aluno ou administrativa. Use o acesso correspondente.');
          return;
        }
        const next=professionalLanding(response.data.role);
        if(next===managementPath)window.location.replace(next);
        else navigate(next,{replace:true});
      }
    }catch(err){
      if(err.response?.status===404)setError('O acesso profissional ainda não está disponível neste servidor.');
      else if(err.response?.status===409)setError('Este nome de usuário já está em uso.');
      else if(err.response?.status===400)setError('Usuário de 3–40 caracteres e senha de 10–72 caracteres.');
      else if(err.response?.status===401)setError('Usuário ou senha inválidos.');
      else if(err.response?.status===429)setError('Muitas tentativas. Aguarde e tente novamente.');
      else setError('Não foi possível conectar ao servidor. Confira sua internet.');
    }finally{setLoading(false);}
  };
  return <div className="pa-login"><section>
    <header><Link to="/"><img src="/volt.svg" alt=""/>GABGYM <i>PERSONAL</i></Link><Link to={signup?'/signup':'/login'}>Sou aluno <FiArrowUpRight/></Link></header>
    <div className="pa-photo" style={{backgroundImage:'linear-gradient(0deg,#090e15 0%,transparent 80%),linear-gradient(90deg,#090e15 0%,transparent 80%),url(/coach/6.webp)'}}>
      <small>ÁREA PROFISSIONAL</small>
      <h1>{signup?'Crie sua conta':'Sua turma'}<b>.</b></h1>
      <p>{signup?'Organize seus alunos em um só lugar.':'Acompanhe os treinos e as dúvidas dos seus alunos.'}</p>
    </div>
    <form className="pa-form" onSubmit={submit} aria-busy={loading}>
      <label className="pa-field"><span>Usuário do personal</span>
        <input value={username} name="username" autoCapitalize="none" spellCheck={false} autoCorrect="off" onChange={e=>setUsername(e.target.value)}
          pattern="[A-Za-z0-9_.\-]{3,40}" maxLength={40} autoComplete="username"
          placeholder="Seu usuário profissional" required disabled={loading}/>
      </label>
      <label className="pa-field"><span>Senha</span>
        <div className="pa-input-wrap">
          <input value={password} name="password" onChange={e=>setPassword(e.target.value)}
            type={showPassword?'text':'password'} minLength={signup?10:undefined}
            maxLength={72} autoComplete={signup?'new-password':'current-password'}
            required placeholder={signup?'Pelo menos 10 caracteres':'Sua senha'} disabled={loading}/>
          <button type="button" className="pa-show-password"
            aria-label={showPassword?'Ocultar senha':'Mostrar senha'} aria-pressed={showPassword}
            disabled={loading} onClick={()=>setShowPassword(x=>!x)}>
            {showPassword?'Ocultar':'Mostrar'}
          </button>
        </div>
      </label>
      <ApiWakeNotice connection={connection}/>
      {error&&<p role="alert" className="pa-error">{error}</p>}
      <button type="submit" className="pa-submit" disabled={loading||!connection.ready}>
        <span>{loading?'VALIDANDO…':signup?'CRIAR CONTA PROFISSIONAL':'ENTRAR COMO PERSONAL'}</span>
        <span aria-hidden="true">→</span>
      </button>
      {signup&&<p style={{fontSize:12,lineHeight:1.6,color:'#c8c8c8'}}>
        Cadastro autodeclarado, sem verificação de credenciais.
      </p>}
    </form>
    <GoogleAccess role="PERSONAL"/>

    <footer>{signup?'Já tem acesso?':'Primeiro acesso?'} <Link to={signup?'/login-personal':'/cadastro-personal'}>{signup?'Entrar':'Criar conta profissional'}</Link></footer>
  </section></div>;
}
