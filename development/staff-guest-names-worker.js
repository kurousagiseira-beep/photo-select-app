// Append at the end of the deployed Worker. Names are returned only to authenticated staff.
const kissGuestStaffPrevious = clubkiss_line_worker_default.fetch;
clubkiss_line_worker_default.fetch = async function(req,env,ctx){
 const path=new URL(req.url).pathname;
 if(req.method!=="POST"||!["/photo/requests","/photo/notifications"].includes(path))return kissGuestStaffPrevious.call(this,req,env,ctx);
 let d;try{d=await req.clone().json()}catch{return kissGuestStaffPrevious.call(this,req,env,ctx)}
 const res=await kissGuestStaffPrevious.call(this,req,env,ctx);
 if(!res.ok||!env.STAFF_PIN||String(d.pin)!==String(env.STAFF_PIN)||d.action)return res;
 try{
 const body=await res.clone().json();
 const key=path==="/photo/requests"?"requests":"notifications";
 if(!Array.isArray(body[key]))return res;
 const items=body[key];
 const ids=[...new Set(items.filter(x=>key==="requests"||x.type==="写真指名").map(x=>String(x.id||"")).filter(Boolean))];
 const names=new Map();
 for(let i=0;i<ids.length;i+=50){
 const batch=ids.slice(i,i+50);
 const rows=await env.CUSTOMER_DB.prepare("SELECT c.first_request_id,c.guest_index,c.name FROM customers c JOIN customer_visits v ON v.customer_id=c.id AND v.visit_id=c.first_request_id WHERE v.cancelled=0 AND c.first_request_id IN ("+batch.map(()=>"?").join(",")+")").bind(...batch).all();
 for(const row of rows.results){const id=String(row.first_request_id);if(!names.has(id))names.set(id,[]);names.get(id)[row.guest_index]=row.name;}
 }
 body[key]=items.map(x=>{const n=names.get(String(x.id));return n&&(key==="requests"||x.type==="写真指名")?{...x,guestNames:Array.from({length:Math.min(20,Math.max(n.length,Number(x.partySize)||1))},(_,i)=>n[i]||"")}:x});
 const headers=new Headers(res.headers);headers.set("Cache-Control","no-store");headers.delete("Content-Length");return new Response(JSON.stringify(body),{status:res.status,headers});
 }catch(e){console.error("Staff guest name lookup failed");return res;}
};
