import {monitorView,bindMonitor} from './content-monitor.js';
import {aviationView,bindAviation,resetAviation} from './aviation.js';
import {ratingLabel,bindChartTooltip} from './chart-utils.js';
import {ratingChart} from './rating-chart.js';
import { createIcons, ArrowRight, ArrowLeft, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, LayoutGrid, ChartNoAxesCombined, Plane, Clock3, Settings2, Search, Plus, RefreshCw, Download, X, LogOut, ShieldCheck, CircleHelp, ExternalLink, Pencil, Archive, Check, AlertCircle, Database, Menu, GripVertical, Layers, Zap, CalendarDays } from 'lucide';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/600.css';
import '@fontsource/noto-sans-kr/700.css';
import './styles.css';
import './design.css';
import {importInSteps} from './report-import.js';
import {rankingsView,bindRankTooltips} from './rankings.js';
import { readApiResponse } from './api-response.js';

const icons={ArrowRight,ArrowLeft,ChevronLeft,ChevronRight,ChevronUp,ChevronDown,LayoutGrid,ChartNoAxesCombined,Plane,Clock3,Settings2,Search,Plus,RefreshCw,Download,X,LogOut,ShieldCheck,CircleHelp,ExternalLink,Pencil,Archive,Check,AlertCircle,Database,Menu,GripVertical,Layers,Zap,CalendarDays};
const $=s=>document.querySelector(s);
const state={user:null,config:null,competitors:[],runs:[],page:'dashboard',platform:'app_store',search:'',scope:'all',status:'all',archived:false,selectedCard:0,busy:false,runOffset:0,automation:null,rankings:null,rankPlatform:"app_store",rankDays:30,rankApp:"all",rankFrom:"",rankTo:""};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name,cls='')=>`<i data-lucide="${name.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase()}" class="${cls}" aria-hidden="true"></i>`;
const initIcons=()=>createIcons({icons,attrs:{'stroke-width':1.7}});
const date=value=>value?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(new Date(value)):'아직 실행하지 않았어요';
const unknown=value=>value==null || value===''?'- (알 수 없음)':escape(value);
function appIcon(url,name){
  let src='';try{const parsed=new URL(url);if(parsed.protocol==='https:' && !parsed.username && !parsed.password)src=parsed.href;}catch{}
  return `<span class="app-symbol app-artwork"><span aria-hidden="true">${escape(name?.slice(0,1)||'?')}</span>${src?`<img data-app-icon src="${escape(src)}" alt="${escape(name)} 앱 아이콘" loading="lazy" referrerpolicy="no-referrer">`:''}</span>`;
}
document.addEventListener('error',event=>{if(event.target.matches?.('img[data-app-icon]'))event.target.remove();},true);
const countLabel=n=>n==null?'알 수 없음':Number(n).toLocaleString('ko-KR');
const label={queued:'대기 중',running:'수집 중',succeeded:'완료',partial:'부분 성공',failed:'실패',manual:'수동',scheduled:'자동',migration:'이전'};
const badge=(status)=>`<span class="badge ${escape(status)}">${escape(label[status]||status)}</span>`;
function toast(text,error=false){const el=$('#toast');el.textContent=text;el.className='visible'+(error?' error':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='',5000);}
async function api(path,options={},retry=true){
  const response=await fetch('/api'+path,{...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
  if(response.status===401 && retry && !path.startsWith('/auth/')){
    const refresh=await fetch('/api/auth/refresh',{method:'POST'});
    if(refresh.ok)return api(path,options,false);
    resetAviation();state.user=null;state.competitors=[];state.rankings=null;state.runs=[];state.automation=null;state.page='dashboard';state.archived=false;$('#modal').close();render();void loadData();throw new Error('로그인이 필요합니다.');
  }
  return readApiResponse(response);
}
const post=(path,data={},method='POST')=>api(path,{method,body:JSON.stringify(data)});
function navigate(path){history.pushState({},'',path);state.page='dashboard';render();if(path!=='/'&&!['/aviation','/content-monitor'].includes(location.pathname))loadData();}
window.addEventListener('popstate',()=>{state.page='dashboard';render();if(!['/aviation','/content-monitor'].includes(location.pathname))loadData();});

function home(){
  const last=state.competitors.flatMap(c=>c.apps).map(a=>a.last_success_at).filter(Boolean).sort().at(-1);
  return `<div class="portal">
    <header class="portal-nav"><a class="brand" href="/" data-home><img class="brand-icon" src="/automation-icon.svg" alt=""><span>Hyoseok's<br>Automation</span></a>
    <div class="nav-right"><span class="personal-label">YOUR WORKSPACE</span><button class="avatar" data-login aria-label="관리자 로그인">${state.user?'MY':icon('ShieldCheck')}</button></div></header>
    <main class="portal-main"><div class="eyebrow"><span></span> SMALL TOOLS. MORE POSSIBILITIES.</div>
    <h1>반복되는 일은 간편하게,<br><span>당신의 시간은 더 가치 있게.</span></h1>
    <p class="portal-intro">매일의 업무를 가볍게 만드는 도구를 만나보세요.</p>
    <div class="carousel-heading"><span>나의 자동화 도구 <b>03</b></span><div class="carousel-controls"><button class="icon-button" data-slide="-1" aria-label="이전 도구">${icon('ChevronLeft')}</button><button class="icon-button" data-slide="1" aria-label="다음 도구">${icon('ChevronRight')}</button></div></div>
    <section class="card-track" aria-label="자동화 프로젝트" aria-roledescription="캐러셀" tabindex="0">
      <article class="tool-card active-card" aria-label="1 / 3 경쟁사 앱 업데이트 조사 자동화">
        <div class="card-color"><span class="card-category">MARKET INTELLIGENCE</span><span class="card-number">01</span></div>
        <div class="tool-emblem">${icon('ChartNoAxesCombined')}</div>
        <div class="card-body"><span class="availability"><span></span> 사용 가능</span><h2>경쟁사 앱 업데이트<br>조사 자동화</h2><p>앱의 변화를 놓치지 않도록.<br>업데이트부터 과거 기록까지 한곳에서.</p>
        <div class="last-run">${icon('Clock3')}<span>최근 실행 <b>${last?escape(date(last)):'실행 기록 없음'}</b></span></div>
        <button class="launch-button" data-launch>실행하기 ${icon('ArrowRight')}</button></div>
      </article>
      <article class="tool-card upcoming-card" aria-label="2 / 3 항공 데이터 자동화">
        <div class="card-color muted"><span class="card-category">TRAVEL INSIGHTS</span><span class="card-number">02</span></div>
        <div class="tool-emblem muted">${icon('Plane')}</div>
        <div class="card-body"><span class="availability">월간 응답 보관</span><h2>항공 데이터<br>자동화</h2><p>인천공항 실적으로 살펴보는 여행 시장.<br>국가별 변화와 계절 패턴을 한곳에서.</p>
        <div class="last-run">${icon('Clock3')}<span>공식 데이터 연동 확인 중</span></div>
        <button class="launch-button" data-aviation-launch>항공 데이터 보기 ${icon('ArrowRight')}</button>${state.user?'<button class="text-button" data-aviation-check>API 연결 확인</button>':''}</div>
      </article>
      <article class="tool-card active-card" aria-label="3 / 3 경쟁사 콘텐츠 모니터링"><div class="card-color" style="background:linear-gradient(135deg,#087f8c,#36b8a5)"><span class="card-category">CONTENT INTELLIGENCE</span><span class="card-number">03</span></div><div class="tool-emblem">${icon('Search')}</div><div class="card-body"><span class="availability">초기 개발 · 연결 대기</span><h2>경쟁사 콘텐츠<br>모니터링</h2><p>블로그·뉴스·영상 속 경쟁사의 이야기.<br>최근 동향과 기획의 단서를 한곳에서.</p><div class="last-run">${icon('Clock3')}<span>공식 API 연결 준비 중</span></div><button class="launch-button" data-monitor-launch>콘텐츠 모니터링 보기 ${icon('ArrowRight')}</button></div></article>
    </section>
    <div class="carousel-bottom"><div class="dots"><button class="${state.selectedCard===0?'selected':''}" data-select-card="0" aria-label="첫 번째 카드" aria-pressed="${state.selectedCard===0}"></button><button class="${state.selectedCard===1?'selected':''}" data-select-card="1" aria-label="두 번째 카드" aria-pressed="${state.selectedCard===1}"></button><button class="${state.selectedCard===2?'selected':''}" data-select-card="2" aria-label="세 번째 카드" aria-pressed="${state.selectedCard===2}"></button></div><span>필요한 도구는 계속 더해집니다.</span></div>
    </main><footer class="portal-footer"><span>LESS REPETITION, MORE FOCUS.</span><span>Hyoseok's Automation · 나만의 업무 공간</span></footer></div>`;
}
function shell(){
  const pageTitle={dashboard:'업데이트 대시보드',manage:'경쟁사 관리',history:'수집 이력',rankings:'카테고리 순위',setup:'자동 수집 · 과거 기록'}[state.page];
  return `<div class="workspace">
    <aside class="sidebar"><a class="brand" href="/" data-home><img class="brand-icon" src="/automation-icon.svg" alt=""><span>Hyoseok's<br>Automation</span></a>
    <a href="/" data-home class="back-link">${icon('ArrowLeft')} 모든 도구</a><div class="nav-section-label">COMPETITOR ANALYZER</div>
    <nav>${[['dashboard','LayoutGrid','대시보드'],['manage','Layers','경쟁사 관리'],['history','Clock3','수집 이력'],['rankings','ChartNoAxesCombined','카테고리 순위'],['setup','Settings2','자동 수집 · 과거 기록']].filter(([p])=>state.user||['dashboard','rankings'].includes(p)).map(([p,i,n])=>`<button data-page="${p}" class="nav-item ${state.page===p?'selected':''}">${icon(i)}${n}${p==='manage'?`<span>${state.competitors.filter(c=>!c.archived_at).length}</span>`:''}</button>`).join('')}</nav>
    <div class="sidebar-bottom"><div class="preservation-note">${icon('Database')}<strong>기록은 계속 남습니다</strong><p>스토어에서 사라진 업데이트도<br>수집한 기록은 안전하게 보존합니다.</p></div>
    <button class="nav-item" data-help>${icon('CircleHelp')} 사용 안내</button><button class="nav-item" data-login>${icon(state.user?'LogOut':'ShieldCheck')}${state.user?'로그아웃':'관리자 로그인'}</button></div></aside>
    <div class="workspace-body"><header class="topbar"><button class="icon-button mobile-menu" data-menu aria-label="메뉴 열기">${icon('Menu')}</button><div class="breadcrumbs">Workspace <span>/</span> <strong>Competitor Analyzer</strong></div><div class="account"><span class="secure-dot"></span>${state.user?'관리자 워크스페이스':'워크스페이스'}<button class="avatar" data-login aria-label="계정">${icon('ShieldCheck')}</button></div></header>
    <main class="content"><div class="page-heading"><div><div class="eyebrow">COMPETITOR INTELLIGENCE</div><h1>${pageTitle}</h1><p>경쟁사의 새로운 움직임, 놓치지 않고 기록하세요.</p></div>${state.user?`<div class="heading-actions"><button class="button secondary" data-export>${icon('Download')} 내보내기</button><button class="button primary" data-add>${icon('Plus')} 경쟁사 등록</button></div>`:''}</div>
    ${!state.config?.database || !state.config?.authentication || !state.config?.origin?`<div class="notice">${icon('Settings2')}<div><strong>서비스 연결을 준비하고 있습니다</strong><p>Supabase와 관리자 인증 설정 후 실제 수집·저장을 사용할 수 있습니다. 아직 저장된 데이터는 없습니다.</p></div><button class="text-button" data-setup>설정 안내 ${icon('ArrowRight')}</button></div>`:
      !state.user?`<div class="notice">${icon('ShieldCheck')}<div><strong>수집 결과를 자유롭게 확인하세요</strong><p>조회는 로그인 없이 가능합니다. 경쟁사 등록·수집·설정 변경은 관리자만 할 수 있습니다.</p></div><button class="button primary" data-login>로그인</button></div>`:''}
    ${state.user && state.automation && !state.automation.schedulerInstalled && state.page!=='setup'?'<div class="notice"><p>웹을 닫아도 수집하려면 자동 수집 설정을 적용해 주세요.</p><button class="button secondary small" data-page="setup">설정 열기</button></div>':''}
    ${state.page==='history'?runsView():state.page==='setup'?automationView():state.page==='rankings'?rankingsView(state.rankings,{platform:state.rankPlatform,days:state.rankDays,app:state.rankApp,from:state.rankFrom,to:state.rankTo}):dashboardView()}
    <footer class="content-footer"><span>수집한 과거 기록은 최신 데이터로 덮어쓰지 않습니다.</span><span>모든 시간은 한국 표준시(KST) 기준</span></footer></main></div></div>`;
}
function dashboardView(){
  const active=state.competitors.filter(c=>!c.archived_at);
  const apps=active.flatMap(c=>c.apps);
  const changed=apps.filter(a=>Number(a.change_count)>0).length;
  const pending=apps.filter(a=>a.job_status).length;
  const failed=apps.filter(a=>a.last_error_message).length;
  return `<div class="stats-grid">${[['모니터링 경쟁사',active.length,'Layers','등록된 경쟁사 기준'],['변경 감지 앱',changed,'ChartNoAxesCombined','직전 수집과 비교'],['대기 · 수집 중',pending,'RefreshCw',state.automation?.schedulerInstalled?'웹을 닫아도 서버에서 처리합니다':'자동 수집 설정을 적용하면 웹을 닫아도 처리합니다'],['확인이 필요한 앱',failed,'AlertCircle','최근 수집 오류']].map(([title,n,i,sub])=>`<div class="stat-card"><span class="stat-icon">${icon(i)}</span><span class="stat-title">${title}</span><strong>${n}<small>개</small></strong><span class="stat-sub">${sub}</span></div>`).join('')}</div>
    ${state.page==='dashboard'?rankingsView(state.rankings,{platform:state.rankPlatform,days:state.rankDays,app:state.rankApp,from:state.rankFrom,to:state.rankTo,compact:true}):''}
    <section class="data-panel"><div class="panel-heading"><div class="platform-tabs" role="tablist" aria-label="스토어 선택"><button role="tab" aria-selected="${state.platform==='app_store'}" class="${state.platform==='app_store'?'selected':''}" data-platform="app_store">App Store <span>${apps.filter(a=>a.platform==='app_store').length}</span></button><button role="tab" aria-selected="${state.platform==='play_store'}" class="${state.platform==='play_store'?'selected':''}" data-platform="play_store">Play Store <span>${apps.filter(a=>a.platform==='play_store').length}</span></button></div>${state.user?`<button class="button secondary small" data-collect-all>${icon('RefreshCw')} 전체 수집</button>`:''}</div>
    <div class="table-toolbar"><label class="search-field">${icon('Search')}<input type="search" id="search" placeholder="경쟁사 또는 앱 이름 검색" value="${escape(state.search)}" aria-label="경쟁사 검색"></label><div class="filters"><select id="scope" aria-label="서비스 구분">${[['all','모든 지역'],['domestic','국내'],['global','국외'],['unknown','미분류']].map(([v,l])=>`<option value="${v}" ${state.scope===v?'selected':''}>${l}</option>`).join('')}</select><select id="status" aria-label="수집 상태">${[['all','모든 상태'],['changed','변경 있음'],['error','수집 오류'],['pending','대기 · 실행 중']].map(([v,l])=>`<option value="${v}" ${state.status===v?'selected':''}>${l}</option>`).join('')}</select>${state.page==='manage'?`<label class="checkbox-label"><input type="checkbox" id="archived" ${state.archived?'checked':''}> 보관 포함</label>`:''}</div></div>
    <div id="table-content">${tableContent()}</div><div class="table-footer"><span>전체 ${active.length}개 경쟁사</span><span>${icon('ShieldCheck')} 과거 업데이트 이력 보존</span></div></section>`;
}
function filtered(){
  return state.competitors.filter(c=>{
    const a=c.apps.find(a=>a.platform===state.platform);
    return (!c.archived_at || state.archived) && (state.scope==='all'||c.service_scope===state.scope)
      && `${c.name} ${a?.snapshot?.app_name||''}`.toLowerCase().includes(state.search.toLowerCase())
      && (state.status==='all'||(state.status==='changed'&&Number(a?.change_count)>0)||(state.status==='error'&&a?.last_error_message)||(state.status==='pending'&&a?.job_status));
  });
}
function tableContent(){
  const list=filtered();
  if(!list.length)return `<div class="empty-state"><div class="empty-icon">${icon(state.search?'Search':'ChartNoAxesCombined')}</div><h2>${state.competitors.length?'조건에 맞는 경쟁사가 없어요':'첫 번째 경쟁사를 등록해 보세요'}</h2><p>${state.competitors.length?'검색어나 필터를 변경해 다시 확인해 주세요.':'App Store 또는 Play Store 링크만 있으면 시작할 수 있어요.<br>업데이트와 변경 이력을 한곳에서 확인하세요.'}</p>${state.competitors.length||!state.user?'':`<button class="button primary" data-add>${icon('Plus')} 경쟁사 등록하기</button>`}</div>`;
  return `<div class="table-scroll"><table><thead><tr>${state.page==='manage'?'<th>순서</th>':''}<th>경쟁사 / 앱 이름</th><th>구분</th><th>최신 버전</th><th>최신 업데이트</th><th>평점 / ${state.platform==='app_store'?'평점 수':'리뷰 수'}</th>${state.platform==='play_store'?'<th>다운로드</th>':''}<th>업데이트 내용</th><th>변경 상태</th><th>최근 수집</th><th class="align-right">관리</th></tr></thead><tbody>${list.map(c=>{
    const a=c.apps.find(a=>a.platform===state.platform),s=a?.snapshot;
    return `<tr data-row="${c.id}" ${state.page==='manage'&&!c.archived_at?'draggable="true"':''}><td ${state.page==='manage'?'':'hidden'}><div class="order-actions">${icon('GripVertical')}<button class="icon-button" data-move="${c.id}" data-direction="-1" aria-label="${escape(c.name)} 위로">${icon('ChevronUp')}</button><button class="icon-button" data-move="${c.id}" data-direction="1" aria-label="${escape(c.name)} 아래로">${icon('ChevronDown')}</button></div></td><td><div class="app-cell">${appIcon(s?.icon_url,c.name)}<div><button class="name-button" ${a?`data-detail="${a.id}"`:''}>${escape(c.name)}</button>${c.archived_at?'<span class="badge">보관됨</span>':''}<small>${escape(s?.app_name || (a?'첫 수집 대기':'스토어 미등록'))}</small></div></div></td><td><span class="scope-chip">${{domestic:'국내',global:'국외',unknown:'미분류'}[c.service_scope]}</span></td><td>${a?unknown(s?.version):'—'}</td><td class="date-cell">${unknown(s?.source_updated_at?.slice(0,10))}</td><td>${s?.rating!=null?ratingLabel(s.rating)+' / 5':'—'}<small class="rating-count">${state.platform==='app_store'?'평점':'리뷰'} 수 ${countLabel(state.platform==='app_store'?s?.rating_count:s?.review_count)}</small></td>${state.platform==='play_store'?`<td>${unknown(s?.downloads_text)}</td>`:''}<td class="latest-notes-cell">${s?.latest_notes?`<button class="notes-toggle" data-notes="${escape(a.id)}" aria-expanded="false" aria-controls="notes-${escape(a.id)}">▶ 업데이트 내용 보기</button>`:'제공된 설명 없음'}</td><td>${a?.job_status?badge(a.job_status):a?.last_error_message?badge('failed'):Number(a?.change_count)>0?'<span class="badge changed">변경 있음</span>':s?badge((s.quality||s.normalized_payload?.quality)==='partial'?'partial':'succeeded'):'<span class="badge">수집 전</span>'}</td><td class="date-cell">${a?.last_success_at?escape(date(a.last_success_at)):'—'}${Number(a?.missing_count)>0?`<small>과거 릴리즈 ${a.missing_count}개 보존</small>`:''}</td><td><div class="row-actions">${a?`<button class="icon-button" data-detail="${a.id}" aria-label="${escape(c.name)} 이력 보기">${icon('Clock3')}</button>`:''}${state.user&&!c.archived_at?`<button class="icon-button" data-collect="${c.id}" aria-label="${escape(c.name)} 수집">${icon('RefreshCw')}</button><button class="icon-button" data-edit="${c.id}" aria-label="${escape(c.name)} 수정">${icon('Pencil')}</button><button class="icon-button danger" data-archive="${c.id}" aria-label="${escape(c.name)} 보관">${icon('Archive')}</button>`:''}</div></td></tr>${s?.latest_notes?`<tr id="notes-${escape(a.id)}" class="expanded-notes" hidden><td colspan="${9+(state.platform==='play_store'?1:0)+(state.page==='manage'?1:0)}"><div class="expanded-notes-heading"><strong>${escape(c.name)} · 업데이트 내용</strong><button class="text-button" data-notes="${escape(a.id)}" aria-expanded="false" aria-controls="notes-${escape(a.id)}">접기</button></div><p class="release-notes">${escape(s.latest_notes)}</p></td></tr>`:''}`;
  }).join('')}</tbody></table></div>`;
}
function automationView(){
 const a=state.automation;
 return `<section class="data-panel automation-panel"><h2>매일 오전 9시 자동 수집</h2><p>한국 시간 오전 9시부터 일일 수집을 시작합니다. Supabase가 5분마다 서버를 호출해 대기 작업과 재시도를 처리하므로 웹을 열어 둘 필요가 없습니다.</p><p>순위 기준은 대한민국 · 인기 무료 · iPhone 여행 / Google Play 여행 및 지역정보입니다.</p><dl><dt>데이터 저장 준비</dt><dd>${a?.schemaReady?'완료':'설정 필요'}</dd><dt>Supabase 자동 실행</dt><dd>${a?.schedulerInstalled?'등록됨':'설정 필요'}</dd><dt>최근 서버 자동 실행</dt><dd>${a?.lastTick?`${escape(date(a.lastTick.started_at))} · ${escape({succeeded:'실행 완료 (항목별 결과는 수집 이력 확인)',running:'실행 중',failed:'실행 오류'}[a.lastTick.status]||a.lastTick.status)}`:'아직 확인되지 않았습니다.'}</dd></dl><button class="button primary" data-automation-install>자동 수집 설정 적용</button><button class="button secondary" data-automation-schema>데이터 저장 준비만 적용</button><button class="button secondary" data-reload>상태 새로고침</button><p class="field-note">기존 Vercel 환경 변수를 사용해 DB 테이블과 Supabase Cron을 설정합니다. 비밀번호를 입력할 필요가 없습니다. 등록 후 5분 내 최근 실행 시각을 확인해 주세요. 최신 기록은 작업별 완료 시점에 반영됩니다.</p><hr><h2>2026년 7월 9일 기록 가져오기</h2><p>App Store 12개 · 과거 버전 249개. Play Store는 가져오기에서 제외하고 현재 수집부터 누적합니다. 현재 등록된 앱과 연결해 가져옵니다. 기존 최신 정보는 유지하고 과거 기록과 설명을 누적합니다.</p><button class="button secondary" data-import-july ${a?.schemaReady?'':'disabled'}>7월 9일 자료 연결 · 가져오기</button><p class="field-note">반복 실행해도 같은 자료를 중복 저장하지 않습니다. 이름이 다른 앱은 직접 연결할 수 있습니다.</p></section>`;
}
async function applyAutomation(scheduler){
 if(needsLogin())return;
 const button=$(scheduler?'[data-automation-install]':'[data-automation-schema]');button.disabled=true;
 try{state.automation=await post('/automation/'+(scheduler?'install':'schema'));render();toast(scheduler?'자동 실행을 등록했습니다. 5분 후 최근 실행을 확인해 주세요.':'데이터 저장 준비를 완료했습니다.');}
 catch(error){toast(error.message,true);}finally{button.disabled=false;}
}
async function importJuly(){
 if(needsLogin())return;
 try{
  const data=await api('/imports/july');
  modal('7월 9일 자료 연결',`<form id="report-import-form" class="form"><p>스토어 링크가 없는 보고서입니다. 이름·플랫폼을 확인하고 같은 앱에 연결해 주세요. 연결하지 않은 항목은 건너뜁니다.</p><p id="import-progress" role="status" aria-live="polite"></p><div class="report-mappings">${data.rows.map(r=>`<label>${escape(r.name)} · ${r.platform==='app_store'?'App Store':'Play Store'} · 기록 ${r.releases}개${r.importedId?' (가져옴)':''}<select name="${escape(r.key)}" ${r.importedId?'disabled':''}><option value="">건너뛰기</option>${data.apps.filter(a=>a.platform===r.platform).map(a=>`<option value="${a.id}" ${(r.importedId||r.suggestedId)===a.id?'selected':''}>${escape(a.name)} · ${escape(a.country)} · ${escape(a.external_id)}</option>`).join('')}</select></label>`).join('')}</div><p class="form-error" role="alert"></p><button class="button primary">선택한 기록 가져오기</button></form>`,true);
  $('#report-import-form').onsubmit=async e=>{
   e.preventDefault();const form=e.target,button=form.querySelector('button');
   const mappings=[...new FormData(form)].filter(([,v])=>v).map(([key,appId])=>({key,appId}));
   const selects=[...form.querySelectorAll('select:not(:disabled)')],done=new Set();
   button.disabled=true;selects.forEach(el=>el.disabled=true);form.querySelector('.form-error').textContent='';
   try{
    const result=await importInSteps(mappings,async mapping=>{
     try{return await api('/imports/july',{method:'POST',body:JSON.stringify({mappings:[mapping]}),signal:AbortSignal.timeout(90000)});}
     catch(error){if(error.name==='TimeoutError'||error.name==='AbortError')throw new Error('서버 응답 시간이 초과되었습니다. 완료된 앱은 보존됩니다. 잠시 후 다시 가져오기를 누르면 이미 저장된 항목은 건너뜁니다.');throw error;}
    },progress=>{
     if(progress.done)done.add(progress.mapping.key);
     const row=data.rows.find(r=>r.key===progress.mapping.key);
     form.querySelector('#import-progress').textContent=`${progress.completed} / ${progress.total}개 완료 · ${row.name} ${row.platform==='app_store'?'App Store':'Play Store'} ${progress.done?'저장 완료':'저장 중…'} — 이 창을 열어 두세요.`;
     button.textContent=`가져오는 중 (${progress.completed}/${progress.total})`;
    });
    $('#modal').close();await loadData();toast(`${result.imported}개 앱의 과거 기록을 가져왔습니다. 기존 가져오기 ${result.skipped}개는 유지했습니다.`);
   }catch(error){form.querySelector('.form-error').textContent=`${error.message} 완료된 항목은 유지되며, 다시 시도하면 남은 항목을 처리합니다.`;}
   finally{button.disabled=false;button.textContent='선택한 기록 가져오기';selects.forEach(el=>el.disabled=done.has(el.name));}
  };

 }catch(error){toast(error.message,true);}
}
function runsView(){
  return `<section class="data-panel"><div class="panel-heading"><h2>수집 실행 기록</h2><button class="button secondary small" data-reload>${icon('RefreshCw')} 새로고침</button></div>${state.runs.length?`<div class="run-list">${state.runs.map(r=>`<details class="run-row"><summary><span class="run-icon">${icon('RefreshCw')}</span><div><strong>${label[r.trigger_type]} 수집</strong><small>${date(r.created_at)}</small></div>${badge(r.status)}<span class="run-count">성공 ${r.success_count} / 실패 ${r.failure_count} / 전체 ${r.total_count}</span>${icon('ChevronDown')}</summary><div class="run-details">${r.items.length?r.items.map(i=>`<div><strong>${escape(i.name)} · ${i.platform==='app_store'?'App Store':'Play Store'}</strong>${badge(i.status)}<p>${escape(i.error || '오류 없음')}</p></div>`).join(''):'JSON 데이터 이전 작업입니다.'}</div></details>`).join('')}</div>`:`<div class="empty-state"><div class="empty-icon">${icon('Clock3')}</div><h2>아직 수집 기록이 없어요</h2><p>경쟁사를 등록하고 수집하면 실행 상태와 결과가 여기에 표시됩니다.</p></div>`}<div class="table-footer"><button class="text-button" data-runs-prev ${state.runOffset===0?'disabled':''}>이전 50건</button><span>${state.runOffset+1}부터 최대 50건</span><button class="text-button" data-runs-next ${state.runs.length<50?'disabled':''}>다음 50건</button></div></section>`;
}
function render(){
  if(location.pathname==='/content-monitor'){ $('#app').innerHTML=monitorView(state.user);initIcons();bind();bindMonitor(navigate);document.title="콘텐츠 모니터링 · Hyoseok's Automation";return;}
  if(location.pathname==='/aviation'){ $('#app').innerHTML=aviationView(state.user);initIcons();bind();bindAviation({user:state.user,api,render});document.title="항공 데이터 자동화 · Hyoseok's Automation";return;}
  $('#app').innerHTML=location.pathname==='/'?home():shell();initIcons();bind();
  document.title=location.pathname==='/'?"Hyoseok's Automation · 업무 자동화":"경쟁사 앱 업데이트 · Hyoseok's Automation";
}
function bind(){
  bindRankTooltips();
  $('[data-monitor-launch]')?.addEventListener('click',()=>navigate('/content-monitor'));
  $('[data-aviation-launch]')?.addEventListener('click',()=>navigate('/aviation'));
  $('[data-aviation-check]')?.addEventListener('click',aviationCheck);
  document.querySelectorAll('[data-home]').forEach(e=>e.onclick=event=>{event.preventDefault();navigate('/');});
  document.querySelectorAll('[data-launch]').forEach(e=>e.onclick=()=>navigate('/competitor-analyzer'));
  document.querySelectorAll('[data-login]').forEach(e=>e.onclick=account);
  document.querySelectorAll('[data-add]').forEach(e=>e.onclick=()=>competitorForm());
  document.querySelectorAll('[data-edit]').forEach(e=>e.onclick=()=>competitorForm(state.competitors.find(c=>c.id===e.dataset.edit)));
  document.querySelectorAll('[data-archive]').forEach(e=>e.onclick=()=>archive(e.dataset.archive));
  document.querySelectorAll('[data-collect]').forEach(e=>e.onclick=()=>collect(e.dataset.collect));
  document.querySelectorAll('[data-collect-all]').forEach(e=>e.onclick=()=>collect());
  document.querySelectorAll('[data-detail]').forEach(e=>e.onclick=()=>detail(e.dataset.detail));
  document.querySelectorAll('[data-export]').forEach(e=>e.onclick=exportForm);
  $('[data-automation-install]')?.addEventListener('click',()=>applyAutomation(true));
  $('[data-automation-schema]')?.addEventListener('click',()=>applyAutomation(false));
  $('[data-import-july]')?.addEventListener('click',importJuly);
  $('[data-rank-refresh]')?.addEventListener('click',()=>loadData(true));
  $('#rank-platform')?.addEventListener('change',e=>{state.rankPlatform=e.target.value;state.rankApp='all';render();});
  $('#rank-days')?.addEventListener('change',e=>{state.rankDays=e.target.value==='custom'?'custom':Number(e.target.value);if(state.rankDays==='custom'){state.rankFrom=state.rankings?.from||'';state.rankTo=state.rankings?.to||'';render();}else loadData();});
  document.querySelectorAll('[data-rank-app],[data-rank-all]').forEach(input=>input.addEventListener('change',()=>{
    if(input.hasAttribute('data-rank-all'))document.querySelectorAll('[data-rank-app]').forEach(box=>box.checked=input.checked);
    const boxes=[...document.querySelectorAll('[data-rank-app]')];state.rankApp=boxes.filter(box=>box.checked).map(box=>box.value);
    if(state.rankApp.length===boxes.length)state.rankApp='all';
    const value=input.value,isAll=input.hasAttribute('data-rank-all');render();
    const next=isAll?$('[data-rank-all]'):[...document.querySelectorAll('[data-rank-app]')].find(box=>box.value===value);if(next){next.closest('details').open=true;next.focus();}
  }));
  $('#rank-period')?.addEventListener('submit',e=>{e.preventDefault();const fields=new FormData(e.target);state.rankFrom=fields.get('from');state.rankTo=fields.get('to');if(!state.rankFrom||!state.rankTo||state.rankFrom>state.rankTo){toast('시작일과 종료일을 확인해 주세요.',true);return;}loadData();});
  document.querySelectorAll('[data-page]').forEach(e=>e.onclick=()=>{state.page=e.dataset.page;state.archived=false;state.runOffset=0;render();loadData();});
  document.querySelectorAll('[data-platform]').forEach(e=>e.onclick=()=>{state.platform=e.dataset.platform;render();});
  document.querySelectorAll('[data-slide]').forEach(e=>e.onclick=()=>slide(Number(e.dataset.slide)));
  document.querySelectorAll('[data-select-card]').forEach(e=>e.onclick=()=>slide(Number(e.dataset.selectCard)-state.selectedCard));
  $('.card-track')?.addEventListener('keydown',e=>{if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){e.preventDefault();slide(['ArrowRight','ArrowDown'].includes(e.key)?1:-1);}});
  $('.card-track')?.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&Math.abs(e.deltaY)>15){e.preventDefault();if(!slide.lock){slide(Math.sign(e.deltaY));slide.lock=true;setTimeout(()=>slide.lock=false,500);}}},{passive:false});
  $('.card-track')?.addEventListener('scroll',event=>{const track=event.currentTarget;if(!track.isConnected)return;const cards=[...track.children];state.selectedCard=cards.reduce((best,c,i)=>Math.abs(c.offsetLeft-cards[0].offsetLeft-track.scrollLeft)<Math.abs(cards[best].offsetLeft-cards[0].offsetLeft-track.scrollLeft)?i:best,0);document.querySelectorAll('[data-select-card]').forEach((e,i)=>{e.classList.toggle('selected',i===state.selectedCard);e.setAttribute('aria-pressed',String(i===state.selectedCard));});});
  $('#search')?.addEventListener('input',e=>{state.search=e.target.value;$('#table-content').innerHTML=tableContent();initIcons();bindTable();});
  $('#scope')?.addEventListener('change',e=>{state.scope=e.target.value;render();});
  $('#status')?.addEventListener('change',e=>{state.status=e.target.value;render();});
  $('#archived')?.addEventListener('change',e=>{state.archived=e.target.checked;loadData();});
  $('[data-menu]')?.addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
  $('[data-setup]')?.addEventListener('click',setupHelp);
  $('[data-help]')?.addEventListener('click',help);
  $('[data-reload]')?.addEventListener('click',()=>loadData(true));
  $('[data-runs-prev]')?.addEventListener('click',()=>{state.runOffset=Math.max(0,state.runOffset-50);loadData();});
  $('[data-runs-next]')?.addEventListener('click',()=>{state.runOffset+=50;loadData();});
  bindTable();
}
function bindTable(){
  document.querySelectorAll('[data-notes]').forEach(button=>button.onclick=()=>{
    const row=document.getElementById('notes-'+button.dataset.notes);row.hidden=!row.hidden;
    document.querySelectorAll('[data-notes]').forEach(control=>{if(control.dataset.notes===button.dataset.notes){control.setAttribute('aria-expanded',String(!row.hidden));if(control.classList.contains('notes-toggle'))control.textContent=row.hidden?'▶ 업데이트 내용 보기':'▼ 업데이트 내용 접기';}});
  });
  document.querySelectorAll('.icon-button[aria-label]').forEach(button=>{
    const action=button.hasAttribute('data-detail')?'릴리즈 이력과 시점별 수치 확인':button.hasAttribute('data-collect')?'최신 스토어 정보 수집':button.hasAttribute('data-edit')?'경쟁사 이름과 스토어 링크 수정':button.hasAttribute('data-archive')?'경쟁사 보관 · 기존 기록은 유지':'';
    button.title=action||button.getAttribute('aria-label');
  });
  document.querySelectorAll('#table-content [data-add]').forEach(e=>e.onclick=()=>competitorForm());
  document.querySelectorAll('#table-content [data-detail]').forEach(e=>e.onclick=()=>detail(e.dataset.detail));
  document.querySelectorAll('#table-content [data-edit]').forEach(e=>e.onclick=()=>competitorForm(state.competitors.find(c=>c.id===e.dataset.edit)));
  document.querySelectorAll('#table-content [data-collect]').forEach(e=>e.onclick=()=>collect(e.dataset.collect));
  document.querySelectorAll('#table-content [data-archive]').forEach(e=>e.onclick=()=>archive(e.dataset.archive));
  document.querySelectorAll('[data-move]').forEach(e=>e.onclick=()=>move(e.dataset.move,Number(e.dataset.direction)));
  document.querySelectorAll('tr[draggable]').forEach(e=>{
    e.ondragstart=event=>{event.dataTransfer.setData('text/plain',e.dataset.row);};
    e.ondragover=event=>event.preventDefault();
    e.ondrop=event=>{event.preventDefault();const id=event.dataTransfer.getData('text/plain');const ids=state.competitors.filter(c=>!c.archived_at).map(c=>c.id);const from=ids.indexOf(id),to=ids.indexOf(e.dataset.row);if(from>=0&&to>=0){ids.splice(from,1);ids.splice(to,0,id);saveOrder(ids);}};
  });
}
function slide(delta){
  state.selectedCard=(state.selectedCard+delta+3)%3;
  const track=$('.card-track'),card=track.children[state.selectedCard];
  track.scrollTo({left:card.offsetLeft-track.children[0].offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  document.querySelectorAll('[data-select-card]').forEach((e,i)=>{e.classList.toggle('selected',i===state.selectedCard);e.setAttribute('aria-pressed',String(i===state.selectedCard));});
}
let loadGeneration=0;
const readApi=path=>api((state.user?'':'/public')+path);
async function loadData(show=false){
  if(['/aviation','/content-monitor'].includes(location.pathname)){render();return;}
  if(!state.config?.database)return;
  const generation=++loadGeneration,page=state.page;
  const update=fn=>data=>{if(generation===loadGeneration){fn(data);render();}};
  const tasks=[];
  if(['dashboard','manage'].includes(page)||location.pathname==='/')tasks.push(readApi('/competitors?archived='+state.archived).then(update(data=>{state.competitors=data.competitors;})));
  if(['rankings','dashboard'].includes(page)&&location.pathname!=='/')tasks.push(readApi('/rankings?'+(state.rankDays==='custom'?new URLSearchParams({from:state.rankFrom,to:state.rankTo}):'days='+state.rankDays)).then(update(data=>{state.rankings=data;})));
  if(state.user&&page==='history')tasks.push(api('/collections?offset='+state.runOffset).then(update(data=>{state.runs=data.runs;})));
  if(state.user&&(page==='setup'||!state.automation))tasks.push(api('/automation').then(update(data=>{state.automation=data;})));
  const results=await Promise.allSettled(tasks);
  if(generation!==loadGeneration)return;
  const failed=results.find(r=>r.status==='rejected');
  if(failed)toast(failed.reason.message,true);
  else if(show)toast('최신 상태를 불러왔습니다.');
  resumeCollection();
}
// One awaited request per app; reopening the dashboard resumes persisted jobs.
let collecting=false, collectionRetryAt=0;
function hasPending(){return state.competitors.some(c=>c.apps.some(a=>a.job_status));}
async function resumeCollection(){
  if(collecting || Date.now()<collectionRetryAt || !state.user || document.hidden || location.pathname==='/' || !hasPending())return;
  collecting=true;
  try {
    while(state.user && !document.hidden && location.pathname!=='/' && hasPending()) {
      const result=await post('/collections/process');
      await loadData();
      if(!result.processed)break; // Another invocation owns the lease or a retry is delayed.
    }
  } catch(error){collectionRetryAt=Date.now()+30000;toast(error.message,true);}
  finally{collecting=false;}
}
function modal(title,content,wide=false){
  const d=$('#modal');d.className=wide?'wide':'';
  d.innerHTML=`<div class="modal-heading"><div><span class="eyebrow">HYOSEOK'S AUTOMATION</span><h2 id="modal-title">${escape(title)}</h2></div><button class="icon-button" data-close aria-label="닫기">${icon('X')}</button></div>${content}`;
  d.setAttribute('aria-labelledby','modal-title');if(!d.open)d.showModal();d.querySelector('[data-close]').onclick=()=>d.close();initIcons();
}
function setupHelp(){
  modal('서비스 연결 안내',`<div class="help-content"><p>실제 수집과 저장을 위해 아래 서버 설정이 필요합니다.</p><ol><li>Supabase 프로젝트와 관리자 계정을 생성합니다.</li><li>데이터베이스 마이그레이션을 실행합니다.</li><li>Supabase URL·키, DB 연결, 관리자 이메일을 환경 변수에 등록합니다.</li><li>Vercel 배포 주소를 APP_ORIGIN으로 설정합니다.</li><li>수집 화면을 열면 대기 작업이 자동으로 진행됩니다. 정기 수집에는 CRON_SECRET을 설정합니다.</li></ol><p class="muted-text">구체적인 명령은 저장소의 README.md에 있습니다. 비밀번호나 서버 키를 이 화면에 입력하지 마세요.</p></div>`);
}
function help(){modal('기록을 모으는 가장 간단한 방법',`<div class="help-content"><ol><li><strong>경쟁사 등록</strong><p>경쟁사명과 공식 스토어 링크를 입력합니다.</p></li><li><strong>수집과 비교</strong><p>수동 수집 또는 하루 한 번 자동 수집으로 변화를 확인합니다.</p></li><li><strong>이력 확인</strong><p>앱 이름을 선택하면 릴리즈, 설명 개정본과 시점별 수치를 조회할 수 있습니다.</p></li></ol><p>‘부분 성공’은 일부 필드나 버전 기록을 확인하지 못한 상태입니다. 이전 정상 기록은 계속 보존됩니다.</p><p>‘스토어 응답에서 미확인’은 실제 삭제일이 아니라 수집 시점의 관측 결과입니다.</p></div>`);}
async function account(){
  if(state.user){await post('/auth/logout');resetAviation();state.user=null;state.competitors=[];state.runs=[];state.rankings=null;state.automation=null;state.page='dashboard';state.archived=false;render();await loadData();toast('로그아웃했습니다.');return;}
  if(!state.config?.authentication || !state.config?.database || !state.config?.origin)return setupHelp();
  modal('관리자 로그인',`<form id="login-form" class="form"><p class="muted-text">등록된 관리자 계정으로 로그인해 주세요.</p><label>이메일<input name="email" type="email" required autocomplete="username" placeholder="you@example.com"></label><label>비밀번호<input name="password" type="password" required autocomplete="current-password"></label><p class="form-error" role="alert"></p><button class="button primary full">로그인 ${icon('ArrowRight')}</button></form>`);
  $('#login-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{const result=await post('/auth/login',Object.fromEntries(new FormData(e.target)));state.user=result.user;$('#modal').close();await loadData();toast('로그인했습니다.');}catch(error){e.target.querySelector('.form-error').textContent=error.message;}finally{button.disabled=false;}};
}
function needsLogin(){if(!state.user){account();return true;}return false;}
function competitorForm(c){
  if(needsLogin())return;
  const link=p=>c?.apps.find(a=>a.platform===p)?.store_url || '';
  modal(c?'경쟁사 수정':'새 경쟁사 등록',`<form id="competitor-form" class="form"><label>경쟁사명 <span class="required">*</span><input name="name" maxlength="120" required placeholder="예: 모니터링할 서비스 이름" value="${escape(c?.name||'')}"></label><label>서비스 구분<select name="service_scope"><option value="domestic" ${c?.service_scope==='domestic'?'selected':''}>국내</option><option value="global" ${c?.service_scope==='global'?'selected':''}>국외</option><option value="unknown" ${c?.service_scope==='unknown'?'selected':''}>미분류</option></select></label><label>App Store 링크<input name="app_store" type="url" placeholder="https://apps.apple.com/kr/app/…/id…" value="${escape(link('app_store'))}"></label><label>Play Store 링크<input name="play_store" type="url" placeholder="https://play.google.com/store/apps/details?id=…" value="${escape(link('play_store'))}"></label><p class="field-note">둘 중 하나 이상의 스토어 링크를 입력해 주세요.</p><label class="checkbox-label"><input name="auto_collect" type="checkbox" ${c?.auto_collect!==false?'checked':''}> 하루 한 번 자동 수집</label><p class="form-error" role="alert"></p><button class="button primary full">${c?'변경 사항 저장':'등록하고 첫 수집 시작'}</button></form>`);
  $('#competitor-form').onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.auto_collect=e.target.elements.auto_collect.checked;const button=e.target.querySelector('button');button.disabled=true;try{await post(c?'/competitors/'+c.id:'/competitors',data,c?'PATCH':'POST');$('#modal').close();await loadData();toast(c?'경쟁사 정보를 저장했습니다.':'등록했습니다. 수집을 시작합니다.');}catch(error){e.target.querySelector('.form-error').textContent=error.message;}finally{button.disabled=false;}};
}
async function collect(id){
  if(needsLogin()||state.busy)return;
  state.busy=true;try{await post(id?`/competitors/${id}/collect`:'/collections');toast('수집을 요청했습니다. 진행 상태는 자동으로 갱신됩니다.');await loadData();}catch(error){toast(error.message,true);}finally{state.busy=false;}
}
function archive(id){
  const c=state.competitors.find(c=>c.id===id);
  modal('경쟁사 보관',`<div class="help-content"><p><strong>${escape(c.name)}</strong>을 활성 목록에서 보관할까요?</p><p>자동 수집은 중단되며 기존 스냅샷과 릴리즈 이력은 삭제되지 않습니다.</p><button class="button danger-button full" id="archive-confirm">보관하기</button></div>`);
  $('#archive-confirm').onclick=async()=>{try{await post('/competitors/'+id,{},'DELETE');$('#modal').close();loadData();toast('보관했습니다. 경쟁사 관리에서 보관 포함으로 조회할 수 있습니다.');}catch(error){toast(error.message,true);}};
}
function move(id,direction){const ids=state.competitors.filter(c=>!c.archived_at).map(c=>c.id);const index=ids.indexOf(id),next=index+direction;if(next<0||next>=ids.length)return;[ids[index],ids[next]]=[ids[next],ids[index]];saveOrder(ids);}
async function saveOrder(ids){try{await post('/competitors/reorder',{ids});await loadData();toast('표시 순서를 저장했습니다.');}catch(error){toast(error.message,true);}}
async function detail(id,query='',offset=0){
  try{
    const data=await readApi(`/store-apps/${id}/history?${query}${query?'&':''}offset=${offset}`);
    const c=data.competitor;
    const metricSnapshots=data.snapshots.filter(s=>{const day=new Date(new Date(s.collected_at).getTime()+9*3600000).toISOString().slice(0,10);return day!=='2026-07-09'||[s.rating,s.rating_count,s.review_count,s.downloads_text].some(value=>value!=null&&value!=='');});
    const params=new URLSearchParams(query);
    modal(c?.name || '앱 이력',`<div class="detail-body"><div class="detail-platform"><span class="scope-chip">${data.app.platform==='app_store'?'App Store':'Play Store'}</span><a href="${escape(data.app.store_url)}" target="_blank" rel="noopener noreferrer">스토어 열기 ${icon('ExternalLink')}</a></div>
    ${c.apps.length>1?`<label class="connection-picker">수집 대상 · 이전 연결 포함<select id="history-connection">${c.apps.map(a=>`<option value="${a.id}" ${a.id===id?'selected':''}>${a.platform==='app_store'?'App Store':'Play Store'} · ${escape(a.external_id)} · ${escape(a.country)}${a.is_active?'':' (이전 연결)'}</option>`).join('')}</select></label>`:''}
    ${data.app.last_error_message?`<div class="notice compact"><p>${escape(data.app.last_error_message)}</p></div>`:''}
    ${data.snapshots[0]?.normalized_payload?.warning?`<div class="notice compact"><p>${escape(data.snapshots[0].normalized_payload.warning)}</p></div>`:''}
    <form id="history-filter" class="date-filter"><label>시작일<input type="date" name="from" value="${escape(params.get('from')||'')}"></label><label>종료일<input type="date" name="to" value="${escape(params.get('to')||'')}"></label><button class="button secondary small">기간 조회</button></form>
    <div class="detail-tabs"><button data-detail-tab="releases" class="selected">릴리즈 이력</button><button data-detail-tab="snapshots">시점별 수치</button><button data-detail-tab="changes">변경 이벤트</button></div>
    <div id="detail-releases">${data.releases.length?data.releases.map(r=>`<article class="release-entry release-card"><div class="release-top"><div><strong>업데이트 버전 : ${r.version?'v'+escape(r.version):'알 수 없음'}</strong><div class="release-published">업데이트 일자 : <strong>${r.release_date?escape(String(r.release_date).slice(0,10).replaceAll('-','.')):'알 수 없음'}</strong></div></div><span class="badge succeeded">마지막 수집일 ${date(r.last_seen_at)}</span></div>${r.revisions.map((n,i)=>`<section class="release-description"><h3>[업데이트 내용] ${r.revisions.length>1?`· 개정본 ${r.revisions.length-i}`:''}</h3><p class="release-notes">${escape(n.notes||'제공된 설명 없음')}</p></section>`).join('')}</article>`).join(''):'<p class="detail-empty">해당 기간에 관측된 릴리즈가 없습니다.</p>'}</div>
    <div id="detail-snapshots" hidden>${ratingChart(data.snapshots,c.name)}<div class="table-scroll"><table><thead><tr><th>수집 시각</th><th>평점</th><th>평가 수</th><th>리뷰 수</th><th>다운로드 구간</th></tr></thead><tbody>${metricSnapshots.map(s=>`<tr><td>${date(s.collected_at)}</td><td>${ratingLabel(s.rating)}</td><td>${unknown(s.rating_count)}</td><td>${unknown(s.review_count)}</td><td>${unknown(s.downloads_text)}</td></tr>`).join('')}</tbody></table>${!metricSnapshots.length?'<p class="detail-empty">표시할 수치가 없습니다.</p>':''}</div></div>
    <div id="detail-changes" hidden>${data.changes.map(e=>`<article class="release-entry"><strong>${escape(e.field)}</strong><span class="release-meta"> · ${date(e.occurred_at)}</span><p class="release-notes"><del>${e.field==='rating'?ratingLabel(e.old_value):escape(e.old_value??'알 수 없음')}</del><br>${e.field==='rating'?ratingLabel(e.new_value):escape(e.new_value??'알 수 없음')}</p></article>`).join('')||'<p class="detail-empty">해당 기간의 변경 이벤트가 없습니다.</p>'}</div>
    <div class="detail-pagination"><button class="text-button" id="history-prev" ${offset===0?'disabled':''}>이전</button><span>${offset+1}부터 항목별 최대 ${data.limit}건</span><button class="text-button" id="history-next" ${Math.max(data.releases.length,data.snapshots.length,data.changes.length)<data.limit?'disabled':''}>다음</button></div></div>`,true);
    bindChartTooltip($('#detail-snapshots'));
    $('#history-filter').onsubmit=e=>{e.preventDefault();const q=new URLSearchParams();for(const [k,v]of new FormData(e.target))if(v)q.set(k,v);detail(id,q.toString());};
    $('#history-connection')?.addEventListener('change',e=>detail(e.target.value,query));
    document.querySelectorAll('[data-detail-tab]').forEach(e=>e.onclick=()=>{document.querySelectorAll('[data-detail-tab]').forEach(b=>b.classList.toggle('selected',b===e));for(const t of ['releases','snapshots','changes'])$('#detail-'+t).hidden=t!==e.dataset.detailTab;});
    $('#history-prev').onclick=()=>detail(id,query,Math.max(0,offset-data.limit));$('#history-next').onclick=()=>detail(id,query,offset+data.limit);
  }catch(error){toast(error.message,true);}
}
function exportForm(){
  if(needsLogin())return;
  modal('데이터 내보내기',`<form id="export-form" class="form"><label>조회 범위<select name="mode"><option value="latest">최신 현황</option><option value="releases">전체 릴리즈 이력</option><option value="snapshots">기간별 스냅샷</option><option value="changes">변경 이벤트</option></select></label><div class="date-filter"><label>시작일<input name="from" type="date"></label><label>종료일<input name="to" type="date"></label></div><p class="field-note">최신 현황에는 기간이 적용되지 않습니다. 날짜를 비우면 전체 기간을 조회합니다.</p><label>파일 형식<select name="format"><option value="xlsx">Excel (.xlsx)</option><option value="html">HTML 보고서</option><option value="csv">CSV</option><option value="json">JSON</option><option value="markdown">Markdown</option></select></label><p class="form-error" role="alert"></p><button class="button primary full">${icon('Download')} 다운로드</button></form>`);
  $('#export-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{const params=new URLSearchParams();for(const[k,v]of new FormData(e.target))if(v)params.set(k,v);const response=await fetch('/api/export?'+params);if(!response.ok)await readApiResponse(response);const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1]||'export';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#modal').close();toast('내보내기 파일을 생성했습니다.');}catch(error){e.target.querySelector('.form-error').textContent=error.message;}finally{button.disabled=false;}};
}
render();
async function initialize(){
try {
  state.config=await api('/config');
  const initialLoad=loadData();
  if(state.config.authentication) {
    try{state.user=(await api('/auth/me',{},false)).user;}
    catch{try{await post('/auth/refresh');state.user=(await api('/auth/me',{},false)).user;}catch{/* Login required. */}}
  }
  if(state.user)await loadData();else await initialLoad;
}catch{toast('서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',true);}
}
initialize();
setInterval(()=>{if(state.user && !document.hidden && !$('#modal').open && !$('#search')?.matches(':focus') && location.pathname!=='/' && state.competitors.some(c=>c.apps.some(a=>a.job_status)))loadData();},5000);

async function aviationCheck(){
 if(needsLogin())return;
 modal('항공 데이터 · API 연결 확인',`<div class="help-content"><p>공식 월간 API의 출발·여객편을 조회합니다. 정기편과 부정기편의 전체 페이지를 확인하며, 최대 90초가 걸릴 수 있습니다.</p><p>조회가 완료되면 응답 항목을 모두 보관합니다. 검토가 필요한 행도 삭제하지 않으며, 확정 통계로 합산하지 않습니다. 기존 자동 실행이 설정되어 있으면 오전 9시 이후 실행 여유가 있는 회차에 하루 한 번 응답을 보관합니다. 이 API 자체에는 과거 연월·일별 조회가 없으며, 해당 자료는 항공정보포털 공개 통계 경로에서 별도로 수집합니다.</p><p>Vercel → Settings → Environment Variables에 <strong>INCHEON_API_SERVICE_KEY</strong>를 입력하고 재배포해 주세요.</p><button class="button primary" id="aviation-inspect">조회 및 응답 보관</button><div id="aviation-result" role="status" aria-live="polite"></div><hr><h3>보관된 월간 응답</h3><p>수치가 변경되면 새 응답으로 남기고, 동일 응답은 확인 횟수만 갱신합니다. 최신 50건을 표시합니다.</p><div id="aviation-archives"></div></div>`,true);
 const button=$('#aviation-inspect'),result=$('#aviation-result');
 const archives=$('#aviation-archives');
 async function showArchives(){
  try{
   const data=await api('/aviation/archives');
   if(!archives.isConnected)return;
   archives.innerHTML=data.archives.length?`<div class="table-scroll"><table><thead><tr><th>기준월</th><th>행 수</th><th>상태</th><th>마지막 확인</th><th>확인 횟수</th><th>응답</th></tr></thead><tbody>${data.archives.map(a=>`<tr><td>${a.months.map(escape).join(', ')||'미확인'}</td><td>${a.row_count}</td><td>${a.quality==='review_required'?'검토 필요':'응답 검증 완료 · 집계 기준 검토 중'}</td><td>${escape(date(a.last_seen_at))}</td><td>${a.check_count}</td><td><button class="button secondary small" data-aviation-archive="${escape(a.id)}">다운로드</button></td></tr>`).join('')}</tbody></table></div>`:'<p>아직 보관된 응답이 없습니다.</p>';
   archives.insertAdjacentHTML('beforeend',`<p>최근 자동 보관: ${data.checks?.length?data.checks.map(c=>escape(String(c.check_day).slice(0,10))+' · '+escape({running:'확인 중',succeeded:'보관 완료',failed:'실패 · 재시도 대기(일 최대 3회)'}[c.status]||c.status)).join('<br>'):'실행 기록 없음'}</p>`);
   archives.querySelectorAll('[data-aviation-archive]').forEach(el=>el.onclick=async()=>{
    el.disabled=true;
    try{const record=await api('/aviation/archives/'+el.dataset.aviationArchive);const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='aviation-response-'+record.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(error){toast(error.message,true);}finally{el.disabled=false;}
   });
  }catch(error){if(archives.isConnected)archives.textContent=error.message;}
 }
 void showArchives();

 button.onclick=async()=>{
  button.disabled=true;result.textContent='전체 페이지를 확인하고 있습니다…';
  try{
   const data=await post('/aviation/capture');
   result.innerHTML=`<p><strong>${data.status==='review_required'?'API 연결 성공 · 실적 구분 확인 필요':data.rowCount?'응답 확인 완료':'응답은 정상이지만 제공된 자료가 없습니다.'}</strong></p><p>확인 시각: ${escape(date(data.checkedAt))}</p><p>제공 기준월: ${data.months.map(m=>escape(m.slice(0,4)+'.'+m.slice(4))).join(', ')||'없음'}</p><p>전체 실적 ${data.rowCount.toLocaleString()}건 · 정기 ${data.groups[0].count.toLocaleString()}건 · 부정기 ${data.groups[1].count.toLocaleString()}건</p><p>국가·지역: ${data.countries.map(escape).join(', ')||'없음'}</p>${data.status==='review_required'?`<p>필드 누락·형식·조건 확인이 필요한 행 ${data.invalidRows?.count||0}건입니다. 식별 정보가 유효한 행 중 같은 조건에서 확인한 필드가 동일한 추가 행 ${data.duplicates.identical}건, 값이 다른 추가 행 ${data.duplicates.different}건입니다. 원인이 확인되기 전까지 합산·중복 제거는 하지 않고 응답을 검토 필요 상태로 보관합니다.</p><details><summary>진단 정보 보기 (유형별 최대 5개 · 인증키 제외)</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${escape(JSON.stringify({invalidRows:data.invalidRows,duplicates:data.duplicates},null,2))}</pre></details><button class="button secondary" id="aviation-download">진단 결과 다운로드</button>`:`<p>유임: ${countLabel(data.totals.totalEff)}명 / 무임: ${countLabel(data.totals.totalNff)}명 / 환승: ${countLabel(data.totals.totalTrf)}명</p>`}<p>${escape(data.scope)} 세 항목을 더한 총여객 수는 산출하지 않습니다.</p>`;
   result.insertAdjacentHTML('beforeend',`<p>${data.archive?'응답 보관 완료 · 동일 응답 확인 '+data.archive.check_count+'회':'빈 응답이므로 보관하지 않았습니다.'}</p>`);
   void showArchives();
   result.querySelector('#aviation-download')?.addEventListener('click',()=>{
    const report={checkedAt:data.checkedAt,status:data.status,months:data.months,groups:data.groups,rowCount:data.rowCount,invalidRows:data.invalidRows,duplicates:data.duplicates};
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='aviation-diagnostics.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   });
  }catch(error){result.textContent=error.message;}finally{button.disabled=false;}
 };
}
