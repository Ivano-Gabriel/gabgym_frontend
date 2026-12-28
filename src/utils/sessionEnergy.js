// Estimativa bruta de sessão leve a moderada, Compendium 2024, 02030 e 02054.
export function sessionEnergy(weight,seconds){
 return seconds>0&&Number.isFinite(seconds)&&weight>0&&weight<=350?Math.round(3.5*weight*seconds/3600):0;
}
