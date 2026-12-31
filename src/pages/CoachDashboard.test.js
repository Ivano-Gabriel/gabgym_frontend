import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import CoachDashboard from './CoachDashboard';
import {coach} from '../services/coachService';
import {getCurrentUser,decideCoachRequest} from '../services/apiService';
jest.mock('react-router-dom',()=>({useNavigate:()=>jest.fn(),Link:'a'}));
jest.mock('../services/apiService',()=>({getCurrentUser:jest.fn(),decideCoachRequest:jest.fn()}));
jest.mock('../services/coachService',()=>({coach:jest.fn()}));
beforeEach(()=>{
 window.scrollTo=jest.fn();
 jest.clearAllMocks();
 getCurrentUser.mockResolvedValue({data:{id:8,role:'PERSONAL',username:'coach.gab'}});
 coach.mockImplementation(async op=>({
   roster:[{id:17,linkId:10,name:'Ana',username:'ana',status:'ACTIVE',workoutDays:1,foodDays:1,streak:1,days:[{date:'2026-12-30',calories:960,workouts:1,meals:1,waterMl:1200}]},
    {id:19,username:'joao',status:'PENDING'}],
   week:{logs:[{id:1,logDate:'2026-12-30',type:'food',name:'Arroz',calories:400}],goals:[{title:'Caminhar',status:'ATIVA'}]},
   thread:[]
 }[op]));
});
test('abre diário só do vínculo ativo e aceita pedidos separadamente',async()=>{
 render(<CoachDashboard/>);
 fireEvent.click(await screen.findByText('Pedidos de vínculo'));
 fireEvent.click(await screen.findByRole('button',{name:'Aceitar'}));
 await waitFor(()=>expect(decideCoachRequest).toHaveBeenCalledWith(19,'ACCEPT'));
 fireEvent.click(screen.getByText(/^Ana/));
 expect(await screen.findByText('Arroz')).toBeInTheDocument();
 expect(screen.getByText(/960 kcal registradas · 1.200 ml/)).toBeInTheDocument();
 expect(screen.getByText(/Caminhar/)).toBeInTheDocument();
 expect(coach).toHaveBeenCalledWith('week',{student:17,linkId:10});
 expect(coach).not.toHaveBeenCalledWith('week',expect.objectContaining({student:19}));
});
test('nota privada usa vínculo correto, separada da conversa',async()=>{
 render(<CoachDashboard/>);
 fireEvent.click(await screen.findByText('Ana'));
 fireEvent.click(screen.getByText('Notas'));
 fireEvent.change(await screen.findByLabelText('Nota privada'),{target:{value:'Revisar carga'}});
 fireEvent.click(screen.getByText('Salvar nota'));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('send',{student:17,linkId:10,kind:'NOTE',content:'Revisar carga'}));
});
test('turma vazia oferece convite sem inventar registros',async()=>{
 coach.mockResolvedValue([]);
 render(<CoachDashboard/>);
 fireEvent.click(await screen.findByText('Convidar aluno'));
 expect(screen.getByLabelText('Link de convite').value).toContain('/meu-personal?personal=coach.gab');
});

test('Hub navega e pagamentos não contam alunos sem cobrança',async()=>{
 coach.mockResolvedValue([1,2,3].map(id=>({id,linkId:id,name:'Teste '+id,username:'teste'+id,status:'ACTIVE',streak:0,workoutDays:0,
   days:[{date:'2026-12-31',meals:0,workouts:0}],payment:[null,'PAID','DUE',null][id]})));
 render(<CoachDashboard/>);
 const card=(await screen.findByText('Pagamentos')).closest('button');
 expect(card).not.toHaveTextContent('%');
 expect(card).toHaveTextContent('1 de 2 em dia');
 fireEvent.click(card);
 expect(screen.getByText('Sem cobrança · 1')).toBeInTheDocument();
 fireEvent.click(screen.getByText('Hub'));
 expect(screen.getByText('Hub do personal')).toBeInTheDocument();
 expect(screen.queryByText('Criar conta de aluno')).not.toBeInTheDocument();
});
