// Isolated browser demo. Never reads or writes member accounts.
export const plans={Essencial:89.9,Plus:119.9,Black:159.9};
export const money=value=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const capacity=80;
export const trend=[35,49,42,51,48,37,22,41,55,47,61,52,39,28,47,58,50,62,56,41,29,50,64,56,73,61,49,37];
export function sample(){
 const names='Marina Lucas Beatriz Rafael Camila Thiago Gabriela João Larissa Pedro Bruno Felipe Fernanda Vitória Diego Amanda'.split(' ');
 const last='Rocha Santos Lima Martins Oliveira Costa Alves Nunes Souza Ferreira Melo Ribeiro'.split(' ');
 const students=Array.from({length:128},(_,i)=>({
   id:1001+i,name:names[i%16]+' '+last[(Math.floor(i/16)+i*5)%12],
   plan:Object.keys(plans)[i%3],paid:i%11!==3,inside:i<35&&i%11!==3
 }));
 const events=students.filter(s=>s.inside).map((s,i)=>({id:s.id,action:'Entrada',time:'18:'+String(51-i).padStart(2,'0')}));
 for(let i=0;i<5;i++){
   events.push({id:1041+i,action:'Saída',time:'18:1'+(8-i*2)},{id:1041+i,action:'Entrada',time:'17:4'+(8-i*2)});
 }
 return {students,events:events.sort((a,b)=>b.time.localeCompare(a.time))};
}
export function simulate(state,id,op){
 const s=state.students.find(x=>x.id===id);
 if(!s||!['pay','gate'].includes(op)||(s.paid&&op==='pay'))return state;
 const action=op==='pay'?'Pagamento':s.inside?'Saída':!s.paid?'Pendente':state.students.filter(x=>x.inside).length>=capacity?'Lotação':'Entrada';
 const updated={...s,paid:s.paid||op==='pay',inside:op==='pay'?s.inside:action==='Entrada'};
 return {...state,students:state.students.map(x=>x.id===id?updated:x),events:[{id,action,time:'Agora'},...state.events]};
}
