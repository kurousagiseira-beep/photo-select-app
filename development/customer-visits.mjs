// Server-side integration helper. Never expose these records on public endpoints.
export function registerVisit(records, {customerId, visitId, time, castIds=[], firstVisit=false}) {
 if (!Array.isArray(records) || typeof customerId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(customerId) || typeof visitId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(visitId) || !Number.isFinite(time) || !Array.isArray(castIds) || castIds.some(x=>typeof x!=='string')) throw Error('Invalid visit');
 if(records.some(r=>r.customerId===customerId&&r.visitId===visitId)) return records;
 const existing=records.filter(r=>r.customerId===customerId&&!r.cancelled);
 if(firstVisit&&existing.length)throw Error('Customer already registered');
 if(!firstVisit&&(!existing.length||time<=Math.min(...existing.map(r=>r.time))))throw Error('Confirm original visit first');
 return [...records,{customerId,visitId,time,castIds:[...new Set(castIds)],firstVisit,cancelled:false}];
}
export function searchCustomers(customers, query) {
 const q=String(query||'').normalize('NFKC').trim().toLowerCase();
 if(!q)return [];
 return customers.filter(c=>typeof c.name==='string'&&c.name.normalize('NFKC').toLowerCase().includes(q)).slice(0,50).map(c=>({id:c.id,name:c.name}));
}
