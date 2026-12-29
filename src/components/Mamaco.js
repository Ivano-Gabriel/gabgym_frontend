import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {FiArrowUp,FiX} from 'react-icons/fi';
import Sound from './Sound';

export default function Mamaco({settings={},logs=[],totals={},goal,entry=false,page='home'}){
  const [open,setOpen]=useState(false);
  const [note,say]=useState('');
  const [tips,enable]=useState(()=>localStorage.getItem('gg:tips')!=='off');
  const water=Number(totals.water)||0;
  const trained=logs.some(l=>['exercise','cardio'].includes(l.type));
  useEffect(()=>{
    const changed=()=>enable(localStorage.getItem('gg:tips')!=='off');
    window.addEventListener('gg-tips',changed);
    return ()=>window.removeEventListener('gg-tips',changed);
  },[]);
  useEffect(()=>{
    if(!tips||open||entry){say('');return;}
    let hide,timer;
    function speak(message){
      if(document.hidden||document.querySelector('dialog[open],.gg-hub-sheet.is-visible,input:focus,video:fullscreen,[data-active-session=true]'))return;
      say(message);clearTimeout(hide);hide=setTimeout(()=>say(''),5800);
    }
    function cheer(e){clearTimeout(timer);speak(e.detail);}
    window.addEventListener('gg-cheer',cheer);
    timer=setTimeout(()=>{
      const key='gg:hint:'+localStorage.getItem('userId');
      if(Date.now()-Number(sessionStorage.getItem(key))<1200000)return;
      const hour=new Date().getHours();
      const message=page==='gym'?'Toque em Exercícios e vídeos para escolher o músculo no corpo.':page==='rest'?'Se acordou durante a noite, dá para descontar os minutos em Pausas.':settings.food&&hour>=11&&hour<21&&water<1500?'Você registrou '+water+' ml hoje. Que tal uma pausa para água?':page==='food'?'Sem balança? Monte seu prato por porções.':settings.workout&&!trained?'Quer começar com três movimentos? Abra Treino em casa.':'Confira seu progresso no perfil pelo menu.';
      speak(message);sessionStorage.setItem(key,String(Date.now()));
    },23000);
    return ()=>{clearTimeout(hide);clearTimeout(timer);window.removeEventListener('gg-cheer',cheer);};
  },[tips,open,entry,page,water,trained,settings.food,settings.workout]);
  const boxRef=useRef(null);
  const trigger=useRef(null);
  const [turn,setTurn]=useState(null);
  const [draft,setDraft]=useState('');
  useEffect(()=>{
    if(!open)return;
    const close=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const viewport=window.visualViewport;
    if(!viewport)return;
    const resize=()=>{
      const box=boxRef.current;
      if(!box)return;
      box.style.maxHeight=Math.max(150,viewport.height-105)+'px';
      box.style.bottom=Math.max(entry||window.innerWidth>=1024?16:94,window.innerHeight-viewport.height-viewport.offsetTop+10)+'px';
      box.classList.toggle('compact',viewport.height<555);
      if(box.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')box.scrollTop=box.scrollHeight;
    };
    resize();
    viewport.addEventListener('resize',resize);
    viewport.addEventListener('scroll',resize);
    return ()=>{viewport.removeEventListener('resize',resize);viewport.removeEventListener('scroll',resize);};
  },[open,entry]);
  const last=logs.filter(x=>['exercise','cardio'].includes(x.type)).pop();
  const topics=entry?[
    ['Simples',/simp|basico|inicio/,'Toque em Simples pra ir direto ao dia. Dá pra registrar água, montar o prato e começar um treino.'],
    ['Avançado',/avan|complet|detal/,'Use o Avançado pra ver séries, cargas e evolução. Você pode trocar depois.'],
    ['Personalizar',/person|perg|teste/,'Em Personalizar passo a passo você escolhe seu foco e o que aparece na tela. Pode pular as medidas.']
  ]:[
    settings.workout&&['Treino',/trein|exerc|muscul|carga|serie|academia/,page==='rest'?'Abra Treino para consultar a sua rotina.':last?'Último registro de hoje — '+last.name+'. Quer ver os exercícios?':'Ainda sem treino registrado hoje. Escolhe um músculo no mapa pra ver os exercícios.','/treino','Abrir treinos'],
    settings.food&&['Água',/agua|hidr|bebi/,['gym','rest'].includes(page)?'Confira a água do dia na aba Comer.':Number(totals.water||0)+' ml de água registrados hoje.','/alimentacao','Abrir alimentação'],
    settings.food&&['Comida',/prato|comi|calor|kcal|refei|aliment|dieta/,['gym','rest'].includes(page)?'Abra Comer para consultar suas refeições.':(totals.calories||0)+' kcal registradas hoje.'+(goal?' Referência do painel de '+goal+' kcal.':'')+' Dá pra montar o prato por porções.','/alimentacao','Montar prato'],
    ['Sono',/sono|dorm|noite/,'Anote a hora em que dormiu e acordou. Você pode descontar pausas e comparar as últimas sete noites.','/sono','Abrir sono'],
    ['Hub',/hub|ferrament|registr/,'O botão verde no meio da barra abre os atalhos. Em Registros você confere o diário.','/registros','Ver registros'],
    ['Ajustes',/ajust|config|modo|idioma|som/,'No menu, em Configurações, você muda o modo, escolhe as áreas do app e ajusta o idioma e o som.','/configuracoes','Configurações'],
    settings.weight&&['Evolução',/peso|evol|medida/,'Veja suas medidas no perfil e acompanhe as mudanças.','/perfil','Ver perfil'],
    settings.coach&&['Personal',/personal|prof|coach/,'Converse com seu personal sobre o treino de hoje.','/meu-personal','Meu personal']
  ].filter(Boolean);
  function ask(text){
    if(!text.trim())return;
    const normalized=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const topic=topics.find(([label,re])=>label===text||re.test(normalized));
    setTurn({text,label:topic?.[0]});setDraft('');
  }
  const answer=topics.find(([label])=>label===turn?.label);
  const dismiss=()=>{setOpen(false);trigger.current?.focus();};
  return createPortal(<aside className={"mm-float"+(note?" talking":"")} aria-label="Mamaco">
    <button ref={trigger} type="button" hidden={open} data-cue="mamaco" aria-label="Abrir Mamaco" aria-expanded={open} onClick={()=>setOpen(true)}>
      <img alt="" src="/mamaco-3d.webp" width="78" height="78"/>
    </button>
    {note&&!open&&<button type="button" className="mm-hint" aria-live="polite" onClick={()=>say('')}>{note} ×</button>}
    {open&&<section ref={boxRef} aria-label="Conversa com o Mamaco" className="mm-cloud">
      <div className="mm-talk">
        <header><b>MAMACO</b><Sound/><button aria-label="Fechar Mamaco" data-cue="back" onClick={dismiss}><FiX/></button></header>
        <div aria-live="polite" className="mm-answers" key={turn?.text||'hello'}>
          {turn&&<span>{turn.text}</span>}
          <div className="mm-pair"><img src="/mamaco-3d.webp" alt=""/>
            <p>{turn?answer?.[2]||'Tenta um dos assuntos aqui embaixo.':entry?'Qual modo combina contigo? Te explico rapidinho.':'Bora, mito! O que você quer conferir hoje?'}
              {answer?.[3]&&<Link onClick={dismiss} to={answer[3]}>{answer[4]} →</Link>}
            </p>
          </div>
        </div>
        <div className="mm-prompts">{topics.map(([label])=><button data-cue="select" key={label} onClick={()=>ask(label)}>{entry?'Sobre '+label:label}</button>)}</div>
        <form onSubmit={e=>{e.preventDefault();ask(draft);}}>
          <input aria-label="Mensagem para o Mamaco" maxLength={120} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={entry?'Como funciona o Simples?':'Pergunte ao Mamaco…'} />
          <button type="submit" disabled={!draft.trim()} aria-label="Enviar"><FiArrowUp/></button>
        </form>
      </div>
    </section>}
  </aside>,document.body);
}
