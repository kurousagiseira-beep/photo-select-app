// Draft admin API; append after customer registration adapter.
// Configure CUSTOMER_ADMIN_TOKEN as a separate high-entropy Worker secret.
const kissCustomerAdminPrevious = clubkiss_line_worker_default.fetch;
clubkiss_line_worker_default.fetch = async function(req,env,ctx) {
 const path = new URL(req.url).pathname;
 if(path !== "/photo/customer-admin") return kissCustomerAdminPrevious.call(this,req,env,ctx);
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"https://kurousagiseira-beep.github.io","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization"}});
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers:reply({}).headers});
 if(req.method!=="POST") return reply({error:"Method not allowed"},405);
 if(!env.CUSTOMER_ADMIN_TOKEN || env.CUSTOMER_ADMIN_TOKEN.length<32 || req.headers.get("Authorization")!=="Bearer "+env.CUSTOMER_ADMIN_TOKEN) return reply({error:"Unauthorized"},401);
 try {
 const d=await req.json(), db=env.CUSTOMER_DB;
 if(d.action==="list"){
 const q=String(d.query||"").trim().slice(0,40);
 const rows=await db.prepare("SELECT c.id,c.name,c.created_at,COUNT(v.visit_id) AS visits,MAX(v.time) AS last_visit FROM customers c LEFT JOIN customer_visits v ON v.customer_id=c.id AND v.cancelled=0 WHERE instr(c.name,?)>0 OR ?='' GROUP BY c.id ORDER BY last_visit DESC LIMIT 100").bind(q,q).all();
 return reply({ok:true,customers:rows.results});
 }
 if(d.action==="history"){
 const rows=await db.prepare("SELECT visit_id,business_day,time,first_visit,cast_ids,cancelled FROM customer_visits WHERE customer_id=? ORDER BY time DESC LIMIT 100").bind(String(d.id)).all();
 return reply({ok:true,visits:rows.results});
 }
 if(d.action==="rename"){
 const name=String(d.name||"").trim().slice(0,40);if(!name)return reply({error:"Name required"},400);
 await db.prepare("UPDATE customers SET name=? WHERE id=?").bind(name,String(d.id)).run();return reply({ok:true});
 }
 if(d.action==="delete"){
 await db.batch([db.prepare("DELETE FROM customer_visits WHERE customer_id=?").bind(String(d.id)),db.prepare("DELETE FROM customers WHERE id=?").bind(String(d.id))]);return reply({ok:true});
 }
 return reply({error:"Unknown action"},400);
 }catch(e){return reply({error:"Database operation failed"},500);}
};
