import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAviationCache} from '../web/aviation-cache.js';
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
test('cache deduplicates reads, serves stale immediately and notifies fresh data',async()=>{
 let time=100,calls=0,next=deferred();const cache=createAviationCache(()=>{calls++;return next.promise;},{now:()=>time,ttl:10});
 const a=cache.read('/aviation/portal'),b=cache.read('/aviation/portal');await Promise.resolve();assert.equal(calls,1);
 next.resolve({monthly:[1]});assert.deepEqual(await a,await b);
 time+=20;next=deferred();const updates=[];cache.subscribe('/aviation/portal',{isConnected:true},value=>updates.push(value));
 assert.deepEqual(await cache.read('/aviation/portal'),{monthly:[1]});assert.equal(calls,2);
 const pending=cache.refresh('/aviation/portal');next.resolve({monthly:[2]});await pending;
 assert.deepEqual(updates,[{monthly:[2]}]);assert.deepEqual(await cache.read('/aviation/portal'),{monthly:[2]});
});
test('cache keeps usable data on failure; logout blocks late writes and persisted restoration is owner scoped',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 let fail=false;const cache=createAviationCache(async()=>{if(fail)throw Error('offline');return {daily:[1]};},{owner:'a',storage});
 await cache.read('/aviation/portal');fail=true;await assert.rejects(cache.refresh('/aviation/portal'),/offline/);
 assert.deepEqual(await cache.read('/aviation/portal'),{daily:[1]});
 const pending=deferred(),restored=createAviationCache(()=>pending.promise,{owner:'a',storage});assert.deepEqual(await restored.read('/aviation/portal'),{daily:[1]});
 restored.clear();pending.resolve({daily:[2]});await Promise.resolve();await Promise.resolve();assert.equal(saved.size,0);
 const other=createAviationCache(async()=>({daily:[3]}),{owner:'b',storage});assert.deepEqual(await other.read('/aviation/portal'),{daily:[3]});
});
test('manual collection waits out an older read and then fetches the new snapshot',async()=>{
 let calls=0;const old=deferred();const cache=createAviationCache(()=>++calls===1?old.promise:Promise.resolve({daily:[2]}));
 const reading=cache.read('/aviation/portal');await Promise.resolve();const updated=cache.afterWrite('/aviation/portal');old.resolve({daily:[1]});await reading;
 assert.deepEqual(await updated,{daily:[2]});assert.equal(calls,2);
});
