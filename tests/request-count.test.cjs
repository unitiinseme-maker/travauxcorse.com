const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createRequestCounter}=require('../lib/callback-count');
const uuid=n=>String(n).padStart(8,'0')+'-1234-4234-8234-123456789abc';
const detail=(date,n)=>'requests/'+date+'/'+uuid(n)+'.json';
const callback=(date,n)=>'requests/callbacks/'+date+'/'+uuid(n)+'.json';
const now=new Date('2026-12-29T11:00:00Z');
test('Counts independently stored callback and detailed records, with inclusive UTC dates, pagination and deduplication', async()=>{
  const a=callback('2026-12-29',1);
  let calls=0;
  const count=createRequestCounter({configured:()=>true,listBlobs:async({prefix,cursor})=>{
    calls++;assert.equal(prefix,'requests/');
    const paths=cursor?[a,detail('2026-12-23',3),detail('2026-11-30',4),callback('2026-11-29',5),detail('2026-12-30',6),'requests/2026-12-29/metadata.json','requests/callbacks/2026-12-29/extra/file.json']:[a,detail('2026-12-29',2)];
    return {blobs:paths.map(pathname=>({pathname})),hasMore:!cursor,cursor:cursor?undefined:'page2'};
  }});
  assert.deepEqual(await count(1,now),{start:'2026-12-29',end:'2026-12-29',timezone:'UTC',callbackRequests:1,detailRequests:1,totalRequests:2});
  assert.deepEqual(await count(7,now),{start:'2026-12-23',end:'2026-12-29',timezone:'UTC',callbackRequests:1,detailRequests:2,totalRequests:3});
  assert.deepEqual(await count(30,now),{start:'2026-11-30',end:'2026-12-29',timezone:'UTC',callbackRequests:1,detailRequests:3,totalRequests:4});
  assert.equal(calls,2);await assert.rejects(()=>count(2,now));
});
test('Distinguishes zero from missing or incomplete storage and never exposes private paths',async()=>{
  assert.equal(await createRequestCounter({configured:()=>false,listBlobs:()=>{throw Error('must not call');}})(7,now),null);
  const empty=await createRequestCounter({configured:()=>true,listBlobs:async()=>({blobs:[],hasMore:false})})(7,now);
  assert.equal(empty.totalRequests,0);
  await assert.rejects(()=>createRequestCounter({configured:()=>true,listBlobs:async()=>({blobs:[],hasMore:true})})(7,now),/Incomplete/);
  await assert.rejects(()=>createRequestCounter({configured:()=>true,listBlobs:async()=>{throw Error('Storage failure')}})(7,now),/Storage failure/);
  assert(!JSON.stringify(empty).includes('requests/'));
});
test('Concurrent reads share the same list and failed scans are not cached',async()=>{
  let calls=0;const count=createRequestCounter({configured:()=>true,listBlobs:async()=>{calls++;if(calls===1)throw Error('temporary');return {blobs:[{pathname:callback('2026-12-29',1)}],hasMore:false};}});
  await assert.rejects(()=>count(1,now),/temporary/);
  const results=await Promise.all([count(1,now),count(7,now)]);
  assert.equal(calls,2);assert.equal(results[0].callbackRequests,1);assert.equal(results[1].totalRequests,1);
});
