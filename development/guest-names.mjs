// Integration helper; not a deployed endpoint. Call only after validating the visit.
export function normalizeGuestNames(value, partySize) {
 if (!Number.isInteger(partySize)||partySize<1||partySize>20) throw new Error("Invalid party size");
 if(value==null)return Array(partySize).fill("");
 if(!Array.isArray(value)||value.length!==partySize||value.some(x=>typeof x!=="string"))throw new Error("Invalid names");
 return value.map(x=>Array.from(x.trim().replace(/[\u0000-\u001f\u007f]/g,"")).slice(0,40).join(""));
}
function key(id){if(typeof id!=="string"||! /^[a-zA-Z0-9_-]{1,128}$/.test(id))throw new Error("Invalid visit");return "photo:private:guest-names:"+id}
export async function saveGuestNames(env,id,names,partySize){
 const clean=normalizeGuestNames(names,partySize);
 await env.KISS_DATA.put(key(id),JSON.stringify(clean),{expirationTtl:90*86400});
}
export async function readGuestNames(env,id,pin){
 if(!env.STAFF_PIN||typeof pin!=="string"||pin!==env.STAFF_PIN)throw new Error("Unauthorized");
 return await env.KISS_DATA.get(key(id),"json")||[];
}
export async function deleteGuestNames(env,id,pin){
 if(!env.STAFF_PIN||typeof pin!=="string"||pin!==env.STAFF_PIN)throw new Error("Unauthorized");
 await env.KISS_DATA.delete(key(id));
}
