import {recentDays} from './Pulse';
import {latestRuns} from './Evolution';
import {computeStreak} from '../utils/streak';
import {suggestDailyGoals} from '../utils/nutritionGoals';
import {sessionEnergy} from '../utils/sessionEnergy';
jest.mock('../services/apiService',()=>({}));
jest.mock('react-router-dom',()=>({Link:'a'}));
const now=new Date(2026,11,28,12);
const days=Array.from({length:10},(_,i)=>({logDate:'2026-12-'+(27-i),type:'water'}));
test('sequência atravessa a semana sem duplicar registros nem perder ontem',()=>{
 const flags=today=>recentDays([...days,...days],today,now).map(d=>d.done);
 expect(computeStreak(flags([]))).toMatchObject({days:10,atRisk:true});
 expect(computeStreak(flags([{type:'food'}]))).toMatchObject({days:11,atRisk:false});
});
test('comparação em metros só considera corrida e usa a data da sessão',()=>{
 const logs=[600,700,800].map((m,i)=>({name:i===2?'Caminhada':'Corrida',type:'cardio',distanceKm:m/1000,timestamp:i}));
 expect(latestRuns(logs).map(x=>x.distanceKm)).toEqual([.7,.6]);
});
test('estimativa de gasto depende de tempo e peso válidos',()=>{
 expect(sessionEnergy(80,2700)).toBe(210);
 expect(sessionEnergy(null,2700)).toBe(0);
 expect(sessionEnergy(80,-10)).toBe(0);
});
test('repouso e manutenção separados, sem meta automática infantil',()=>{
 const p={age:22,weight:80,height:180,gender:'male',objective:'maintain-weight',activityLevel:'light'};
 expect(suggestDailyGoals(p)).toMatchObject({resting:1820,maintenance:2503,calories:2503});
 expect(suggestDailyGoals({...p,age:16})).toBeNull();
});
