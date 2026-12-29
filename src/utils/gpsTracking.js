// Keep the last accepted fix as the anchor so small, frequent steps accumulate.
export function metersBetween(a,b){
 const k=Math.PI/180;
 const h=Math.sin((b.lat-a.lat)*k/2)**2+Math.cos(a.lat*k)*Math.cos(b.lat*k)*Math.sin((b.lon-a.lon)*k/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function fix(pos){
 const {latitude:lat,longitude:lon,accuracy:acc,speed}=pos?.coords||{};
 const t=pos?.timestamp;
 if(![lat,lon,acc,t].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||acc<=0||acc>20)return null;
 return {lat,lon,acc,t,speed};
}
export function segment(a,b){
 if(!a||!b)return null;
 const seconds=(b.t-a.t)/1000;
 if(seconds<=0||seconds>25)return null;
 const meters=metersBetween(a,b),speed=meters/seconds;
 if(meters<Math.max(4,(a.acc+b.acc)*.65)||speed<2/3.6||speed>7.5)return null;
 if(Number.isFinite(b.speed)&&b.speed>=0&&(b.speed<.45||Math.abs(speed-b.speed)>3))return null;
 return {meters,seconds,kph:speed*3.6};
}
export function filterGpsStep(a,b){
 const part=segment(fix(a),fix(b));
 return part?part.meters/1000:null;
}
// Flat-ground bands approximated from pacompendium.com/walking and /running (2024).
export function activeCalories(kg,kph,seconds,kind){
 if(!(kg>0&&kg<=350)||!Number.isFinite(seconds)||seconds<=0||!Number.isFinite(kph)||kph<2)return 0;
 const walk=kph<3.2?2.3:kph<4?2.8:kph<4.5?3:kph<5.6?3.8:kph<6.4?4.8:kph<7.2?5.5:7;
 const run=kph<7?6.5:kph<7.8?7.8:kph<8.9?8.5:kph<10.5?9.3:kph<11.8?11:kph<13?11.8:kph<15?13:14.8;
 return ((kind==='Corrida'&&kph>=6.4?run:walk)-1)*kg*seconds/3600;
}
export function advance(s,pos){
 const b=fix(pos),a=s.anchor;
 if(!b)return {...s,anchor:null,breakPath:true,status:'Sinal impreciso · procurando GPS'};
 if(a&&b.t<=a.t)return s;
 const status='GPS ±'+Math.round(b.acc)+' m';
 if(!a||b.t-a.t>25000)return {...s,anchor:b,breakPath:true,status:status+' · aguardando movimento'};
 const part=segment(a,b);
 if(!part){
  const idle=Number.isFinite(b.speed)&&b.speed>=0&&b.speed<.45;
  return {...s,anchor:idle?b:a,breakPath:s.breakPath||idle,status:status+' · aguardando movimento'};
 }
 const {meters,seconds,kph}=part;
 const distance=s.distance+meters,moving=s.moving+seconds;
 const splits=s.splits;
 const boundary=(splits.length+1)*1000;
 const trace=s.trace;
 const lines=s.breakPath||!trace.length?[...trace,[[a.lat,a.lon],[b.lat,b.lon]]]:
  [...trace.slice(0,-1),[...trace[trace.length-1],[b.lat,b.lon]]];
 return {...s,anchor:b,distance,moving,status,trace:lines,breakPath:false,
  splits:distance>=boundary?[...splits,s.moving+seconds*(boundary-s.distance)/meters]:splits,
  energy:s.energy+activeCalories(s.weight,kph,seconds,s.kind)};
}
