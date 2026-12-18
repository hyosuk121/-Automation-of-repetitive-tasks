import {randomUUID} from 'node:crypto';
import {capturePortal} from './airportal-archive.js';
import {publicOwner} from './public-read.js';
import {ensureSnapshotSchema} from './snapshot-schema.js';
import {transaction} from './db.js';
import {portalPeriods} from './airportal-periods.js';
export {portalPeriods} from './airportal-periods.js';
const hourInSeoul=at=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(at));
export async function collectPortalTick(database,{at=new Date(),resolveOwner=publicOwner,capture=capturePortal,force=false}={}){
 if(!force&&hourInSeoul(at)<9)return {status:'not_due'};
 const owner=await resolveOwner(database);if(!owner)return {status:'no_owner'};
 const results={};
 for(const kind of ['daily','monthly']){
  const periods=portalPeriods(kind,at);
  const checks=(await database.query('SELECT period,status,retry_after FROM aviation_portal_checks WHERE owner_id=$1 AND kind=$2',[owner,kind])).rows;
  const seen=new Map(checks.map(row=>[row.period,row]));
  const stored=new Set((await database.query('SELECT DISTINCT period FROM aviation_portal_snapshots WHERE owner_id=$1 AND kind=$2',[owner,kind])).rows.map(row=>row.period));
  // Fill new gaps before retrying unavailable/failed source dates, so historical backfill progresses.
  const candidates=[...periods.filter(period=>!seen.has(period)),...periods.filter(period=>seen.has(period))];
  let selected;
  for(const period of candidates){
   const check=seen.get(period);
   if(stored.has(period))continue;
   if(check&&check.status!=='succeeded'&&new Date(check.retry_after)>at)continue;
   selected={period};break;
  }
  if(!selected){results[kind]={status:'up_to_date'};continue;}
  const token=randomUUID(),{period}=selected;
  const claimed=(await database.query(`INSERT INTO aviation_portal_checks(owner_id,kind,period,status,lease_token,retry_after,last_checked_at)
   SELECT $1,$2,$3,'running',$4,$5::timestamptz+interval '3 minutes',$5
   WHERE NOT EXISTS (SELECT 1 FROM aviation_portal_snapshots WHERE owner_id=$1 AND kind=$2 AND period=$3)
   ON CONFLICT(owner_id,kind,period) DO UPDATE SET status='running',lease_token=EXCLUDED.lease_token,
    retry_after=EXCLUDED.retry_after,last_checked_at=EXCLUDED.last_checked_at,attempts=aviation_portal_checks.attempts+1
   WHERE aviation_portal_checks.retry_after<=$5 OR aviation_portal_checks.status='succeeded' RETURNING period`,[owner,kind,period,token,at.toISOString()])).rows.length;
  if(!claimed){results[kind]={status:'leased'};continue;}
  try{
   const report=await capture(database,owner,kind,period);
   const status=report.snapshot?'succeeded':'unavailable',retryHours=report.snapshot?24*365*100:23;
   await database.query(`UPDATE aviation_portal_checks SET status=$4,retry_after=$5::timestamptz+($6::int*interval '1 hour') WHERE owner_id=$1 AND kind=$2 AND period=$3 AND lease_token=$7`,[owner,kind,period,status,at.toISOString(),retryHours,token]);
   results[kind]={status,period,quality:report.status};
  }catch{
   await database.query(`UPDATE aviation_portal_checks SET status='failed',retry_after=$4::timestamptz+interval '6 hours' WHERE owner_id=$1 AND kind=$2 AND period=$3 AND lease_token=$5`,[owner,kind,period,at.toISOString(),token]);
   results[kind]={status:'failed',period};
  }
 }
 return results;
}
export async function collectPortalNightly(database,{at=new Date(),resolveOwner=publicOwner,capture=capturePortal,now=Date.now,maxIterations=25,budgetMs=220000}={}){
 await transaction(database,ensureSnapshotSchema);
 const owner=await resolveOwner(database);
 if(!owner)return {status:'no_owner'};
 const started=now(),deadline=started+budgetMs;
 const run=(await database.query("INSERT INTO aviation_portal_runs(owner_id,status) VALUES($1,'running') RETURNING id",[owner])).rows[0];
 const summary={daily:0,monthly:0,unavailable:0,failed:0,iterations:0,last:null};
 try{
  while(summary.iterations<maxIterations&&now()<deadline-65000){
   const result=await collectPortalTick(database,{at,resolveOwner:async()=>owner,capture,force:true});
   summary.iterations++;
   for(const kind of ['daily','monthly']){
    if(result[kind]?.status==='succeeded')summary[kind]++;
    if(result[kind]?.status==='unavailable')summary.unavailable++;
    if(result[kind]?.status==='failed')summary.failed++;
   }
   summary.last=result;
   if(['daily','monthly'].every(kind=>result[kind]?.status==='up_to_date'))break;
  }
  await database.query("UPDATE aviation_portal_runs SET status='succeeded',finished_at=now(),summary=$2 WHERE id=$1",[run.id,JSON.stringify(summary)]);
  return {status:'succeeded',...summary};
 }catch(error){
  await database.query("UPDATE aviation_portal_runs SET status='failed',finished_at=now(),summary=$2 WHERE id=$1",[run.id,JSON.stringify(summary)]);
  throw error;
 }
}
