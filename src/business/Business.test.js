import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import Business from './Business';
import {rpc} from '../services/apiService';

jest.mock('../services/apiService',()=>({rpc:jest.fn(),logoutUser:jest.fn()}));
const unit={owner:10,capacity:3,title:'Unidade privada',students:[],events:[],trend:Array(28).fill(0),
 period:'2027-01-01',day:'2027-01-05',choices:[{id:17,name:'Aluno vinculado',username:'pessoa'}]};
beforeEach(()=>{
 rpc.mockReset();
 window.scrollTo=jest.fn();
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 HTMLDialogElement.prototype.close=function(){this.open=false;};
});
test('demo isolada não consulta dados e leva à gestão por link explícito',()=>{
 render(<Business/>);
 expect(screen.getByText('Demonstração')).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Minha unidade'})).toHaveAttribute('href','/business?modo=gestao');
 expect(rpc).not.toHaveBeenCalled();
});
test('sem acesso não exibe histórico, simulador ou formulário de matrícula',async()=>{
 rpc.mockRejectedValue({response:{status:403}});
 render(<Business live/>);
 expect(await screen.findByRole('alert')).toHaveTextContent('acesso Personal');
 expect(screen.queryByText('Demonstração')).toBeNull();
 expect(screen.queryByText('Nova matrícula')).toBeNull();
});
test('gestão começa vazia e só envia o vínculo selecionado',async()=>{
 rpc.mockResolvedValueOnce({data:unit});
 render(<Business live/>);
 expect(await screen.findByText('Comece pela primeira matrícula')).toBeInTheDocument();
 expect(screen.queryByText('Demonstração')).toBeNull();
 expect(screen.queryByText('Aluno vinculado')).toBeNull();
 fireEvent.click(screen.getByText('Escolher aluno'));
 fireEvent.change(screen.getByLabelText('Origem'),{target:{value:'17'}});
 fireEvent.change(screen.getByLabelText('Mensalidade (R$)'),{target:{value:'78.50'}});
 rpc.mockResolvedValueOnce({data:{...unit,choices:[],target:42,students:[{name:'Aluno vinculado',id:42,linked:true,plan:'Mensal',amount:78.5}]}});
 fireEvent.click(screen.getByText('Confirmar matrícula'));
 await waitFor(()=>expect(rpc).toHaveBeenLastCalledWith('gym_business',{op:'enroll',p:{owner:10,link:'17',plan:'Mensal',amount:'78.50'}}));
 expect(await screen.findByText(/Matrícula criada/)).toBeInTheDocument();
 window.confirm=jest.fn(()=>false);
 fireEvent.click(screen.getByText('Dar baixa'));
 expect(window.confirm).toHaveBeenCalledTimes(1);
 expect(rpc).toHaveBeenCalledTimes(2);
});
