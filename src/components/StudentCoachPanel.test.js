import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {coach} from '../services/coachService';
import StudentCoachPanel from './StudentCoachPanel';
import {getPersonalConnection,requestPersonal,getDiaryLogs,decidePersonalPlan} from '../services/apiService';
jest.mock('react-router-dom',()=>({
 Link:({to,children,...props})=>require('react').createElement('a',{href:to,...props},children)
}));
jest.mock('../services/coachService',()=>({coach:jest.fn()}));
jest.mock('../services/apiService',()=>({
 getPersonalConnection:jest.fn(),requestPersonal:jest.fn(),
 getDiaryLogs:jest.fn(),decidePersonalPlan:jest.fn()
}));
beforeEach(()=>{
 jest.clearAllMocks();
 coach.mockResolvedValue([]);
 sessionStorage.clear();
 window.history.replaceState({},'', '/meu-personal');
 getDiaryLogs.mockResolvedValue({data:[{type:'food',calories:750},{type:'water',volume:1000},{type:'exercise'}]});
 getPersonalConnection.mockResolvedValue({data:{status:'NONE'}});
});

test('sem vínculo não exibe nem inventa conversas de coach',async()=>{
 render(<StudentCoachPanel userId={17}/>);
 expect(await screen.findByText(/Nenhum profissional tem acesso aos seus registros/i)).toBeInTheDocument();
 expect(screen.queryByText('Conversa')).not.toBeInTheDocument();
});
test('aluno pode solicitar acompanhamento sabendo o username do profissional',async()=>{
 requestPersonal.mockResolvedValueOnce({data:{status:'PENDING'}});
 render(<StudentCoachPanel userId={17}/>);
 const input=await screen.findByLabelText('Usuário do personal');
 fireEvent.change(input,{target:{value:'coach.gab'}});
 const submit=screen.getByRole('button',{name:'SOLICITAR ACOMPANHAMENTO'});
 expect(submit).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox',{name:/Autorizo este personal/i}));
 fireEvent.click(submit);
 await waitFor(()=>expect(requestPersonal).toHaveBeenCalledWith('coach.gab'));
});
test('o convite só preenche o nome e trocar de personal exige nova autorização',async()=>{
 window.history.replaceState({},'', '/meu-personal?personal=coach.gab');
 requestPersonal.mockResolvedValueOnce({data:{status:'PENDING',coachUsername:'personal-01'}});
 render(<StudentCoachPanel userId={17}/>);
 const input=await screen.findByLabelText('Usuário do personal');
 expect(input).toHaveValue('coach.gab');
 expect(requestPersonal).not.toHaveBeenCalled();
 const checkbox=screen.getByRole('checkbox');
 fireEvent.click(checkbox);
 fireEvent.change(input,{target:{value:'@personal-01'}});
 expect(checkbox).not.toBeChecked();
 fireEvent.click(checkbox);
 fireEvent.click(screen.getByRole('button',{name:/SOLICITAR ACOMPANHAMENTO/}));
 expect(await screen.findByText(/AGUARDANDO ACEITE/)).toBeInTheDocument();
 expect(requestPersonal).toHaveBeenCalledWith('personal-01');
 expect(screen.queryByText('Conversa')).not.toBeInTheDocument();
 expect(getDiaryLogs).not.toHaveBeenCalled();
});
test('o convite de antes do login é consumido só uma vez, sem enviar o pedido', async()=>{
 sessionStorage.setItem('coachInvite','treinador01');
 render(<StudentCoachPanel userId={17}/>);
 expect(await screen.findByLabelText('Usuário do personal')).toHaveValue('treinador01');
 expect(sessionStorage.getItem('coachInvite')).toBeNull();
 expect(requestPersonal).not.toHaveBeenCalled();
});
test('pode cancelar uma solicitação ainda pendente',async()=>{
 getPersonalConnection.mockResolvedValue({data:{id:3,status:'PENDING',coachUsername:'coach.gab'}});
 render(<StudentCoachPanel userId={17}/>);
 fireEvent.click(await screen.findByRole('button',{name:/Cancelar solicitação/i}));
 expect(await screen.findByText('Solicitação cancelada.')).toBeInTheDocument();
 expect(coach).toHaveBeenCalledWith("unlink",{student:17,linkId:3});
});
test('após aceite exibe métricas reais e conversa, exige confirmação para revogar',async()=>{
 getPersonalConnection.mockResolvedValue({data:{id:1,status:'ACTIVE',coachUsername:'coach.gab'}});
 render(<StudentCoachPanel userId={17}/>);
 expect(await screen.findByText(/ACOMPANHAMENTO ATIVO/i)).toBeInTheDocument();
 expect(await screen.findByText('750 kcal')).toBeInTheDocument();
 expect(screen.getByText('1.000 ml')).toBeInTheDocument();
 expect(screen.getByText('Conversa')).toBeInTheDocument();
 expect(screen.queryByText('Notas')).not.toBeInTheDocument();
 expect(coach).toHaveBeenCalledWith('thread',{student:17,linkId:1});
 fireEvent.click(screen.getByRole('button',{name:/REVOGAR ACESSO/i}));
 expect(coach).not.toHaveBeenCalledWith('unlink',expect.anything());
 fireEvent.click(screen.getByRole('button',{name:/Confirmar revogação/i}));
 expect(await screen.findByText('Acesso revogado.')).toBeInTheDocument();
 expect(coach).toHaveBeenCalledWith('unlink',{student:17,linkId:1});
 expect(screen.queryByText('Conversa')).not.toBeInTheDocument();
});

test('nome de usuário para vincular personal funciona em browsers com RegExp v',async()=>{
 render(<StudentCoachPanel userId={17}/>);
 const field=await screen.findByLabelText('Usuário do personal');
 const re=new RegExp('^(?:'+field.pattern+')$','v');
 expect(re.test('coach.gab')).toBe(true);
 expect(re.test('personal-01')).toBe(true);
});

test('aluno lê e avalia um plano recebido na conversa',async()=>{
 getPersonalConnection.mockResolvedValue({data:{id:1,status:'ACTIVE',coachUsername:'coach.gab'}});
 coach.mockResolvedValue([{id:10,createdAt:new Date().toISOString(),kind:'PLAN',content:'Peito e ombro',status:'PENDING',mine:false}]);
 render(<StudentCoachPanel userId={17} user={{id:17}}/>);
 expect(await screen.findByText('Peito e ombro')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Aprovar plano/i}));
 await waitFor(()=>expect(decidePersonalPlan).toHaveBeenCalledWith(17,10,'APPROVE'));
});
test('a mensagem é enviada com o id do vínculo carregado',async()=>{
 getPersonalConnection.mockResolvedValue({data:{id:11,status:'ACTIVE',coachUsername:'coach.gab'}});
 render(<StudentCoachPanel userId={17} user={{id:17}}/>);
 fireEvent.change(await screen.findByLabelText('Mensagem'),{target:{value:'Podemos ajustar o treino?'}});
 fireEvent.click(screen.getByRole('button',{name:/Enviar/i}));
 await waitFor(()=>expect(coach).toHaveBeenCalledWith('send',expect.objectContaining({student:17,linkId:11,content:'Podemos ajustar o treino?'})));
});
