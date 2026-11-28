import test from 'node:test';
import assert from 'node:assert/strict';
import {repeatRate} from './repeat-rate.mjs';
const t=Date.parse('2026-11-01T12:00:00Z'), d=86400000;
test('counts people once, excludes cancelled and anonymous, attributes initial casts',()=>{
 const rows=[{customerId:'a',time:t,firstVisit:true,castIds:['x','x','y']},{customerId:'b',time:t,firstVisit:true,castIds:['x']},{customerId:'a',time:t+d},{customerId:'a',time:t+2*d},{customerId:'b',time:t+d,cancelled:true},{customerId:'',time:t,firstVisit:true}];
 const r=repeatRate(rows,'2026-11',t+10*d);
 assert.equal(r.total,2);assert.equal(r.repeated,1);assert.equal(r.rate,50);assert.equal(r.casts.x.total,2);assert.equal(r.casts.y.rate,100);
});
test('same business day and late returns do not qualify',()=>{
 const rows=[{customerId:'a',time:t,firstVisit:true},{customerId:'a',time:t+3600000},{customerId:'a',time:t+91*d}];
 assert.equal(repeatRate(rows,'2026-11',t+100*d).rate,0);
});
