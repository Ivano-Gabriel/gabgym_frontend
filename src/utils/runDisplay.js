export const clock=t=>{
 const n=Math.floor(t),two=x=>String(x).padStart(2,'0');
 return (n>=3600?Math.floor(n/3600)+':':'')+two(Math.floor(n/60)%60)+':'+two(n%60);
};
export const km=m=>(m/1000).toFixed(3).replace('.',',');
export const focusOptions={time:'Tempo',distance:'Distância',pace:'Ritmo'};
export function metrics(s,seconds,weight){
 const rhythm=t=>s.distance>0&&t>0?clock(Math.round(t*1000/s.distance)):'—';
 return {
  time:['Tempo de sessão',clock(seconds),''],
  distance:['Distância',km(s.distance),'km'],
  pace:['Ritmo em movimento',rhythm(s.moving),'min/km'],
  kcal:['Kcal ativas ≈',weight?Math.round(s.energy):'—',''],
  moving:['Em movimento',clock(s.moving),''],
  total:['Ritmo da sessão',rhythm(seconds),'min/km']
 };
}
export function progress(distance,target){
 const m=Math.round(distance),done=m>=target;
 const next=(Math.floor(m/1000)+1)*1000;
 return {done,percent:Math.floor(m*100/target),fill:done?m%1000/10:m*100/target,
  label:done?(next-m).toLocaleString('pt-BR')+' m até '+next/1000+' km':(target-m).toLocaleString('pt-BR')+' m restantes'};
}
