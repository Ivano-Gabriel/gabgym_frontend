// Gross energy, 2024 Adult Compendium, conditioning exercise 02024/02056/02054/02050.
export const efforts=[
 {label:'Leve',met:2.8},
 {label:'Peso corporal',met:3},
 {label:'Moderado',met:3.5},
 {label:'Intenso',met:6}
];
export function sessionEnergy(weight,seconds,met=3.5){
 const kg=Number(weight);
 if(!Number.isFinite(seconds)||seconds<=0||!Number.isFinite(kg)||kg<=0||kg>350||!efforts.some(e=>e.met===met))return 0;
 return Math.round(met*kg*seconds/3600);
}
