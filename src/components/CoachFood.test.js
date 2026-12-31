import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import CoachFood,{useCoachDiet,DietPanel} from './CoachFood';
import {getFoods} from '../services/apiService';
import {coach} from '../services/coachService';

jest.mock('../services/coachService',()=>({coach:jest.fn()}));
jest.mock('../services/apiService',()=>({getFoods:jest.fn()}));
jest.mock('react-router-dom',()=>({Link:({to,children})=><a href={to}>{children}</a>}));
const plan={title:'Rotina',energy:2100,note:'',meals:[{name:'Almoço',items:[{name:'Arroz',portion:'2 colheres',calories:80}]}]};
const data={student:1,linkId:2,version:3,plan,status:'PENDING',share:false,
 profile:{age:21,height:180,weight:75,gender:'male',activityLevel:'light',objective:'maintain-weight'},logs:[]};
beforeEach(()=>{
 jest.clearAllMocks();
 getFoods.mockResolvedValue({data:[{id:7,name:'Pão',unit:'1 unidade',calories:90,protein:3}]});
 coach.mockImplementation(async op=>op==='food'||op==='food.mine'?data:true);
});
test('perfil fica reservado até autorização e aluno pode usar ficha ou seguir livre',async()=>{
 render(<CoachFood studentId={1} linkId={2} studentMode user={data.profile}/>);
 fireEvent.click(await screen.findByText('Autorizar compartilhamento do perfil'));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('food.share',{student:1,linkId:2,share:true}));
 fireEvent.click(await screen.findByText('Usar esta ficha'));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('food.decide',{student:1,linkId:2,version:3,status:'ACTIVE'}));
 fireEvent.click(await screen.findByText('Seguir livre'));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('food.decide',{student:1,linkId:2,version:3,status:'OFF'}));
});
test('personal vê alimentos, conversa e envia ficha com itens do catálogo e valores por porção',async()=>{
 const onChat=jest.fn();
 render(<CoachFood studentId={1} linkId={2} onChat={onChat}/>);
 fireEvent.click(await screen.findByText('Conversar sobre a refeição'));
 expect(onChat).toHaveBeenCalledWith(expect.stringContaining('Arroz'));
 expect(screen.queryByText(/Manutenção/)).not.toBeInTheDocument();
 fireEvent.click(screen.getByText('Editar ficha'));
 fireEvent.change(screen.getByLabelText('Buscar no catálogo'),{target:{value:'pao'}});
 fireEvent.click(await screen.findByText('Pão'));
 fireEvent.change(screen.getByLabelText(/Porções de/),{target:{value:'2'}});
 fireEvent.click(screen.getByText('Incluir alimento'));
 fireEvent.click(screen.getByText('Enviar para aprovação'));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('food.send',expect.objectContaining({student:1,linkId:2,plan:expect.objectContaining({
   meals:[plan.meals[0],{name:'Café da manhã',items:[expect.objectContaining({name:'Pão',calories:180,protein:6,foodId:7,servings:2})]}]
 })})));
});
test('uma atualização pendente ainda mantém a referência e os itens da ficha em uso',async()=>{
 coach.mockResolvedValue({...data,activePlan:{...plan,title:'Anterior',energy:2000}});
 const pick=jest.fn();
 function View(){
   const {diet,energy}=useCoachDiet(1);
   return <><span>{energy}</span><DietPanel diet={diet} total={2080} pick={pick}/></>;
 }
 render(<View/>);
 expect(await screen.findByText('2000')).toBeInTheDocument();
 expect(screen.getByText(/80 kcal acima da referência/)).toBeInTheDocument();
 fireEvent.click(screen.getByLabelText('Preparar registro de Arroz'));
 expect(pick).toHaveBeenCalledWith(plan.meals[0].items[0]);
});
