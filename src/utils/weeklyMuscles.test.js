import {weeklyMuscles} from './weeklyMuscles';

test('conta séries completas desde segunda, separando nomes sem grupo',()=>{
  const now=new Date(2026,11,27,15);
  const session={recordedAt:+new Date(2026,11,21),exercises:[
    {name:' SUPINO RETO COM HALTER ',sets:[{done:true},{done:false}]},
    {name:'Exercício livre',sets:[{done:true}]}
  ]};
  expect(weeklyMuscles([session,{...session,recordedAt:session.recordedAt-1},
    {...session,recordedAt:+now+1},null],now)).toEqual({counts:{peito:1},unknown:1,total:1});
});
