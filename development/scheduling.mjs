// Pure scheduling helper. Times are absolute epoch minutes.
export function allocate(groups, earliest, existing, limit=60) {
 const busy=existing.filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>x.start);
 const total=groups.reduce((n,g)=>n+g.duration,0);
 if(total>limit) return null;
 for(let base=earliest;base<=earliest+180;base++){
  let cursor=base;const result=[];
  for(const g of groups){
   if(!Number.isInteger(g.duration)||g.duration<1||!g.ids.length||g.ids.length>2||new Set(g.ids).size!==g.ids.length)throw Error("Invalid group");
   const end=cursor+g.duration;
   if(busy.some(b=>g.ids.includes(b.id)&&cursor<b.end&&end>b.start))break;
   result.push({ids:g.ids,start:cursor,end});cursor=end;
  }
  if(result.length===groups.length)return result;
 }
 return null;
}
export function businessDay(time){return new Date(time+4*3600000).toISOString().slice(0,10)}
export function conversion(visits){
 const stats=new Map();
 for(const v of visits){
  if(v.cancelled)continue;
  for(const id of new Set(v.completedCastIds||[])){
   const s=stats.get(id)||{served:0,confirmed:0,send:0,drink:0};
   s.served++;
   if(v.confirmed){s.confirmed++;if((v.sendIds||[]).includes(id))s.send++;if((v.drinkIds||[]).includes(id))s.drink++}
   stats.set(id,s);
  }
 }
 return [...stats].map(([id,s])=>({id,...s,sendRate:s.confirmed?s.send/s.confirmed:null,drinkRate:s.confirmed?s.drink/s.confirmed:null}));
}
