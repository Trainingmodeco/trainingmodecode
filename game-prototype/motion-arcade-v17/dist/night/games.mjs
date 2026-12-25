import {rank} from './rank.mjs'
export const games={
 tempo:['Tempo Challenge',6,'Match all three phases for six reps. Chain precise reps for bonus points.'],
 practice:['Practice',0,'Move at your pace. Check depth and phase times. End whenever you like.'],
 rush:['Rep Rush',0,'Count as many complete reps as you can in 30 active seconds. Each earns 100 points.'],
 survival:['Survival',12,'Last 12 reps. Each missed tempo costs one of three lives. Partial reps are excluded.'],
 circuit:['Circuit',9,'Three reps per movement. Start with your choice and recalibrate at each switch.'],
 boss:['Boss Battle',8,'Beat the 600 HP boss in eight reps. Deal 100 damage on tempo or 40 off tempo.']
}
export const free=g=>g==='practice'||g==='rush'
export function status(g,reps){
 const n=reps.length,r=rank(reps),limit=games[g][1],miss=n-r.hits
 const hp=Math.max(0,600-r.hits*100-miss*40),lives=Math.max(0,3-miss)
 const done=!!limit&&n>=limit||g==='survival'&&!lives||g==='boss'&&!hp
 const failed=g==='survival'&&!lives||g==='boss'&&done&&hp>0
 const grade=free(g)||!n?'—':['D','C','B','A','S','SS','SSS'][Math.floor(6*r.hits/n)]
 const points=g==='rush'?100*n:g==='practice'?0:r.points
 return {...r,n,points,grade,hp,lives,done,failed,limit}
}
export function rotate(first,i){
 const order=['SQUAT','LUNGE','PUSHUP']
 return order[(order.indexOf(first)+Math.floor(i/3))%3]
}
