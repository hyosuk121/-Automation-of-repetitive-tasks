import {periodsInRange,lineChart,bindLineTooltip,periodDate,colors,chartValue} from './aviation-lines.js';
const labels={JP:'일본',VN:'베트남',CN:'중국',TW:'대만',HK:'홍콩',MO:'마카오',TH:'태국',US:'미국'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count=(row,code)=>row?.countries?.find(item=>item.code===code)?.value??0;
const monthLabel=value=>value.slice(0,4)+'.'+value.slice(4);
const dayLabel=value=>value.slice(4,6)+'.'+value.slice(6);
const fmt=value=>value.toLocaleString('ko-KR');
const shiftDay=(period,days)=>{const d=new Date(period.slice(0,4)+'-'+period.slice(4,6)+'-'+period.slice(6)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10).replaceAll('-','');};
const shiftMonth=(period,months)=>{const d=new Date(period.slice(0,4)+'-'+period.slice(4)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);return d.toISOString().slice(0,7).replaceAll('-','');};
function seasonality(rows,code){
 const available=rows.filter(row=>row.status==='observed'),byPeriod=new Map(available.map(row=>[row.period,row]));
 if(!available.length)return '';
 const max=Math.max(1,...available.map(row=>count(row,code))),lastYear=Math.max(...available.map(row=>Number(row.period.slice(0,4))));
 const years=Array.from({length:Math.max(0,lastYear-2021+1)},(_,i)=>2021+i);
 return `<details class="aviation-details"><summary>월별 계절 패턴 보기 · 미확보 월은 —</summary><div class="table-scroll"><table class="portal-seasonality"><thead><tr><th>연도</th>${Array.from({length:12},(_,i)=>`<th>${i+1}월</th>`).join('')}</tr></thead><tbody>${years.map(year=>`<tr><th>${year}</th>${Array.from({length:12},(_,i)=>{const row=byPeriod.get(String(year)+String(i+1).padStart(2,'0'));if(!row)return '<td>—</td>';const value=count(row,code),opacity=(0.08+0.75*value/max).toFixed(3);return `<td style="background:rgba(78,103,215,${opacity})" title="${year}.${String(i+1).padStart(2,'0')} · ${fmt(value)}명">${fmt(value)}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div><p class="aviation-source-note">색 농도는 선택 국가의 확보 월 중 최댓값 대비 상대 크기입니다. 월별 절대 수치는 각 칸에 표시합니다.</p></details>`;
}
export function windowTotal(rows,code,end,days){
 const map=new Map(rows.map(row=>[row.period,row]));
 let total=0;
 for(let offset=0;offset<days;offset++){
  const row=map.get(shiftDay(end,-offset));
  if(!row||row.status!=='observed')return null;
  total+=count(row,code);
 }
 return total;
}
export async function mountPortal(root,{api,kind,cache,viewState={}}){
 if(!root)return;
 root.textContent='저장된 통계를 불러오는 중…';
 try{
  let data=await api('/aviation/portal');
  if(!root.isConnected)return;
  let rows=[...((kind==='monthly'?data.monthly:data.daily)||[])].sort((a,b)=>b.period.localeCompare(a.period));
  viewState.countries??=Object.keys(labels);viewState.span??=kind==='monthly'?24:28;viewState.mode??='recent';
  let message='',collecting=false;
  cache?.subscribe('/aviation/portal',root,(next,error)=>{
   if(error){const status=root.querySelector('.portal-process-status');if(status)status.textContent='최신 확인 실패 · 이전 자료를 표시합니다. '+error.message;return;}
   if(!next){const status=root.querySelector('.portal-process-status');if(status&&!collecting)status.textContent=message;return;}
   if(next){const form=root.querySelector('#portal-period'),draft=form?new FormData(form):null;data=next;rows=[...((kind==='monthly'?data.monthly:data.daily)||[])].sort((a,b)=>b.period.localeCompare(a.period));render();if(draft){const form=root.querySelector('#portal-period');for(const [key,value] of draft)form.elements[key].value=value;form.elements.mode.onchange();}}
  });
  function render(){
   const countries=viewState.countries,span=viewState.span;
   const current=rows.filter(row=>row.status==='observed').sort((a,b)=>a.period.localeCompare(b.period));
   const latest=current.at(-1)?.period,byPeriod=new Map(rows.map(row=>[row.period,row]));
   const selected=periodsInRange(rows,kind,viewState);
   const title=kind==='monthly'?'인천공항 국제선 출발 · 월간 유임여객':'인천공항 국제선 출발 · 일별 여객';
   const unit=kind==='monthly'?'유임여객':'출발 여객';
   const comparison=kind==='daily'&&latest&&countries.length?`<details class="aviation-details"><summary>국가별 최근 7일 비교 · 최신 확보일 기준</summary><div class="table-scroll"><table><thead><tr><th>국가</th><th>최근 7일</th><th>직전 7일</th><th>차이</th></tr></thead><tbody>${countries.map(code=>{const recent=windowTotal(current,code,latest,7),previous=windowTotal(current,code,shiftDay(latest,-7),7);return `<tr><td>${labels[code]}</td><td>${recent===null?'—':fmt(recent)}</td><td>${previous===null?'—':fmt(previous)}</td><td>${recent===null||previous===null?'—':fmt(recent-previous)}</td></tr>`;}).join('')}</tbody></table></div></details>`:'';
   const missingText=kind==='monthly'?'2021년부터 확인 가능한 월을 차례로 수집합니다.':'공개 시차를 고려해 최근 날짜를 확인합니다. 확인되지 않은 날짜는 0으로 표시하지 않습니다.';
   const reviewCount=rows.filter(row=>row.status==='review_required').length;
   const lastCheck=(data.checks||[]).find(check=>check.kind===kind);
   const checkLabel={succeeded:'자료 저장',unavailable:'원천 미공개 · 재확인 예정',failed:'확인 실패 · 재시도 예정',running:'확인 중'}[lastCheck?.status]||'확인 기록 없음';
   const checkedAt=lastCheck?.last_checked_at?new Date(lastCheck.last_checked_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'';
   const nightly=data.nightly;
   const nightlyAt=nightly?.started_at?new Date(nightly.started_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):null;
   const nightlyStatus={succeeded:'완료',running:'진행 중',failed:'실패'}[nightly?.status]||'실행 기록 없음';
   const nightlySummary=nightly?.summary||{};
   const automationLine=`<div class="portal-automation-status"><strong>항공 자동 수집 · 매일 00:00</strong><span>최근 자정 실행: ${nightlyAt?esc(nightlyAt)+' · '+esc(nightlyStatus):'기록 없음'}</span>${nightlyAt?`<span>해당 실행에서 월간 ${Number(nightlySummary.monthly)||0}개월 · 일별 ${Number(nightlySummary.daily)||0}일 저장${Number(nightlySummary.failed)?' · 확인 실패 '+Number(nightlySummary.failed)+'건':''}</span>`:''}</div>`;
   const progress=data.coverage?.[kind];
   const gapLabels={pending:'아직 미수집',missing:'저장 자료 없음',unavailable:'원천 자료 없음 · 재확인 예정',failed:'수집 실패 · 재시도 예정',running:'수집 진행 중',review_required:'저장됨 · 검토 필요'};
   const gaps=progress?`<details class="aviation-details portal-gap-details"><summary>수집 범위와 미확보 구간 확인 · 미확보 ${progress.missing} / 검토 필요 ${progress.review}</summary><p>수집 대상: ${progress.from?periodDate(progress.from,kind):'없음'} ~ ${progress.to?periodDate(progress.to,kind):'없음'} · 저장 ${progress.stored} / 대상 ${progress.expected}${kind==='monthly'?'개월':'일'}</p><p>미확보는 0명이 아닙니다. 아직 조회하지 않은 날짜와 원천에서 자료를 받지 못한 날짜를 구분합니다. 최신 미확보부터 과거 순으로 채우며 이미 저장된 기간은 다시 수집하지 않습니다.</p>${progress.gaps.length?`<div class="table-scroll portal-gap-table"><table><thead><tr><th>시작</th><th>종료</th><th>기간 수</th><th>상태</th></tr></thead><tbody>${progress.gaps.map(g=>`<tr><td>${periodDate(g.from,kind)}</td><td>${periodDate(g.to,kind)}</td><td>${g.count}</td><td>${gapLabels[g.status]||esc(g.status)}</td></tr>`).join('')}</tbody></table></div>`:'<p>대상 기간에 미확보·검토 필요 구간이 없습니다.</p>'}</details>`:'';
   const coverage=`<div class="portal-coverage" role="status"><div><span>확보 범위</span><strong>${rows.length}${kind==='monthly'?'개월':'일'}</strong><small>${rows.length?esc(kind==='monthly'?monthLabel(rows.at(-1).period)+' ~ '+monthLabel(rows[0].period):rows.at(-1).period+' ~ '+rows[0].period):'아직 자료 없음'}</small></div><div><span>검토 필요</span><strong>${reviewCount}건</strong><small>미확보 자료는 포함하지 않음</small></div><div><span>최근 자료 확인</span><strong>${esc(checkLabel)}</strong><small>${lastCheck?esc(lastCheck.period)+' · '+esc(checkedAt):'자동 수집 실행을 기다리는 중'}</small></div></div>`;
   root.innerHTML=`<div class="panel-heading"><div><h2>${title}</h2><p>항공정보포털 공개 통계 · ${kind==='monthly'?'실적월':'실적일'} 기준 · ${unit}</p></div><button class="button secondary" data-portal-process>자료 수집 실행</button></div><div class="aviation-preview-body"><p class="aviation-source-note">자동 수집은 화면을 닫아도 계속 진행됩니다. 수동 실행은 1분에 한 번 가능합니다.</p><p role="status" class="portal-process-status"></p><form class="aviation-portal-controls" id="portal-period"><label>표시 기간 <select id="portal-mode" name="mode">${(kind==='monthly'?[12,24,48,72]:[7,28,56]).map(n=>`<option value="${n}" ${viewState.preset===String(n)?'selected':''}>최근 ${n}${kind==='monthly'?'개월':'일'}</option>`).join('')}<option value="recent" ${viewState.mode==='recent'&&!viewState.preset?'selected':''}>최근 기간 직접 입력</option><option value="range" ${viewState.mode==='range'?'selected':''}>시작·종료 직접 지정</option></select></label><label data-recent-period ${viewState.mode==='range'||viewState.preset?'hidden':''}>최근 <input id="portal-span" name="span" type="number" min="1" max="${kind==='monthly'?1200:3660}" value="${span}"> ${kind==='monthly'?'개월':'일'}</label><label data-range-period ${viewState.mode==='recent'?'hidden':''}>시작${kind==='monthly'?'월':'일'} <input name="from" type="${kind==='monthly'?'month':'date'}" value="${esc(viewState.from||'')}"></label><label data-range-period ${viewState.mode==='recent'?'hidden':''}>종료${kind==='monthly'?'월':'일'} <input name="to" type="${kind==='monthly'?'month':'date'}" value="${esc(viewState.to||'')}"></label><button class="button secondary">기간 적용</button><p id="portal-period-error" role="alert"></p></form>${automationLine}${coverage}${gaps}${latest?`<p class="aviation-source-note">최근 확보 ${kind==='monthly'?'실적월':'실적일'}: ${esc(kind==='monthly'?monthLabel(latest):latest.slice(0,4)+'.'+dayLabel(latest))} · 단위: 명</p>`:''}<p class="aviation-source-note">이전에 조회한 자료를 우선 표시하며, 화면을 보는 동안 5분마다 최신 자료를 확인합니다.</p><div data-portal-chart>${lineChart(selected,countries,kind,root.clientWidth-48)}</div><fieldset class="portal-country-legend"><legend>비교 국가 · 선택 / 해제</legend>${Object.entries(labels).map(([code,name],i)=>`<label style="--series-color:${colors[i]}"><input type="checkbox" data-portal-country="${code}" ${countries.includes(code)?'checked':''}><span></span>${name}</label>`).join('')}<button type="button" class="text-button" data-countries-all>전체 선택</button><button type="button" class="text-button" data-countries-none>전체 해제</button></fieldset><p class="aviation-source-note">최근 기간은 가장 최근 확보된 실적 기준입니다. 미확보·검토 필요 구간은 선을 연결하지 않습니다. 점에 마우스를 올리거나 터치하고, 아래 자료 표에서 정확한 수치를 확인하세요.</p><details class="aviation-details"><summary>선택 기간 자료 표 보기</summary><div class="table-scroll"><table><thead><tr><th>실적${kind==='monthly'?'월':'일'}</th>${countries.map(code=>`<th>${labels[code]}</th>`).join('')}</tr></thead><tbody>${selected.map(row=>`<tr><td>${periodDate(row.period,kind)}</td>${countries.map(code=>`<td>${chartValue(row,code)===null?'—':fmt(chartValue(row,code))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>${kind==='monthly'?countries.map(code=>`<div class="portal-seasonality-country"><h3>${labels[code]}</h3>${seasonality(rows,code)}</div>`).join(''):''}${comparison}<p class="aviation-source-note">${missingText} ${kind==='monthly'?'일별 여객과 유임여객은 서로 합산하지 않습니다.':'최근 7일·직전 7일 합계는 14일 모두 확보된 경우에만 계산합니다.'}</p></div>`;
   bindLineTooltip(root);
   const status=root.querySelector('.portal-process-status');status.textContent=message;
   const collectButton=root.querySelector('[data-portal-process]');collectButton.disabled=collecting;collectButton.textContent=collecting?'자료 확인 중…':'자료 수집 실행';
   collectButton.onclick=async()=>{collecting=true;render();try{
    const result=await api('/aviation/portal/process',{method:'POST',body:'{}'});
    data=cache?await cache.afterWrite('/aviation/portal'):await api('/aviation/portal');rows=[...((kind==='monthly'?data.monthly:data.daily)||[])].sort((a,b)=>b.period.localeCompare(a.period));
    message=`수집 후 최신 자료 반영 · 일별: ${result.daily?.period||'대기'} · 월간: ${result.monthly?.period||'대기'}`;
   }catch(error){message=error.message;}finally{collecting=false;if(root.isConnected)render();}};
   root.querySelectorAll('[data-portal-country]').forEach(input=>input.onchange=()=>{viewState.countries=Object.keys(labels).filter(code=>root.querySelector(`[data-portal-country="${code}"]`).checked);render();});
   root.querySelector('[data-countries-all]').onclick=()=>{viewState.countries=Object.keys(labels);render();};
   root.querySelector('[data-countries-none]').onclick=()=>{viewState.countries=[];render();};
   const form=root.querySelector('#portal-period');
   form.elements.mode.onchange=()=>{const range=form.elements.mode.value==='range';form.querySelector('[data-recent-period]').hidden=form.elements.mode.value!=='recent';form.querySelectorAll('[data-range-period]').forEach(el=>el.hidden=!range);};
   form.onsubmit=event=>{event.preventDefault();const next={...viewState,mode:form.elements.mode.value==='range'?'range':'recent',preset:/^\d+$/.test(form.elements.mode.value)?form.elements.mode.value:'',span:Number(/^\d+$/.test(form.elements.mode.value)?form.elements.mode.value:form.elements.span.value),from:form.elements.from.value,to:form.elements.to.value};try{periodsInRange(rows,kind,next);Object.assign(viewState,next);render();}catch(error){root.querySelector('#portal-period-error').textContent=error.message;}};

  }
  render();
  let lastWidth=root.clientWidth;
  const observer=new ResizeObserver(()=>{if(!root.isConnected){observer.disconnect();return;}if(Math.abs(root.clientWidth-lastWidth)>2){lastWidth=root.clientWidth;render();}});
  observer.observe(root);
 }catch(error){if(root.isConnected)root.textContent=error.message;}
}
