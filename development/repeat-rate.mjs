// Pure aggregation; no automatic matching by nickname.
// Each person has a staff-confirmed opaque customer ID.
// visits: {customerId, time, firstVisit, castIds, cancelled}
export function repeatRate(visits, month, now = Date.now()) {
 if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("Invalid month");
 const window = 90 * 86400000;
 const rows = visits.filter(v => !v.cancelled && typeof v.customerId === "string" && v.customerId && Number.isFinite(v.time) && v.time <= now).sort((a,b)=>a.time-b.time);
 const first = new Map();
 for (const v of rows) if (!first.has(v.customerId)) first.set(v.customerId,v);
 const cohort = [...first.values()].filter(v=>v.firstVisit === true && new Date(v.time+9*3600000).toISOString().slice(0,7)===month);
 const result = {total:0, repeated:0, pending:0, rate:null, casts:Object.create(null)};
 for(const v of cohort){
   const repeated=rows.some(r=>r.customerId===v.customerId && r.time>v.time && r.time<=v.time+window && new Date(r.time+9*3600000-18*3600000).toISOString().slice(0,10)!==new Date(v.time+9*3600000-18*3600000).toISOString().slice(0,10));
   const pending=now<v.time+window;
   const targets=[result,...[...new Set(v.castIds||[])].map(id=>result.casts[id]??={total:0,repeated:0,pending:0,rate:null})];
   for(const t of targets){t.total++;if(repeated)t.repeated++;if(pending)t.pending++;}
 }
 for(const t of [result,...Object.values(result.casts)])t.rate=t.total?Math.round(t.repeated/t.total*1000)/10:null;
 return result;
}
