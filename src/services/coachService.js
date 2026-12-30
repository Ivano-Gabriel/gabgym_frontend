import {rpc} from './apiService';

export async function coach(op,p={}) {
  const response=await rpc('gym_coach',{op,p});
  return response.data;
}
