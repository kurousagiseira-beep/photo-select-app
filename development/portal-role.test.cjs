const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let source=fs.readFileSync(__dirname+'/../portal.html','utf8').split('<script type="module">')[1].split('</script>')[0].replace(/import .*? from '[^']+';/g,'');
const elements={};
const el=id=>elements[id]??={hidden:false,inert:false,textContent:'',href:'',attrs:{},removeAttribute(k){delete this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}};
let authCallback,readHook,auth={currentUser:null};
const snap=(exists,data)=>({exists:()=>exists,data:()=>data});
const context={document:{getElementById:el},window:{addEventListener(){}},location:{reload(){}},localStorage:{setItem(){}},sessionStorage:{removeItem(){}},initializeApp:()=>({}),getAuth:()=>auth,getFirestore:()=>({}),onAuthStateChanged:(_auth,cb)=>{authCallback=cb},doc:(_db,coll,id)=>({coll,id}),getDocFromServer:ref=>readHook(ref),signInWithEmailAndPassword:async()=>{},signOut:async()=>{},setPersistence:async()=>{},browserLocalPersistence:{}};
vm.runInNewContext(source,context);
const links=['photo','staff','receipt','notify','normalStock','premiumStock'];
const expected=(enabled)=>{for(const name of links){assert.equal(el(name+'Link').inert,!enabled.includes(name),name);assert.equal(el(name+'Link').attrs['aria-disabled'],enabled.includes(name)?undefined:'true',name)}};
const update=async u=>{auth.currentUser=u;return authCallback(u)};
const personal={uid:'personal-user',email:'staff-personal@example.invalid'};
(async()=>{
 await update(null);expected([]);assert.equal(el('serviceGrid').inert,true);assert.equal(el('shopGrid').inert,true);assert.equal(el('individualLogin').hidden,false);
 await update({uid:'admin',email:'kurousagiseira@gmail.com'});expected(links);assert.equal(el('receiptLink').href,'https://kurousagiseira-beep.github.io/club-kiss-last-order/');assert.equal(el('authStatus').textContent,'管理者：ログイン済み');
 await update({uid:'shared-staff',email:'kurousagiseira+staff@gmail.com'});expected(links);assert.equal(el('receiptLink').href,'https://kurousagiseira-beep.github.io/club-kiss-last-order/');
 readHook=async ref=>snap(true,ref.coll==='club_kiss_staff_accounts'?{active:true}:{enabled:true});
 await update(personal);expected(['photo','receipt','premiumStock']);assert.equal(el('serviceGrid').inert,false);assert.equal(el('shopGrid').inert,false);assert.ok(el('receiptLink').href.endsWith('/private-staff-v3/staff.html'));assert.equal(el('authStatus').textContent,'個別スタッフ：ログイン済み');assert.equal(el('receiptHint').hidden,false);assert.equal(el('notifyHint').hidden,false);
 readHook=async ref=>snap(true,ref.coll==='club_kiss_staff_accounts'?{active:false}:{enabled:true});
 await update(personal);expected([]);assert.equal(el('serviceGrid').inert,true);assert.equal(el('receiptLink').href,'https://kurousagiseira-beep.github.io/club-kiss-last-order/');
 readHook=async ref=>snap(true,ref.coll==='club_kiss_staff_accounts'?{active:true}:{enabled:false});
 await update(personal);expected([]);
 readHook=async()=>{throw Error('offline')};await update(personal);expected([]);
 let release;const deferred=new Promise(ok=>release=ok);readHook=async ref=>{await deferred;return snap(true,ref.coll==='club_kiss_staff_accounts'?{active:true}:{enabled:true})};
 const pending=update(personal);expected([]);await update(null);release();await pending;expected([]);assert.equal(el('authStatus').textContent,'ログインしてください');
 readHook=async ref=>snap(true,ref.coll==='club_kiss_staff_accounts'?{active:true}:{enabled:true});
 await update(personal);expected(['photo','receipt','premiumStock']);await update({uid:'admin',email:'kurousagiseira@gmail.com'});expected(links);assert.equal(el('receiptLink').href,'https://kurousagiseira-beep.github.io/club-kiss-last-order/');assert.equal(el('notifyHint').hidden,true);
 console.log('PASS: login/role routing (guest, admin, shared staff, active individual, inactive, disabled, offline, stale callback, account switching)');
})().catch(e=>{console.error(e);process.exitCode=1})
