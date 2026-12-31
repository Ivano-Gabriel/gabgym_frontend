import {sample,simulate,trend} from './demo';
test('fluxo bate com a ocupação e as entradas do gráfico',()=>{
 const {students,events}=sample();
 const n=events.filter(e=>e.action==='Entrada').length;
 expect(n).toBe(trend.at(-1));
 expect(n*2-events.length).toBe(students.filter(s=>s.inside).length);
});
test('pendência bloqueia a entrada, pagamento não duplica, saída libera vaga',()=>{
 const data=sample(),id=data.students.find(s=>!s.paid).id;
 const blocked=simulate(data,id,'gate');
 expect(blocked.events[0].action).toBe('Pendente');
 const paid=simulate(blocked,id,'pay');
 expect(simulate(paid,id,'pay')).toBe(paid);
 const entered=simulate(paid,id,'gate');
 expect(entered.events[0].action).toBe('Entrada');
 expect(simulate(entered,id,'gate').events[0].action).toBe('Saída');
 expect(data.students.find(s=>s.id===id).paid).toBe(false);
});
