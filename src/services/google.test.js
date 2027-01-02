import {createClient} from '@supabase/supabase-js';
import {finishGoogle,createGoogleProfile} from './apiService';
jest.mock('@supabase/supabase-js',()=>({createClient:jest.fn(()=>({auth:{
  getSession:jest.fn(),exchangeCodeForSession:jest.fn(),signOut:jest.fn()
},rpc:jest.fn()}))}));
jest.mock('../components/NetworkStatus',()=>({beginRequest:()=>()=>{}}));
const client=createClient.mock.results[0].value;
beforeEach(()=>{
  sessionStorage.clear();
  localStorage.clear();
  const data={session:{user:{id:'current',identities:[{provider:'google'}]}}};
  client.auth.getSession.mockResolvedValue({data});
  client.auth.exchangeCodeForSession.mockResolvedValue({data});
  sessionStorage.setItem('gg:google',JSON.stringify({role:'PERSONAL',time:Date.now()}));
});
test('preserva o perfil original e impede reuso do retorno',async()=>{
  client.rpc.mockResolvedValueOnce({data:{id:1,role:'ALUNO',username:'meu'}});
  expect(await finishGoogle('code')).toEqual({role:'ALUNO'});
  expect(localStorage.getItem('username')).toBe('meu');
  await expect(finishGoogle('code')).rejects.toThrow();
});
test('o cadastro novo exige confirmação e mantém a mesma sessão',async()=>{
  client.rpc.mockResolvedValueOnce({data:null});
  expect(await finishGoogle('code')).toEqual({setup:'current',role:'PERSONAL'});
  expect(sessionStorage.getItem('authToken')).toBeNull();
  await expect(createGoogleProfile('novo','PERSONAL','different')).rejects.toThrow();
  client.rpc.mockResolvedValueOnce({data:{role:'PERSONAL',username:'novo',id:2}});
  expect(await createGoogleProfile('novo','PERSONAL','current')).toBe('PERSONAL');
});
test('rejeita vínculo se a identidade mudou',async()=>{
  sessionStorage.setItem('gg:google',JSON.stringify({uid:'previous',time:Date.now()}));
  await expect(finishGoogle('code')).rejects.toThrow();
  expect(client.auth.signOut).toHaveBeenCalled();
});
