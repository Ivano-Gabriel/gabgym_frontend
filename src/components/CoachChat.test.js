import React from 'react';
import {act,render,screen,fireEvent} from '@testing-library/react';
import CoachChat from './CoachChat';
jest.mock('./CoachPlan',()=>({__esModule:true,default:()=>null,ExerciseDemo:()=>null,PlanView:()=>null}));
jest.mock('./CoachFood',()=>()=>null);
jest.mock('../services/apiService',()=>({}));
test('conversa estável não recarrega anexos e perde acesso quando o vínculo termina',async()=>{
 const api=jest.fn().mockResolvedValueOnce([{id:5,status:'SENT',kind:'MESSAGE',content:'Confirmado',createdAt:Date.now()}])
  .mockResolvedValueOnce([[5,'SENT',false]]).mockRejectedValueOnce(new Error('vínculo encerrado'));
 render(<CoachChat peer="Teste" studentId={52} user={{id:8}} linkId={26} api={api}/>);
 expect(await screen.findByText('Confirmado')).toBeInTheDocument();
 await act(async()=>{fireEvent(document,new Event('visibilitychange'));});
 expect(api).toHaveBeenLastCalledWith('thread.state',{student:52,linkId:26,take:100});
 expect(api).toHaveBeenCalledTimes(2);
 await act(async()=>{fireEvent(document,new Event('visibilitychange'));});
 expect(screen.queryByText('Confirmado')).not.toBeInTheDocument();
 expect(screen.getByRole('alert')).toBeInTheDocument();
});
