const dayInSeoul=at=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
const compact=date=>date.toISOString().slice(0,10).replaceAll('-','');
export function portalPeriods(kind,at=new Date()){
 const today=new Date(dayInSeoul(at)+'T00:00:00Z'),periods=[];
 if(kind==='daily'){
  today.setUTCDate(today.getUTCDate()-8);
  for(const d=new Date(today);compact(d)>='20210101';d.setUTCDate(d.getUTCDate()-1))periods.push(compact(d));
 }else{
  today.setUTCDate(1);today.setUTCMonth(today.getUTCMonth()-1);
  for(const d=new Date(today);compact(d).slice(0,6)>='202101';d.setUTCMonth(d.getUTCMonth()-1))periods.push(compact(d).slice(0,6));
 }
 return periods;
}
export function portalCoverage(kind,rows,checks,at=new Date()){
 const periods=portalPeriods(kind,at),saved=new Map(rows.filter(r=>r.kind===kind).map(r=>[r.period,r])),seen=new Map(checks.filter(c=>c.kind===kind).map(c=>[c.period,c]));
 const gaps=[];let missing=0,review=0;
 // Collapse adjacent dates with the same state; keep every gap visible without thousands of DOM rows.
 for(const period of periods){
  const row=saved.get(period);if(row?.status==='observed'){gaps.push(null);continue;}
  const check=seen.get(period),status=row?'review_required':check?.status==='succeeded'?'missing':check?.status||'pending';
  if(row)review++;else missing++;
  const last=gaps.at(-1);if(last&&last.status===status){last.from=period;last.count++;}else gaps.push({from:period,to:period,count:1,status});
 }
 return {from:periods.at(-1)||null,to:periods[0]||null,expected:periods.length,stored:periods.length-missing,missing,review,gaps:gaps.filter(Boolean)};
}
