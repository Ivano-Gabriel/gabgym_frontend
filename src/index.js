import {enableFeedback} from './components/Sound';
import {restoreSession,logoutUser} from './services/apiService';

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
  if(/^\/(academia|business)\/?$/i.test(window.location.pathname)){
    const {default:Business}=await import("./business/Business");
    document.title="GabGym Business · Academia";
    root.render(<Business/>);
    return;
  }
  try{
    await restoreSession();
    start();
  }catch{
    root.render(<main className="gg-experience-wait">
      <p>Não conseguimos abrir sua conta.</p>
      <button onClick={()=>window.location.reload()}>Tentar novamente</button>
      <button onClick={async()=>{try{await logoutUser();}finally{window.location.replace('/login');}}}>Voltar ao login</button>
    </main>);
  }
}
boot();
