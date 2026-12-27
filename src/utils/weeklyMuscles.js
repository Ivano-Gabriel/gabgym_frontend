import {EXERCISE_LIBRARY} from '../data/workoutDatabase';

const key=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const groups=new Map(Object.values(EXERCISE_LIBRARY).map(ex=>[key(ex.name),ex.muscleGroup]));

export function weeklyMuscles(sessions,now=new Date()){
  const start=new Date(now);
  start.setHours(0,0,0,0);
  start.setDate(start.getDate()-(start.getDay()+6)%7);
  const counts={};
  let total=0,unknown=0;
  for(const session of sessions){
    if(!Number.isFinite(session?.recordedAt)||session.recordedAt<start||session.recordedAt>now.getTime())continue;
    if(!Array.isArray(session.exercises))continue;
    for(const ex of session.exercises){
      if(!Array.isArray(ex?.sets))continue;
      const count=ex.sets.filter(s=>s?.done===true).length;
      const group=groups.get(key(ex.name));
      if(!group){unknown+=count;continue;}
      counts[group]=(counts[group]||0)+count;
      total+=count;
    }
  }
  return {counts,total,unknown};
}
