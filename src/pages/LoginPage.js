import GoogleAccess from '../components/GoogleAccess';
import React, { useEffect, useState } from 'react';
import {useTranslation} from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { pupilAccess, loginUser, warmUpApi } from '../services/apiService';
import AuthShell from './AuthShell';
import {useApiReady} from '../hooks/useApiReady';
import ApiWakeNotice from '../components/ApiWakeNotice';

export default function LoginPage() {
  useEffect(() => { warmUpApi(); }, []);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [trainer,setTrainer]=useState('');
  const [own,setOwn]=useState('');
  const [codigoMfa, setCodigoMfa] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const {t}=useTranslation();
  const connection=useApiReady();

  const handleSubmit = async event => {
    event.preventDefault();
    if (isLoading||!connection.ready) return;
    setError('');
    setIsLoading(true);
    try {
      const handle=username.trim().toLowerCase();
      let credential=password;
      if(trainer){
        await pupilAccess({op:'claim',username:handle,code:password.trim(),password:own,consent:true});
        credential=own;
        setTrainer('');setOwn('');setPassword('');
      }else if(/^GG-[A-Za-z0-9_-]{24}$/.test(password.trim())){
        const result=await pupilAccess({op:'check',username:handle,code:password.trim()});
        setTrainer(result.trainer);
        return;
      }
      const login = await loginUser({ username: username.trim(), password:credential, codigoMfa: mfaRequired ? codigoMfa : null });
      if (login.data.role === 'PERSONAL') {
        navigate('/painel-personal', {replace:true});
      } else if (login.data.role === 'SUPER_ADMIN') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      const status = err.response?.status;
      if(trainer&&status===400)setError('Escolha uma senha diferente, com 10 a 72 bytes.');
      else if(status===401&&password.trim().startsWith('GG-')){setTrainer('');setError('Login ou senha temporária inválidos. Peça uma nova senha ao personal se tiver expirado.');}
      else if (status === 428) {
        setMfaRequired(true);
        setCodigoMfa('');
        setError('');
      } else if (status === 429) setError('Muitas tentativas. Aguarde alguns minutos.');
      else if (status === 401) setError(mfaRequired ? 'Código de segurança ou credenciais inválidos.' : 'Usuário ou senha inválidos.');
      else setError('Não foi possível acessar o servidor. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  if(trainer)return <AuthShell type="login" title="PRIMEIRO ACESSO" subtitle={'Sua conta está vinculada a @'+trainer+'.'}>
    <form className="gg-auth-form" onSubmit={handleSubmit}>
      <label className="gg-auth-field"><span>Crie sua senha pessoal</span>
        <input type="password" autoComplete="new-password" minLength={10} maxLength={72} value={own} onChange={e=>setOwn(e.target.value)} required disabled={isLoading} placeholder="Pelo menos 10 caracteres"/>
      </label>
      <label style={{lineHeight:1.5,color:'#daeee2'}}><input type="checkbox" required disabled={isLoading}/> Autorizo @{trainer} a ver meus treinos, alimentação, água, metas e fotos que eu enviar. Posso encerrar o vínculo em Meu personal.</label>
      {error&&<p role="alert" className="gg-auth-error">{error}</p>}
      <button className="gg-auth-submit" disabled={isLoading||own===password} type="submit">{isLoading?'ATIVANDO…':'ATIVAR E ENTRAR'}</button>
      <button className="pc-cancel" type="button" disabled={isLoading} onClick={()=>{setTrainer('');setOwn('');setPassword('');setError('');}}>Voltar ao login</button>
    </form>
  </AuthShell>;
  return <AuthShell type="login" title={mfaRequired ? 'VALIDE SEU ACESSO.' : t('auth.loginTitle')}
    subtitle={mfaRequired ? 'Seus seis dígitos garantem que só você entre.' : t('auth.loginSubtitle')}
    footer={<> <Link to="/signup">{t("auth.newUser")}</Link> · <Link to="/login-personal">{t("auth.professional")}</Link></>}>

    <form className="gg-auth-form" onSubmit={handleSubmit} aria-busy={isLoading}>
      <label className="gg-auth-field"><span>{t('auth.username')}</span>
        <input name="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={username} onChange={e => { setUsername(e.target.value); setMfaRequired(false); }}
          autoComplete="username" placeholder="Seu nome de usuário" required maxLength={40} disabled={isLoading} />
      </label>
      <label className="gg-auth-field"><span>{t('auth.password')}</span>
        <div className="gg-auth-input-wrap">
          <input name="password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
            autoComplete="current-password" placeholder="Sua senha" required disabled={isLoading}/>
          <button className="gg-auth-show-password" type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword} disabled={isLoading} onClick={() => setShowPassword(x => !x)}>
            {showPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      </label>
      {mfaRequired && <label className="gg-auth-field"><span>Código de segurança</span>
        <input value={codigoMfa} onChange={e => setCodigoMfa(e.target.value.replace(/\D/g, '').slice(0,6))}
          inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" placeholder="000000" required
          maxLength={6} disabled={isLoading} />
      </label>}
      <ApiWakeNotice connection={connection}/>
      {error && <p className="gg-auth-error" role="alert">{error}</p>}
      <button className="gg-auth-submit" type="submit" disabled={isLoading||!connection.ready}>
        <span>{isLoading ? 'VERIFICANDO...' : mfaRequired ? 'VALIDAR CÓDIGO' : t('auth.login')}</span>
        <span aria-hidden="true">→</span>
      </button>
    </form>
    {!mfaRequired&&<GoogleAccess/>}

    <p className="mm-reset">Usava a versão antiga? <Link to="/signup">Crie uma nova conta</Link>.</p>
  </AuthShell>;
}
