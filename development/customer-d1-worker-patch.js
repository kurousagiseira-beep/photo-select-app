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
