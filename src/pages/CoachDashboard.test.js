import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import CoachDashboard from './CoachDashboard';
import {coach} from '../services/coachService';
import {getCurrentUser,decideCoachRequest,pupilAccess} from '../services/apiService';
jest.mock('react-router-dom',()=>({useNavigate:()=>jest.fn(),Link:'a'}));
jest.mock('../services/apiService',()=>({getCurrentUser:jest.fn(),decideCoachRequest:jest.fn(),pupilAccess:jest.fn()}));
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

function rosterWeek(){
  const days=Array.from({length:7},(_,i)=>({date:'2027-01-0'+(i+1),workouts:0,meals:0}));
  return [
    {id:1,linkId:1,name:'João Melo',username:'joao_m',lastActive:'2027-01-04',days:days.map((d,i)=>i===3?{...d,workouts:2,meals:1}:d),workoutDays:1,foodDays:1,streak:0,status:'ACTIVE'},
    {id:2,linkId:2,name:'Bia',username:'bia',days,firstAccess:true,workoutDays:0,foodDays:0,streak:0,status:'ACTIVE'}
  ];
}
test('o radar filtra inativos, preserva busca e aceita grafia sem acento',async()=>{
 coach.mockImplementation(async op=>op==='roster'?rosterWeek():{logs:[],goals:[]});
 render(<CoachDashboard/>);
 fireEvent.click(await screen.findByText('Sem registro há 3+ dias'));
 expect(screen.queryByText('Bia')).not.toBeInTheDocument();
 const search=screen.getByLabelText('Buscar aluno');
 fireEvent.change(search,{target:{value:'@joao_m'}});
 expect(screen.getByText('João Melo')).toBeInTheDocument();
 fireEvent.change(search,{target:{value:'joao melo'}});
 fireEvent.click(screen.getByText('João Melo'));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('week',{student:1,linkId:1}));
 fireEvent.click(screen.getAllByText('Alunos')[0]);
 expect(screen.getByLabelText('Buscar aluno')).toHaveValue('joao melo');
 expect(screen.getByRole('button',{name:'Conversa com João Melo'})).toBeEnabled();
 expect(screen.getByRole('button',{name:'Treino de João Melo'})).toBeEnabled();
 expect(screen.getByRole('button',{name:'Dieta de João Melo'})).toBeEnabled();
});
test('ritmo conta uma pessoa uma vez no dia e detalhamento de treinos acompanha o cartão sem metas',async()=>{
 coach.mockResolvedValue(rosterWeek());
 render(<CoachDashboard/>);
 fireEvent.click(await screen.findByRole('button',{name:/04\/01, 1 de 2 alunos/}));
 expect(screen.getByText('04/01 · 1 de 2 com registro')).toBeInTheDocument();
 const card=screen.getByText('Treino').closest('button');
 expect(card).toHaveTextContent('50%');
 fireEvent.click(card);
 expect(screen.getByText('Sem treino registrado · 1')).toBeInTheDocument();
 expect(screen.getByText('Com treino · 1')).toBeInTheDocument();
});

test('sugere login editável e mantém a senha temporária fora da tela até revelação explícita',async()=>{
 coach.mockResolvedValue([]);
 pupilAccess.mockResolvedValue({ticket:'teste-local'});
 render(<CoachDashboard/>);
 fireEvent.click(await screen.findByText('Criar conta de aluno'));
 fireEvent.change(screen.getByLabelText('Nome do aluno'),{target:{value:'João Melo'}});
 fireEvent.click(screen.getByText('Sugerir login pelo nome'));
 expect(screen.getByLabelText('Login do aluno')).toHaveValue('joao.melo');
 fireEvent.click(screen.getByText('Criar e gerar senha'));
 const show=await screen.findByText('Mostrar acesso');
 expect(screen.queryByLabelText('Acesso do aluno')).not.toBeInTheDocument();
 fireEvent.click(show);
 expect(screen.getByLabelText('Acesso do aluno').value).toContain('teste-local');
 fireEvent.click(screen.getByText('Ocultar acesso'));
 expect(screen.queryByLabelText('Acesso do aluno')).not.toBeInTheDocument();
});

test('conclui a presença na agenda com vínculo e próxima data explícitos',async()=>{
 const roster=[{...rosterWeek()[0],nextDate:'2027-01-04',days:[{date:'2027-01-04',workouts:0,meals:0}]}];
 coach.mockImplementation(async op=>op==='roster'?roster:true);
 render(<CoachDashboard/>);
 await screen.findByText('Halter da turma');
 fireEvent.click(screen.getByRole('button',{name:'Agenda'}));
 fireEvent.click(screen.getByText('Concluir aula de hoje'));
 fireEvent.change(screen.getByText('Confirmar presença').closest('form').elements.nextDay,{target:{value:'2027-01-11'}});
 fireEvent.click(screen.getByText('Confirmar presença'));
 expect(await screen.findByText(/Presença salva no Diário/)).toBeInTheDocument();
 expect(coach).toHaveBeenCalledWith('visit',{student:1,linkId:1,today:'2027-01-04',nextDate:'2027-01-11'});
});

test('Hub abre gestão autenticada em uma navegação completa',async()=>{
 render(<CoachDashboard/>);
 await screen.findByText('Halter da turma');
 fireEvent.click(screen.getByText('Hub'));
 expect(screen.getByText('GabGym Business').closest('a')).toHaveAttribute('href','/business?modo=gestao');
});
