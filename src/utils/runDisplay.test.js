import {metrics,progress} from './runDisplay';
test('ritmo em movimento e ritmo da sessão usam o tempo indicado',()=>{
 const result=metrics({distance:4308,moving:3019,energy:287},3275,118);
 expect(result.pace[1]).toBe('11:41');
 expect(result.total[1]).toBe('12:40');
 expect(result.distance[1]).toBe('4,308');
 expect(result.time[1]).toBe('54:35');
 expect(result.kcal[1]).toBe(287);
 expect(progress(4308,750)).toEqual({done:true,percent:574,fill:30.8,label:'692 m até 5 km'});
});
test('sem movimento, sem peso e com mais de uma hora',()=>{
 const result=metrics({distance:0,moving:0,energy:0},3811,0);
 expect(result.pace[1]).toBe('—');
 expect(result.total[1]).toBe('—');
 expect(result.kcal[1]).toBe('—');
 expect(result.time[1]).toBe('1:03:31');
 expect(progress(40,750).label).toBe('710 m restantes');
});
