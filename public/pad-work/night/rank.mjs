export function rank(reps){
 let streak=0,best=0,points=0,hits=0
 for(const hit of reps){
   streak=hit?streak+1:0
   best=Math.max(best,streak)
   if(hit) hits++
   points+=100+(hit?50+10*(streak-1):0)
 }
 return {points,best,streak,hits,grade:['D','C','B','A','S','SS','SSS'][hits]}
}
