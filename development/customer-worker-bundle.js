// Append after the existing customer-health wrapper.
const kissCustomerPreviousFetch = clubkiss_line_worker_default.fetch;
clubkiss_line_worker_default.fetch = async function(req, env, ctx) {
  const path = new URL(req.url).pathname;
  if (path === "/photo/casts" && req.method === "GET") {
    const res = await kissCustomerPreviousFetch.call(this, req, env, ctx);
    if (!res.ok) return res;
    const data = await res.json();
    return photoResponse({...data, guestNamesEnabled: true});
  }
  if (path !== "/photo/submit" || req.method !== "POST")
    return kissCustomerPreviousFetch.call(this, req, env, ctx);
  let data;
  try { data = await req.clone().json(); } catch {
    return kissCustomerPreviousFetch.call(this, req, env, ctx);
  }
  const names = Array.isArray(data.guestNames) ? data.guestNames.slice(0,20).map(n => typeof n === "string" ? n.trim().slice(0,40) : "") : [];
  const clean = {...data}; delete clean.guestNames;
  const res = await kissCustomerPreviousFetch.call(this, new Request(req,{body:JSON.stringify(clean)}), env, ctx);
  if (!res.ok || !names.some(Boolean)) return res;
  const result = await res.clone().json();
  if (!result.ok || !result.id) return res;
  try {
    const now = Date.now(), day = new Date(now+9*3600000-18*3600000).toISOString().slice(0,10), statements = [];
    for (let i=0;i<Math.min(names.length,Number(data.partySize)||1);i++) {
      if (!names[i]) continue;
      const id = crypto.randomUUID();
      statements.push(env.CUSTOMER_DB.prepare("INSERT INTO customers (id,name,first_request_id,guest_index,created_at) VALUES (?,?,?,?,?)").bind(id,names[i],String(result.id),i,now));
      statements.push(env.CUSTOMER_DB.prepare("INSERT INTO customer_visits (customer_id,visit_id,business_day,time,first_visit,cast_ids,cancelled) VALUES (?,?,?,?,?,?,0)").bind(id,String(result.id),day,now,1,JSON.stringify(Array.isArray(data.guestSelections?.[i])?data.guestSelections[i].map(String):[])));
    }
    if (statements.length) await env.CUSTOMER_DB.batch(statements);
  } catch (e) {
    console.error("Customer registration failed");
    return photoResponse({...result, customerSaved:false});
  }
  return photoResponse({...result, customerSaved:true});
};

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
 const rows=await db.prepare("SELECT v.visit_id,v.business_day,v.time,v.first_visit,v.cast_ids,v.cancelled,(SELECT cast_name FROM customer_outcomes o WHERE o.customer_id=v.customer_id AND o.visit_id=v.visit_id AND o.kind='send') AS send_cast,(SELECT cast_name FROM customer_outcomes o WHERE o.customer_id=v.customer_id AND o.visit_id=v.visit_id AND o.kind='drink') AS drink_cast FROM customer_visits v WHERE v.customer_id=? ORDER BY time DESC LIMIT 100").bind(String(d.id)).all();
 return reply({ok:true,visits:rows.results});
 }
 if(d.action==="rename"){
 const name=String(d.name||"").trim().slice(0,40);if(!name)return reply({error:"Name required"},400);
 await db.prepare("UPDATE customers SET name=? WHERE id=?").bind(name,String(d.id)).run();return reply({ok:true});
 }
 if(d.action==="delete"){
 await db.batch([db.prepare("DELETE FROM customer_visits WHERE customer_id=?").bind(String(d.id)),db.prepare("DELETE FROM customers WHERE id=?").bind(String(d.id))]);return reply({ok:true});
 }
 if(d.action==="revisit"){
 const id=String(d.id||"");
 const customer=await db.prepare("SELECT id FROM customers WHERE id=?").bind(id).first();
 if(!customer)return reply({error:"Customer not found"},404);
 const now=Date.now();
 const day=new Date(now+9*3600000-18*3600000).toISOString().slice(0,10);
 const result=await db.prepare("INSERT INTO customer_visits (customer_id,visit_id,business_day,time,first_visit,cast_ids,cancelled) VALUES (?,?,?,?,0,'[]',0) ON CONFLICT(customer_id,business_day) DO NOTHING").bind(id,crypto.randomUUID(),day,now).run();
 return reply({ok:true,added:result.meta.changes===1});
 }
 if(d.action==="rates"){
 const rows=await db.prepare("SELECT j.value AS cast_id,COUNT(DISTINCT v.customer_id) AS total,COUNT(DISTINCT CASE WHEN EXISTS (SELECT 1 FROM customer_visits r WHERE r.customer_id=v.customer_id AND r.cancelled=0 AND r.business_day>v.business_day) THEN v.customer_id END) AS repeated FROM customer_visits v,json_each(v.cast_ids) j WHERE v.first_visit=1 AND v.cancelled=0 GROUP BY j.value").all();
 return reply({ok:true,rates:rows.results});
 }
 if(d.action==="outcome"){
 const kind=String(d.kind), cast=String(d.cast||"").trim().slice(0,80);
 if(!["send","drink"].includes(kind)||!cast)return reply({error:"Invalid outcome"},400);
 const result=await db.prepare("INSERT INTO customer_outcomes(customer_id,visit_id,kind,cast_name) SELECT customer_id,visit_id,?,? FROM customer_visits WHERE customer_id=? AND visit_id=? AND cancelled=0 ON CONFLICT(customer_id,visit_id,kind) DO UPDATE SET cast_name=excluded.cast_name").bind(kind,cast,String(d.id),String(d.visit_id)).run();
 return reply({ok:true,added:result.meta.changes>0});
 }
 return reply({error:"Unknown action"},400);
 }catch(e){return reply({error:"Database operation failed"},500);}
};

// Synchronize successful cancellation with customer visit history.
const kissCustomerCancelPrevious = clubkiss_line_worker_default.fetch;
clubkiss_line_worker_default.fetch = async function(req,env,ctx){
 if(new URL(req.url).pathname!=="/photo/status"||req.method!=="POST")return kissCustomerCancelPrevious.call(this,req,env,ctx);
 let d;try{d=await req.clone().json()}catch{return kissCustomerCancelPrevious.call(this,req,env,ctx)}
 const res=await kissCustomerCancelPrevious.call(this,req,env,ctx);
 if(res.ok&&d.status==="cancel"&&d.id){
 const result=await res.clone().json();
 if(result.ok===true){try{await env.CUSTOMER_DB.prepare("UPDATE customer_visits SET cancelled=1 WHERE visit_id=?").bind(String(d.id)).run()}catch{return photoResponse({...result,customerSync:false})}}
 }
 return res;
};
