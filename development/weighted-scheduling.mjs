// Allocate integer minutes within one visit; priority slots are single-cast.
export function weightedDurations(groups, limit=60){
 if(!Number.isInteger(limit)||limit<1||!groups.length||groups.length>limit)throw Error("Invalid schedule");
 for(const g of groups)if(!Array.isArray(g.ids)||g.ids.length<1||g.ids.length>2||(g.priority&&g.ids.length!==1))throw Error("Invalid group");
 const weights=groups.map(g=>g.priority?2:1), sum=weights.reduce((a,b)=>a+b,0);
 const remaining=limit-groups.length;
 const raw=weights.map(w=>remaining*w/sum);
 const durations=raw.map(v=>1+Math.floor(v));
 let left=limit-durations.reduce((a,b)=>a+b,0);
 const order=raw.map((v,i)=>({i,f:v-Math.floor(v),priority:!!groups[i].priority})).sort((a,b)=>b.f-a.f||Number(b.priority)-Number(a.priority)||a.i-b.i);
 for(let i=0;i<left;i++)durations[order[i].i]++;
 return groups.map((g,i)=>({...g,duration:durations[i]}));
}
