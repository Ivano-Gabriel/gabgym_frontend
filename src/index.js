import {businessRoute,professionalLanding} from './services/businessRoute';
import {enableFeedback} from './components/Sound';
import {GoogleSetup} from './components/GoogleAccess';
import {restoreSession,logoutUser,finishGoogle} from './services/apiService';

import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import './i18n.js';
import './styles/mamaco.css';
import './styles/volt.css';
import './styles/finish.css';
import './styles/pulse.css';
import './styles/recovery.css';


const root = ReactDOM.createRoot(document.getElementById('root'));
const start=()=>root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

enableFeedback();
reportWebVitals();
async function boot(){
  const business=businessRoute(window.location.pathname,window.location.search);
  const callback=window.location.pathname==='/auth/google';
  try{
    const query=new URLSearchParams(window.location.search);
    if(callback)window.history.replaceState(null,'','/login');
    const result=business==='demo'?null:callback?await finishGoogle(query.has('error')?null:query.get('code')):await restoreSession();
    if(result?.setup)return root.render(<GoogleSetup {...result}/>);
    if(callback)return window.location.replace(professionalLanding(result.role));
    if(business){
      if(business==='live'&&result?.role!=='PERSONAL'){
        if(!result)sessionStorage.setItem('gg:open-business',String(Date.now()));
        return window.location.replace(result?'/':'/login-personal');
      }
      const {default:Business}=await import('./business/Business');
      document.title='GabGym Business · Academia';
      root.render(<Business live={business==='live'}/>);
      return;
    }
    start();
  }catch{
    root.render(<main className="gg-experience-wait">
      <p>Não conseguimos abrir sua conta. Se cancelou o acesso pelo Google, tente entrar novamente.</p>
      <button onClick={()=>window.location.reload()}>Tentar novamente</button>
      <button onClick={async()=>{try{await logoutUser();}finally{window.location.replace('/login');}}}>Voltar ao login</button>
    </main>);
  }
}
boot();
