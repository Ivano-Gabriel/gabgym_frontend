import {rpc} from './apiService';

export async function coach(op,p={}) {
  const workspace=['roster','payment','food','journal'].includes(op.split('.')[0]);
  const response=await rpc(workspace?'gym_workspace':op==='schedule'?'gym_desk':'gym_coach',{op,p});
  return response.data;
}
