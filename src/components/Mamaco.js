import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {FiArrowUp,FiX} from 'react-icons/fi';
import Sound from './Sound';

export default function Mamaco({settings={},logs=[],totals={},goal,entry=false}){
  const dialog=useRef(null);
  const [turn,setTurn]=useState(null);
  const [draft,setDraft]=useState('');
  useEffect(()=>{
    const viewport=window.visualViewport;
    if(!viewport)return;
    const resize=()=>{
      const box=dialog.current;
      box.style.maxHeight=viewport.height+'px';
      box.style.bottom=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px';
      box.classList.toggle('compact',viewport.height<555);
      if(box.open&&box.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')box.scrollTop=box.scrollHeight;
    };
    resize();
    viewport.addEventListener('resize',resize);
    viewport.addEventListener('scroll',resize);
    return ()=>{viewport.removeEventListener('resize',resize);viewport.removeEventListener('scroll',resize);};
  },[]);
  const last=logs.filter(x=>['exercise','cardio'].includes(x.type)).pop();
  const topics=entry?[
    ['Simples',/simp|basico|inicio/,'Toque em Simples pra ir direto ao dia. Dá pra registrar água, montar o prato e começar um treino.'],
    ['Avançado',/avan|complet|detal/,'Use o Avançado pra ver cargas, fichas e evolução. Você pode trocar depois.'],
    ['Personalizar',/person|perg|teste/,'Em Personalizar passo a passo você escolhe seu foco e o que aparece na tela. Pode pular as medidas.']
  ]:[
    settings.workout&&['Treino',/trein|exerc|muscul|carga|serie|academia/,last?'Último registro de hoje — '+last.name+'. Quer ver os exercícios?':'Ainda sem treino registrado hoje. Escolhe um músculo no mapa pra ver os exercícios.','/treino','Abrir treinos'],
    settings.food&&['Água',/agua|hidr|bebi/,Number(totals.water||0)+' ml de água registrados hoje.','/alimentacao','Abrir alimentação'],
    settings.food&&['Comida',/prato|comi|calor|kcal|refei|aliment|dieta/,(totals.calories||0)+' kcal registradas hoje.'+(goal?' Referência do painel de '+goal+' kcal.':'')+' Dá pra montar o prato por porções.','/alimentacao','Montar prato'],
    settings.weight&&['Evolução',/peso|evol|medida/,'Veja suas medidas no perfil e acompanhe as mudanças.','/perfil','Ver perfil'],
    settings.coach&&['Personal',/personal|prof|coach/,'Converse com seu personal sobre o treino de hoje.','/meu-personal','Meu personal']
  ].filter(Boolean);
  function ask(text){
    if(!text.trim())return;
    const normalized=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const topic=topics.find(([label,re])=>label===text||re.test(normalized));
    setTurn({text,topic});setDraft('');
  }
  return createPortal(<aside className="mm-float" aria-label="Mamaco">
    <button type="button" data-cue="open" aria-label="Abrir Mamaco" aria-haspopup="dialog" onClick={()=>{setTurn(null);setDraft('');dialog.current.showModal();}}>
      <img alt="" src="/mamaco-3d.webp" width="78" height="78"/>
    </button>
    <dialog ref={dialog} aria-label="Conversa com o Mamaco" onClick={e=>{if(e.target===dialog.current)dialog.current.close();}}>
      <div className="mm-talk">
        <header><b>MAMACO</b><Sound/><button aria-label="Fechar Mamaco" data-cue="back" onClick={()=>dialog.current.close()}><FiX/></button></header>
        <div aria-live="polite" className="mm-answers" key={turn?.text||'hello'}>
          {turn&&<span>{turn.text}</span>}
          <p>{turn?turn.topic?.[2]||'Ainda não entendi. Escolhe um dos assuntos aqui embaixo.':entry?'Qual modo combina contigo? Te explico rapidinho.':'Bora, mito! O que você quer conferir hoje?'}</p>
          {turn?.topic?.[3]&&<Link onClick={()=>dialog.current.close()} to={turn.topic[3]}>{turn.topic[4]} →</Link>}
        </div>
        <img src="/mamaco-3d.webp" alt=""/>
        <div className="mm-prompts">{topics.map(([label])=><button data-cue="select" key={label} onClick={()=>ask(label)}>{entry?"Sobre "+label:label}</button>)}</div>
        <form onSubmit={e=>{e.preventDefault();ask(draft);}}>
          <input aria-label="Mensagem para o Mamaco" maxLength={120} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={entry?'Como funciona o Simples?':'Como foi meu treino?'} />
          <button type="submit" disabled={!draft.trim()} aria-label="Enviar"><FiArrowUp/></button>
        </form>
      </div>
    </dialog>
  </aside>,document.body);
}
