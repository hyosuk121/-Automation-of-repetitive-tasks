import {test} from 'node:test';
import assert from 'node:assert/strict';
import {periodsInRange,lineChart,chartValue} from '../web/aviation-lines.js';
const rows=[{period:'20240228',status:'observed',countries:[{code:'JP',value:0}]},{period:'20240301',status:'observed',countries:[{code:'JP',value:5}]}];
test('date ranges include leap day as missing, preserve zero and break chart lines',()=>{
 const selected=periodsInRange(rows,'daily',{mode:'range',from:'2024-02-28',to:'2024-03-01'});
 assert.deepEqual(selected.map(r=>r.period),['20240228','20240229','20240301']);assert.equal(chartValue(selected[1],'JP'),null);assert.equal(chartValue(selected[0],'JP'),0);
 const html=lineChart(selected,['JP'],'daily');assert.match(html,/0명/);assert.match(html,/5명/);const path=html.match(/<path d="([^"]*)"/)[1];assert.equal((path.match(/M/g)||[]).length,2);assert.equal(path.includes('L'),false);
});
test('monthly range, custom recent counts and invalid date bounds',()=>{
 const monthly=[{period:'202501',status:'observed',countries:[]}];assert.deepEqual(periodsInRange(monthly,'monthly',{span:3}).map(r=>r.period),['202411','202412','202501']);
 assert.throws(()=>periodsInRange(rows,'daily',{mode:'range',from:'2024-03-01',to:'2024-02-28'}),/시작일/);
 assert.throws(()=>periodsInRange(rows,'daily',{mode:'range',from:'2024-02-30',to:'2024-03-01'}),/유효한/);
 assert.throws(()=>periodsInRange(rows,'daily',{span:1.5}),/최근 기간/);
 assert.match(lineChart(rows,[],'daily'),/국가를 선택/);
});
