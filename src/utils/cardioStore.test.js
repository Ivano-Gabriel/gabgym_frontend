import {persistCardio,readCardio,syncCardio} from './cardioStore';
import {getCurrentUser,getDiaryLogs,addDiaryLog} from '../services/apiService';
jest.mock('../services/apiService',()=>({getCurrentUser:jest.fn(),getDiaryLogs:jest.fn(),addDiaryLog:jest.fn()}));
const data={userId:7,uid:'run-1',anchor:{lat:5},trace:[[1,2]],entry:{cardioId:'run-1',logDate:'2026-12-29'}};
beforeEach(()=>{jest.clearAllMocks();localStorage.clear();persistCardio(data);getCurrentUser.mockResolvedValue({data:{id:7}});getDiaryLogs.mockResolvedValue({data:[]});});
test('resumo não armazena coordenadas nem mistura contas',async()=>{
 expect(readCardio(7)).toEqual({userId:7,uid:'run-1',entry:data.entry});
 expect(readCardio(8)).toBeNull();
 getCurrentUser.mockResolvedValue({data:{id:8}});
 expect(await syncCardio(7)).toBe(false);
 expect(addDiaryLog).not.toHaveBeenCalled();
});
test('envio concorrente só grava uma vez',async()=>{
 await Promise.all([syncCardio(7),syncCardio(7)]);
 expect(addDiaryLog).toHaveBeenCalledTimes(1);
 expect(readCardio(7)).toBeNull();
});
test('erro mantém pendente e reenvio reconhece treino já salvo',async()=>{
 addDiaryLog.mockRejectedValueOnce(Error());
 expect(await syncCardio(7)).toBe(false);
 expect(readCardio(7)).toBeTruthy();
 getDiaryLogs.mockResolvedValue({data:[data.entry]});
 expect(await syncCardio(7)).toBe(true);
 expect(addDiaryLog).toHaveBeenCalledTimes(1);
});
