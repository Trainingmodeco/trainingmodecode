export const PHASES=['LOWER','HOLD','LIFT']
export const COLORS=['#b274ff','#ffb330','#47ecff']
export const LEVELS=[
 {pattern:[[2,0,2]],tolerance:.85,description:'Steady rhythm'},
 {pattern:[[3,1,1],[2,1,2],[3,0,2]],tolerance:.6,description:'Alternating tempos'},
 {pattern:[[4,1,1],[2,2,1],[3,0,1],[3,2,1],[2,0,1],[4,0,2]],tolerance:.42,description:'Variable tempo challenge'}
]
export function tempoFor(level,rep){
 const {pattern}=LEVELS[level]
 return pattern[rep%pattern.length]
}
export function phaseAt(plan,elapsed){
 let start=0
 for(let k=0;k<plan.length;k++){
  const end=start+plan[k]
  if(plan[k]>0&&elapsed<end)return {k,remaining:end-elapsed,progress:Math.max(0,(elapsed-start)/plan[k]),done:false}
  start=end
 }
 return {k:2,remaining:0,progress:1,done:true}
}
export function compareTempo(actual,plan,level,tolerance=LEVELS[level].tolerance){
 return plan.map((target,k)=>{
  const value=actual[k],delta=value-target
  return {target,value,delta,ok:Number.isFinite(value)&&value>=0&&Math.abs(delta)<=tolerance}
 })
}
