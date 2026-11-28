// Append once after the deployed customer worker bundle.
// D1 stores only session hashes; the existing admin key remains a Worker secret.
const kissSessionPrevious = clubkiss_line_worker_default.fetch;
clubkiss_line_worker_default.fetch = async function(req,env,ctx){
 const path=new URL(req.url).pathname;
 if(path!=="/photo/customer-session" && path!=="/photo/customer-admin")return kissSessionPrevious.call(this,req,env,ctx);
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"https://kurousagiseira-beep.github.io","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization"};
 const reply=(d,status=200)=>new Response(JSON.stringify(d),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const key=env.CUSTOMER_ADMIN_TOKEN;
 if(!key||key.length<32)return reply({error:"Unauthorized"},401);
 const auth=req.headers.get("Authorization")||"";
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
 const db=env.CUSTOMER_DB, now=Date.now();
 try{
 if(path==="/photo/customer-admin" && !auth.startsWith("Bearer ks_"))return kissSessionPrevious.call(this,req,env,ctx);
 await db.prepare("CREATE TABLE IF NOT EXISTS customer_sessions (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL, key_hash TEXT NOT NULL)").run();
 if(path==="/photo/customer-session" && auth==="Bearer "+key){
 const d=await req.json();if(d.action!=="login")return reply({error:"Invalid action"},400);
 const token="ks_"+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
 const expires=now+30*86400000;
 await db.batch([db.prepare("DELETE FROM customer_sessions WHERE expires<=? OR key_hash<>?").bind(now,await hash(key)),db.prepare("INSERT INTO customer_sessions VALUES (?,?,?)").bind(await hash(token),expires,await hash(key))]);
 return reply({ok:true,token,expires});
 }
 if(!/^Bearer ks_[0-9a-f]{64}$/.test(auth))return reply({error:"Unauthorized"},401);
 const h=await hash(auth.slice(7));
 const session=await db.prepare("SELECT expires FROM customer_sessions WHERE hash=? AND expires>? AND key_hash=?").bind(h,now,await hash(key)).first();
 if(!session)return reply({error:"Unauthorized"},401);
 if(path==="/photo/customer-session"){
 const d=await req.json();if(d.action==="logout"){await db.prepare("DELETE FROM customer_sessions WHERE hash=?").bind(h).run();return reply({ok:true});}
 if(d.action==="check")return reply({ok:true,expires:session.expires});
 return reply({error:"Invalid action"},400);
 }
 const forwarded=new Headers(req.headers);forwarded.set("Authorization","Bearer "+key);
 return kissSessionPrevious.call(this,new Request(req,{headers:forwarded}),env,ctx);
 }catch{return reply({error:"Session operation failed"},500);}
};
