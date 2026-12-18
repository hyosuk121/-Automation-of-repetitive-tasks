import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portalPeriods,portalCoverage} from '../lib/airportal-periods.js';
test('daily backfill has an inclusive 2021 boundary and the existing eight-day publication lag',()=>{
 assert.deepEqual(portalPeriods('daily',new Date('2021-01-10T00:00:00Z')),['20210102','20210101']);
 assert.deepEqual(portalPeriods('daily',new Date('2021-01-08T00:00:00Z')),[]);
});
test('coverage distinguishes interior holes, source absence, failures, review and unattempted dates',()=>{
 const rows=[{kind:'daily',period:'20210106',status:'observed'},{kind:'daily',period:'20210103',status:'observed'},{kind:'daily',period:'20210102',status:'review_required'}];
 const checks=[{kind:'daily',period:'20210105',status:'unavailable'},{kind:'daily',period:'20210104',status:'failed'}];
 const coverage=portalCoverage('daily',rows,checks,new Date('2021-01-14T00:00:00Z'));
 assert.equal(coverage.expected,6);assert.equal(coverage.stored,3);assert.equal(coverage.missing,3);assert.equal(coverage.review,1);
 assert.deepEqual(coverage.gaps.map(g=>g.status),['unavailable','failed','review_required','pending']);
 assert.equal(coverage.gaps[1].from,'20210104');
});
