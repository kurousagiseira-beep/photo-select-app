// Replace the existing makePhotoSchedule function, not append a second declaration.
function makePhotoSchedule(item, casts, previous, sales = {}, rankOrder = []) {
 const midnight=t=>Math.floor((t+9*3600000)/86400000)*86400000-9*3600000;
 const base=midnight(item.time), chosen=new Set((item.ids||[]).map(String));
 const active=casts.filter(c=>c.active!==false&&c.attending!==false&&String(c.name||"").trim());
 const others=active.filter(c=>!chosen.has(String(c.id))).sort((a,b)=>{
 const ai=rankOrder.indexOf(String(a.id)),bi=rankOrder.indexOf(String(b.id));
 if(ai>=0&&bi>=0)return bi-ai;
 if(ai>=0)return 1;if(bi>=0)return -1;
 return (Number(sales[a.id])||0)-(Number(sales[b.id])||0);
 });
 // 1 guest: solo / one round. 2+ guests: pairs / two identical rounds.
 const rounds=Number(item.partySize)>1?2:1, maxGroup=rounds===2?2:1;
 const priority=active.filter(c=>chosen.has(String(c.id)));
 const makeGroups=list=>{
  const ordered=list.slice();
  // Within each category, when a singleton is unavoidable, prefer Rosa.
  // Do not move a photo-selected cast to the non-selected category.
  if(maxGroup===2&&ordered.length%2===1){
   const index=ordered.findIndex(c=>/ローザ|\brosa\b|\broza\b/i.test(String(c.name).normalize('NFKC')));
   if(index>=0)ordered.push(ordered.splice(index,1)[0]);
  }
  const result=[];
  for(let i=0;i<ordered.length;i+=maxGroup)result.push(ordered.slice(i,i+maxGroup));
  return result;
 };
 const firstRound=[...makeGroups(others),...makeGroups(priority)];
 const roundLimit=Math.floor(60/rounds);
 if(!firstRound.length||firstRound.length>roundLimit)return [];
 // Allocate once per round, then repeat the exact same groups and durations.
 const weights=firstRound.map(g=>g.some(c=>chosen.has(String(c.id)))?2:1);
 const sum=weights.reduce((a,b)=>a+b,0);
 const limit=Math.min(roundLimit,sum*(rounds===2?10:15));
 const raw=weights.map(w=>(limit-firstRound.length)*w/sum);
 const durations=raw.map(v=>1+Math.floor(v));
 const order=raw.map((v,i)=>({i,f:v-Math.floor(v)})).sort((a,b)=>b.f-a.f||weights[b.i]-weights[a.i]||a.i-b.i);
 for(let i=0,left=limit-durations.reduce((a,b)=>a+b,0);i<left;i++)durations[order[i].i]++;
 const slots=[];
 let offset=0;
 for(let round=0;round<rounds;round++)for(let i=0;i<firstRound.length;i++){
  const end=offset+durations[i];
  slots.push({g:firstRound[i],start:offset,end});offset=end;
 }
 const busy=[];
 for(const r of previous||[]){
 if(r.status==="cancel"||r.id===item.id||!Number.isFinite(r.time))continue;
 const delta=(midnight(r.time)-base)/60000;
 for(const x of r.schedule||[]){
 const s=Number(x.startMinute)+delta,e=Number(x.endMinute)+delta;
 if(Number.isFinite(s)&&Number.isFinite(e)&&e>s)busy.push({name:x.name,s,e});
 }}
 let start=Math.ceil((item.time-base)/60000)+3;
 for(let i=0;i<=busy.length*slots.length;i++){
 let next=start;
 for(const slot of slots)for(const b of busy)
 if(slot.g.some(c=>c.name===b.name)&&start+slot.start<b.e&&start+slot.end>b.s)next=Math.max(next,b.e-slot.start);
 if(next===start)return slots.flatMap(slot=>slot.g.map(c=>({name:c.name,start:photoClock(start+slot.start),end:photoClock(start+slot.end),startMinute:start+slot.start,endMinute:start+slot.end,priority:chosen.has(String(c.id)),duration:slot.end-slot.start})));
 start=next;
 }
 return [];
}
