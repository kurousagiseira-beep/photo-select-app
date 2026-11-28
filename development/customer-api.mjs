import {repeatRate} from './repeat-rate.mjs';
import {registerVisit} from './customer-visits.mjs';
import {normalizeGuestNames} from './guest-names.mjs';
// Draft: requires transactional storage and integration with confirmed submissions.
// Store interface must implement atomic createInitial, registerRepeat, search, visits.
export async function recordInitialCustomers(store,item,rawNames){
 const names=normalizeGuestNames(rawNames,item.partySize);
 return store.createInitial(item.id,names.map((name,i)=>({name,customerId:crypto.randomUUID(),visitId:item.id,time:item.time,firstVisit:true,castIds:(item.guestSelections?.[i]||[]).map(String)})).filter(x=>x.name));
}
export async function customerApi(req,env,store,respond){
 const path=new URL(req.url).pathname;
 if(!['/photo/customers/search','/photo/customers/repeat','/photo/customers/stats'].includes(path))return null;
 if(req.method!=='POST')return respond({error:'Method not allowed'},405);
 let data;try{data=await req.json()}catch{return respond({error:'Invalid request'},400)}
 if(!env.STAFF_PIN||typeof data.pin!=='string'||data.pin!==env.STAFF_PIN)return respond({error:'Unauthorized'},401);
 if(path.endsWith('/search'))return respond({customers:await store.search(String(data.query||'').slice(0,40))});
 if(path.endsWith('/repeat')){
 if(typeof data.customerId!=='string'||! /^[a-zA-Z0-9_-]{1,128}$/.test(data.customerId))return respond({error:'Invalid customer'},400);
 await store.registerRepeat(data.customerId,Date.now(),registerVisit);
 return respond({ok:true});
 }
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(data.month))return respond({error:'Invalid month'},400);
 return respond(repeatRate(await store.visits(),data.month));
}
