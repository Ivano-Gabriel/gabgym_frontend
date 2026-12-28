import {restingBase} from './nutrition';
/** Metas educativas calculadas quando o perfil está completo. */
const factors={sedentary:1.2,light:1.375,moderate:1.55,very_active:1.725};
export function suggestDailyGoals(p){
 if(!p||!['male','female'].includes(p.gender)||!Object.prototype.hasOwnProperty.call(factors,p.activityLevel))return null;
 const base=restingBase(p),w=Number(p.weight);
 if(base===null)return null;
 if(!['lose-fat','gain-muscle','maintain-weight'].includes(p.objective))return null;
 const maintenance=base*factors[p.activityLevel];
 const calories=Math.round(maintenance+(p.objective==='lose-fat'?-350:p.objective==='gain-muscle'?200:0));
 const protein=Math.round(w*1.6),fat=Math.round(w*.75),carbs=Math.round((calories-protein*4-fat*9)/4);
 if(calories<1200||calories>7000||carbs<0)return null;
 return {resting:Math.round(base),maintenance:Math.round(maintenance),calories,protein,carbs,fat,water:Math.min(4000,Math.round(w*30/50)*50)};
}
export function goalOrEstimate(custom,estimate,min=1,max=10000){
 const n=Number(custom);
 return custom!==''&&custom!=null&&Number.isFinite(n)&&n>=min&&n<=max?n:
    Number.isFinite(estimate)&&estimate>=min&&estimate<=max?estimate:null;
}
