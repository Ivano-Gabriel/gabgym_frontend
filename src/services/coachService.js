import {rpc} from './apiService';

export async function coach(op,p={}) {
  const response=await rpc(['roster','payment','schedule'].includes(op)?'gym_desk':'gym_coach',{op,p});
  return response.data;
}
