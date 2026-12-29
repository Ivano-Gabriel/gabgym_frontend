export function sleepMinutes(start,end,awake=0){
 const parse=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?60*Number(v.slice(0,2))+Number(v.slice(3)):NaN;
 const span=(parse(end)-parse(start)+1440)%1440;
 return Number.isInteger(awake)&&awake>=0&&span>awake?span-awake:null;
}
export const duration=n=>Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'min';
export const sleepKey=id=>'gg:sleep:'+id;
export function sleepLog(id){
 try{const value=JSON.parse(localStorage.getItem(sleepKey(id)));return value?.entries&&value.goal>=1&&value.goal<=23?value:{goal:8,entries:{}};}
 catch{return {goal:8,entries:{}};}
}
