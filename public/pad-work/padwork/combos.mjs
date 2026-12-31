// Authored combinations extend the short drills without mixing disciplines.
// HAND shorthand is internal; the queues always carry canonical tracker calls.
const hands={J:'JAB',C:'CROSS',H:'HOOK',R:'REAR HOOK',U:'LEAD UPPERCUT',V:'REAR UPPERCUT',B:'BODY',O:'OVERHAND',F:'LEAD BODY HOOK'}
const kicks={L:'REAR LOW KICK',l:'LEAD LOW KICK',D:'REAR BODY KICK',d:'LEAD BODY KICK',K:'REAR HIGH KICK',k:'LEAD HIGH KICK',S:'SWITCH KICK',T:'LEAD TEEP',t:'REAR TEEP',N:'REAR KNEE',n:'LEAD KNEE'}
const elbows={E:'REAR ELBOW',e:'LEAD ELBOW'}
const key={...hands,...kicks,...elbows,P:'SUPERMAN PUNCH',A:'SPINNING BACKFIST',Q:'QUESTION MARK KICK',X:'SPINNING BACK ELBOW'}
const longSets={
  boxing:['JCHC','JCHF','JBUC','JCVH','JCFV','UCHO','JCHBC','JJCHC','JCHVH','JBFCH','JCHVHC','JJCFVH','JCHBHO','JBFVHC'],
  kickboxing:['JCHL','JClC','TJCD','JCHN','JCDS','JCnD','JCHCK','TJCHL','JClCH','JCHVD','JJCHCD','TJCHCL','JClCHN','JCHCSK'],
  'muay-thai':['JCHN','JCeN','TCeE','JCHD','JCnE','JCEe','TJCHN','JCeEn','JCHCL','JCHCS','TJCHCD','JCHNeE','JCHCeN','JClCeE'],
  mma:['JCHL','JCHP','JCnE','JClC','JCHD','JCHA','JCHCL','TJCHN','JCHCe','JCHCQ','TJCHCD','JJCHCL','JClCeE','JCHCeX']
}
export const limits=Object.freeze({easy:3,normal:4,hard:6})
const decode=s=>Array.from(s,k=>key[k])
export function bank(disc,shortSets,tier){
  if(!Object.hasOwn(limits,tier)||!Object.hasOwn(longSets,disc))throw Error('Invalid combo options')
  const extra=disc==='boxing'?['JO','JCO','FC','JFH']:[]
  const all=[...shortSets,...extra.concat(longSets[disc]).map(decode)]
  return all.filter(s=>s.length>=2&&s.length<=limits[tier]).map(s=>s.slice())
}
function shuffle(a,random){
  for(let i=a.length-1;i>0;i--){const k=Math.floor(random()*(i+1));[a[i],a[k]]=[a[k],a[i]]}
  return a
}
// Rotate the lengths. A high difficulty must regularly reach both 5 and 6
// even when a short round has many blocks and counters.
export function schedule(sets,random=Math.random,avoid=-1){
  const buckets=new Map(),queue=[]
  sets.forEach((moves,id)=>{
    if(!buckets.has(moves.length))buckets.set(moves.length,[])
    buckets.get(moves.length).push(id)
  })
  for(const ids of buckets.values())shuffle(ids,random)
  const lengths=[...buckets.keys()].sort((a,b)=>b-a)
  while(queue.length<sets.length){
    for(const len of lengths){
      const ids=buckets.get(len)
      if(!ids.length)continue
      if(!queue.length&&ids.at(-1)===avoid&&ids.length>1)ids.unshift(ids.pop())
      queue.push(ids.pop())
    }
    shuffle(lengths,random)
  }
  return queue
}
export function take(sets,queue,remaining,windowFor,previous=-1){
  const fits=id=>sets[id].reduce((n,key)=>n+windowFor(key)+24,0)<=remaining
  const index=queue.findIndex(id=>id!==previous&&fits(id))
  if(index!==-1)return queue.splice(index,1)[0]
  // Near the bell use a short combination that still fits, without losing the
  // long sequence waiting at the head of the queue.
  const tail=sets.findIndex((_,id)=>id!==previous&&fits(id))
  return tail!==-1?tail:queue.length&&fits(queue[0])?queue.shift():-1
}
export function open(id,moves){
  if(moves.length<2)throw Error('Single strikes are scored separately')
  return {id,moves,step:0,results:[],settled:false}
}
export function mark(group,landed){
  if(group.settled||group.step>=group.moves.length)throw Error('Combo already resolved')
  group.results.push(!!landed)
  group.step++
  return group.moves[group.step]??null
}
export function close(group){
  if(!group||group.settled||!group.step)return null
  group.settled=true
  const total=group.moves.length,hits=group.results.filter(Boolean).length
  const credit = hits === total ? 1 : (hits > 0 ? 0.5 : 0)
  return {hits,total,credit,points:total*100*credit}
}
