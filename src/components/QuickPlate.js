import React,{useState} from 'react';
import {FOOD_DATABASE} from '../data/FoodLibrary';
import {dayKey,scaleFood,summarizeDay} from '../utils/nutrition';

const foods=Object.values(FOOD_DATABASE).flat();
const portions=[
  [102,'Arroz','4 colheres cheias'],[38,'Feijão','1 concha média'],
  [101,'Frango','1 filé pequeno'],[1,'Ovo','1 cozido grande'],
  [3,'Cuscuz','1 pires cheio'],[18,'Banana','1 média'],[7,'Pão','1 francês']
].map(([id,label,unit])=>({id,label,unit,food:foods.find(x=>x.id===id)}));

export function plateEntry(userId,counts){
  const rows=portions.filter(x=>counts[x.id]>0);
  if(!rows.length)return null;
  const {calories,protein,carbs,fat}=summarizeDay(rows.map(x=>({
    type:'food',...scaleFood(x.food,counts[x.id])
  })));
  return {type:'food',userId,name:'≈ '+rows.map(x=>counts[x.id].toLocaleString('pt-BR')+'× '+x.label).join(', '),
    calories,protein,carbs,fat,volume:0,logDate:dayKey(),timestamp:Date.now()};
}

export default function QuickPlate({userId,busy,onSave,simple}){
  const [counts,setCounts]=useState({});
  const storageKey='gabgym:last-plate:'+userId;
  const [last,setLast]=useState(()=>{
    try{
      const value=JSON.parse(localStorage.getItem(storageKey));
      const safe={};
      for(const {id} of portions){
        const n=value?.[id];
        if(typeof n==='number'&&n>0&&n<=10&&Number.isInteger(2*n))safe[id]=n;
      }
      return Object.keys(safe).length?safe:null;
    }catch{return null;}
  });
  const entry=plateEntry(userId,counts);
  const adjust=(id,n)=>setCounts(old=>({...old,[id]:(old[id]||0)+n}));
  return <details className="gg-pocket gg-plate" open={simple}>
    <summary>Montar prato sem balança</summary>
    <p>Use as medidas de casa. O primeiro toque soma uma porção. Ajuste de meia em meia. Os valores são estimativas.</p>
    {last&&!entry&&<button type="button" className="gg-demo" disabled={busy} onClick={()=>setCounts(last)}>Rever último prato deste aparelho</button>}
    {portions.map(({id,label,unit})=><div key={id} className="gg-serving">
      <span><b>{label}</b><small>{unit}</small></span>
      <button type="button" aria-label={'Diminuir '+label} disabled={busy||!counts[id]} onClick={()=>adjust(id,-.5)}>−</button>
      <strong>{(counts[id]||0).toLocaleString('pt-BR')}</strong>
      <button type="button" aria-label={'Adicionar '+label} disabled={busy||counts[id]>=10} onClick={()=>adjust(id,counts[id] ? 0.5 : 1)}>+</button>
    </div>)}
    {entry&&<p aria-live="polite">{entry.name} · {entry.calories} kcal</p>}
    <button type="button" className="gg-go" disabled={!entry||busy} onClick={async()=>{
      if(await onSave(plateEntry(userId,counts))){
        setLast(counts);
        try{localStorage.setItem(storageKey,JSON.stringify(counts));}catch{}
        setCounts({});
      }
    }}>{busy?'Salvando…':'Salvar prato'}</button>
  </details>;
}
