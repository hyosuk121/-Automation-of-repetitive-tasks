import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {applyFeatureSchema} from '../lib/automation.js';
import {capturePortal,listPortalSnapshots} from '../lib/airportal-archive.js';
import {collectPortalTick,collectPortalNightly,portalPeriods} from '../lib/airportal-schedule.js';
import {fetchPortal} from '../lib/airportal-source.js';
const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const samples=JSON.parse(await readFile(new URL('./fixtures/airportal-observed-20261123.json',import.meta.url),'utf8'));
async function recordMockSnapshot(db,owner,kind,period){
 const result=await db.query(`INSERT INTO aviation_portal_snapshots(owner_id,kind,period,metric,source_hash,status,total,source_rows,countries) VALUES($1,$2,$3,'fixture','fixture','observed',0,'[]','[]') RETURNING id`,[owner,kind,period]);
 return {snapshot:result.rows[0],status:'observed'};
}
const sourceRows=rows=>async(kind,period)=>fetchPortal(kind,period,{fetcher:async()=>new Response(JSON.stringify({resultCode:'200',content:rows}),{headers:{'content-type':'application/json'}})});
test('portal observations preserve separate sources, idempotent checks and owner isolation',async()=>{
 const db=new PGlite();try{
  await db.exec(await readFile('supabase/migrations/20261020000000_initial.sql','utf8'));await applyFeatureSchema(db);
  const first=await capturePortal(db,owner,'monthly','202609',{source:sourceRows(samples.monthlyRoute)});
  const again=await capturePortal(db,owner,'monthly','202609',{source:sourceRows(samples.monthlyRoute)});
  assert.equal(first.snapshot.id,again.snapshot.id);assert.equal(again.snapshot.check_count,2);
  await capturePortal(db,owner,'daily','20261112',{source:sourceRows(samples.dailyIncheon)});
  const mine=await listPortalSnapshots(db,owner),theirs=await listPortalSnapshots(db,other);
  assert.equal(Number(mine.monthly[0].total),2725422);assert.equal(mine.daily[0].metric,'daily_departures');
  assert.deepEqual(theirs.monthly,[]);assert.deepEqual(theirs.daily,[]);
  await db.query(`INSERT INTO aviation_portal_snapshots(owner_id,kind,period,metric,source_hash,status,total,source_rows,countries)
   SELECT $1,'daily',to_char(day,'YYYYMMDD'),'daily_departures','fixture','observed',1,'[]'::jsonb,'[]'::jsonb
   FROM generate_series('2025-01-01'::date,'2025-03-12'::date,interval '1 day') day`,[owner]);
  const history=await listPortalSnapshots(db,owner);
  assert.equal(history.daily.length,72);assert.ok(history.daily.some(row=>row.period==='20250101'));

 }finally{await db.close();}
});
test('portal scheduler claims one missing day and month per tick after 09 KST',async()=>{
 const db=new PGlite();try{
  await db.exec(await readFile('supabase/migrations/20261020000000_initial.sql','utf8'));await applyFeatureSchema(db);
  const calls=[],capture=async(_db,_owner,kind,period)=>{calls.push([kind,period]);return recordMockSnapshot(_db,_owner,kind,period);};
  const at=new Date('2026-11-23T00:00:00Z');
  assert.deepEqual(portalPeriods('daily',at).slice(0,2),['20261115','20261114']);
  assert.equal(portalPeriods('daily',at).at(-1),'20210101');
  assert.ok(portalPeriods('daily',at).includes('20240229'));
  const options={at,resolveOwner:async()=>owner,capture};
  assert.equal((await collectPortalTick(db,{...options,at:new Date('2026-11-22T23:59:00Z')})).status,'not_due');
  await collectPortalTick(db,options);await collectPortalTick(db,options);
  assert.deepEqual(calls,[['daily','20261115'],['monthly','202610'],['daily','20261114'],['monthly','202609']]);
 }finally{await db.close();}
});
test('midnight aviation run batches missing periods and records its own completion',async()=>{
 const db=new PGlite();try{
  await db.exec(await readFile('supabase/migrations/20261020000000_initial.sql','utf8'));await applyFeatureSchema(db);
  const calls=[],capture=async(_db,_owner,kind,period)=>{calls.push([kind,period]);return recordMockSnapshot(_db,_owner,kind,period);};
  const result=await collectPortalNightly(db,{at:new Date('2026-11-24T15:00:00Z'),resolveOwner:async()=>owner,capture,maxIterations:3});
  assert.equal(result.status,'succeeded');assert.equal(result.monthly,3);assert.equal(result.daily,3);
  assert.deepEqual(calls.filter(([kind])=>kind==='monthly').map(([,period])=>period),['202610','202609','202608']);
  const run=(await db.query('SELECT status,summary FROM aviation_portal_runs WHERE owner_id=$1',[owner])).rows[0];
  assert.equal(run.status,'succeeded');assert.equal(run.summary.iterations,3);
 }finally{await db.close();}
});
test('backfill skips stored periods without check records and repairs holes without refetching saved dates',async()=>{
 const db=new PGlite();try{
  await db.exec(await readFile('supabase/migrations/20261020000000_initial.sql','utf8'));await applyFeatureSchema(db);
  await recordMockSnapshot(db,owner,'daily','20261115');
  const calls=[],capture=async(db,owner,kind,period)=>{calls.push([kind,period]);return recordMockSnapshot(db,owner,kind,period);};
  const options={at:new Date('2026-11-23T00:00:00Z'),resolveOwner:async()=>owner,capture};
  await collectPortalTick(db,options);await collectPortalTick(db,options);
  assert.deepEqual(calls.filter(c=>c[0]==='daily'),[['daily','20261114'],['daily','20261113']]);
  await collectPortalTick(db,{...options,at:new Date('2026-11-24T00:00:00Z')});
  assert.deepEqual(calls.filter(c=>c[0]==='daily').at(-1),['daily','20261116']);
  const saved=(await db.query("SELECT period,check_count FROM aviation_portal_snapshots WHERE owner_id=$1 AND kind='daily'",[owner])).rows;
  assert.ok(saved.every(row=>row.check_count===1));
 }finally{await db.close();}
});
