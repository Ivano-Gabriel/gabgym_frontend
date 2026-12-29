import { filterGpsStep,advance,activeCalories } from './gpsTracking';
const at=(lat,long,accuracy,timestamp)=>({coords:{latitude:lat,longitude:long,accuracy},timestamp});
test('ignora deriva de GPS parado dentro de zona de precisão',()=>{
 const prev=at(-9.65,-35.70,9,1000);
 expect(filterGpsStep(prev,at(-9.65001,-35.700005,9,6000))).toBe(null);
});
test('ignora saltos implausíveis, coordenadas sem precisão e duplicatas',()=>{
 const prev=at(-9.65,-35.70,6,1000);
 expect(filterGpsStep(prev,at(-9.64,-35.70,6,3000))).toBe(null);
 expect(filterGpsStep(prev,at(-9.649, -35.70,150,5000))).toBe(null);
 expect(filterGpsStep(prev,at(-9.649,-35.70,5,1000))).toBe(null);
});
test('aceita deslocamento real com precisão boa e velocidade plausível',()=>{
 const prev=at(-9.65,-35.70,5,1000);
 const d=filterGpsStep(prev,at(-9.6495,-35.70,5,11000));
 expect(d).toBeGreaterThan(0.05);expect(d).toBeLessThan(0.07);
});
const gps=(meters,t,speed=null,accuracy=3)=>({coords:{latitude:meters/111195,longitude:0,accuracy,speed},timestamp:t*1000});
const initial={weight:70,kind:'Caminhada',moving:0,distance:0,energy:0,trace:[],splits:[]};
test('40 metros a 5 km/h, seguidos de uma parada, não contam tempo ocioso',()=>{
 let s=advance(initial,gps(0,0));
 for(let i=1;i<=8;i++)s=advance(s,gps(i*5,i*3.6,1.39));
 expect(s.moving).toBeCloseTo(28.8);
 expect(s.distance).toBeCloseTo(40);
 expect(Math.round(s.energy)).toBe(2);
 for(let i=30;i<130;i++)s=advance(s,gps(40+i%3,i,0));
 expect(s.moving).toBeCloseTo(28.8);
 expect(s.energy).toBeCloseTo(1.568);
});
test('não liga trechos separados por perda de sinal, pausa ou GPS de baixa precisão',()=>{
 let s=advance(initial,gps(0,0));
 for(const p of [gps(10,6),gps(950,7,0,100),gps(999,9),gps(1100,45),gps(1110,51)])s=advance(s,p);
 expect(s.trace).toHaveLength(2);
 expect(s.distance).toBeCloseTo(20);
 s=advance({...s,anchor:null},gps(1200,52));
 expect(s.distance).toBeCloseTo(20);
});
test('divide parciais no cruzamento de 1 km sem arredondar trechos',()=>{
 let s=advance({...initial,kind:'Corrida'},gps(0,0));
 for(let i=1;i<=150;i++)s=advance(s,gps(i*14,i*5,2.8));
 expect(s.splits).toHaveLength(2);
 expect(s.splits[0]).toBeCloseTo(1000/2.8);
 expect(s.splits[1]).toBeCloseTo(2000/2.8);
 expect(s.energy).toBeCloseTo(8.3*70*750/3600);
});
test('sem peso ou sem movimento não inventa calorias',()=>{
 for(const val of [undefined,0,-20,Infinity])expect(activeCalories(val,10,3600,'Corrida')).toBe(0);
 expect(activeCalories(70,1,3600,'Caminhada')).toBe(0);
});
