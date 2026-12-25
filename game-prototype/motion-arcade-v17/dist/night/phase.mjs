export function tracker(){
 let samples=[],state=0,top=0,peak=0,start,bottom,rise,last,filtered,ready=0
 return (t,x)=>{
 if(!Number.isFinite(x)||t-last>450){samples=[];state=ready=0;filtered=null}
 last=t;if(!Number.isFinite(x))return
 let a=filtered=filtered==null?x:.55*x+.45*filtered
 samples.push([t,a]);if(samples.length>240)samples.shift();if(!state){if(a<150){ready=0;return}top=a;if(++ready>=5)state=1}
 else if(state===1){top=Math.max(a,top);if(top-a>6){state=2;start=samples.findLast(z=>z[1]>=top-1)?.[0]??t;bottom=t;peak=a}}
 else if(state===2){if(a<peak-1){peak=a;bottom=t}
 if(a-peak>6){if(top-peak<28){state=1;return}rise=samples.findLast(z=>z[1]<=peak+1)?.[0]??t;state=3}}
 else if(a<peak-2){state=2;bottom=t;peak=a}
 else if(a>=top-3){state=1;return [(bottom-start)/1000,Math.max(0,(rise-bottom)/1000-.05),(t-rise)/1000]}}
}
