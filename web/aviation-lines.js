export const countryLabels={JP:'일본',VN:'베트남',CN:'중국',TW:'대만',HK:'홍콩',MO:'마카오',TH:'태국',US:'미국'};
export const colors=['#2563eb','#db2777','#059669','#d97706','#7c3aed','#0891b2','#be123c','#475569'];
export const escapeText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function periodDate(value,kind){return value.slice(0,4)+'-'+value.slice(4,6)+(kind==='daily'?'-'+value.slice(6,8):'');}
export function periodsInRange(rows,kind,{mode='recent',span=28,from='',to=''}={}){
 const monthly=kind==='monthly',limit=monthly?1200:3660;
 const latest=rows.filter(r=>r.status==='observed').map(r=>r.period).sort().at(-1);
 if(mode==='recent'&&(!Number.isInteger(span)||span<1||span>limit))throw Error(`최근 기간은 1~${limit}${monthly?'개월':'일'}로 입력해 주세요.`);
 if(mode==='recent'&&!latest)return [];
 const parse=value=>{const pattern=monthly?/^\d{4}-\d{2}$/:/^\d{4}-\d{2}-\d{2}$/;if(!pattern.test(value))throw Error('시작일과 종료일을 입력해 주세요.');const d=new Date(value+(monthly?'-01':'')+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,monthly?7:10)!==value)throw Error('유효한 날짜를 입력해 주세요.');return d;};
 let end=mode==='range'?parse(to):parse(periodDate(latest,kind)),start;
 if(mode==='range'){start=parse(from);if(start>end)throw Error('시작일은 종료일보다 늦을 수 없습니다.');}
 else{if(!Number.isInteger(span)||span<1||span>limit)throw Error(`최근 기간은 1~${limit}${monthly?'개월':'일'}로 입력해 주세요.`);start=new Date(end);if(monthly)start.setUTCMonth(start.getUTCMonth()-span+1);else start.setUTCDate(start.getUTCDate()-span+1);}
 const map=new Map(rows.map(row=>[row.period,row])),result=[];
 for(let d=new Date(start);d<=end;monthly?d.setUTCMonth(d.getUTCMonth()+1):d.setUTCDate(d.getUTCDate()+1)){
  if(result.length>=limit)throw Error(`한 번에 최대 ${limit}${monthly?'개월':'일'}까지 표시할 수 있습니다.`);
  const period=d.toISOString().slice(0,monthly?7:10).replaceAll('-','');result.push(map.get(period)||{period,status:'missing'});
 }
 return result;
}
export function chartValue(row,code){return row.status==='observed'?(row.countries?.find(c=>c.code===code)?.value??0):null;}
export function lineChart(rows,countries,kind){
 if(!rows.length)return '<p class="aviation-empty">아직 확인된 자료가 없습니다. 자동 수집 후 여기에 표시됩니다.</p>';
 if(!countries.length)return '<p class="aviation-empty">아래에서 비교할 국가를 선택해 주세요.</p>';
 const width=960,height=330,left=78,right=24,top=22,bottom=48;
 const max=Math.max(1,...rows.flatMap(row=>countries.map(code=>chartValue(row,code)??0)));
 const x=i=>left+(rows.length===1?(width-left-right)/2:i*(width-left-right)/(rows.length-1));
 const y=value=>height-bottom-value/max*(height-top-bottom);
 const fmt=n=>Math.round(n).toLocaleString('ko-KR');
 const grid=Array.from({length:5},(_,i)=>{const value=max*i/4;return `<line x1="${left}" y1="${y(value)}" x2="${width-right}" y2="${y(value)}" stroke="#e2e8f0"/><text x="${left-10}" y="${y(value)+4}" text-anchor="end">${fmt(value)}</text>`;}).join('');
 const ticks=rows.map((row,i)=>i===0||i===rows.length-1||i%Math.max(1,Math.ceil(rows.length/6))===0?`<text x="${x(i)}" y="${height-16}" text-anchor="${i===0?'start':i===rows.length-1?'end':'middle'}">${periodDate(row.period,kind)}</text>`:'').join('');
 const series=countries.map(code=>{let path='',gap=true;const points=[];rows.forEach((row,i)=>{const value=chartValue(row,code);if(value===null){gap=true;return;}path+=`${gap?'M':'L'}${x(i)},${y(value)} `;gap=false;points.push(`<circle cx="${x(i)}" cy="${y(value)}" r="${rows.length>120?2:3.5}" tabindex="0"><title>${countryLabels[code]} · ${periodDate(row.period,kind)} · ${fmt(value)}명</title></circle>`);});const color=colors[Object.keys(countryLabels).indexOf(code)];return `<g data-country-series="${code}" fill="${color}"><path d="${path}" stroke="${color}" fill="none" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${points.join('')}</g>`;}).join('');
 return `<div class="aviation-line-wrap"><svg class="aviation-line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="국가별 ${kind==='monthly'?'월별':'일별'} 여객 라인 그래프"><title>국가별 여객 추이 · 단위 명 · 미확보 구간은 선을 연결하지 않음</title>${grid}${ticks}${series}</svg></div>`;
}
