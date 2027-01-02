import {rpc} from './apiService';

export async function coach(op,p={}) {
  if(op==='visit'){
    const {data}=await rpc('gym_complete_visit',{student_id:p.student,link_id:p.linkId,expected_day:p.today,next_day:p.nextDate});
    return data;
  }
  if(op==='thread.state'){
    const {data}=await rpc('gym_thread_state',{student_id:p.student,link_id:p.linkId,take_count:p.take});
    return data;
  }
  const workspace=['roster','payment','food','journal'].includes(op.split('.')[0]);
  const response=await rpc(workspace?'gym_workspace':op==='schedule'?'gym_desk':'gym_coach',{op,p});
  return response.data;
}
