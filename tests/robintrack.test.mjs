import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {checkIndex, checkValues, fromQuery, queryFor, selection, starterArchive, tickerList, viewRows, dailyCsv, plotPath, ranked, summary} from '../web/robintrack/model.mjs';
import {presets,story} from '../web/robintrack/config.mjs';

const data = new URL('../web/robintrack/',import.meta.url);
const json = path => JSON.parse(readFileSync(new URL(path,data),'utf8'));
const rows = json('starter.json');
const {index} = starterArchive(rows);

test('observed opening story has 36 UTC dates and three genuine changes of rank',() => {
  assert.equal(rows.length,36);
  assert.equal(rows[0].date,story.from);
  assert.equal(rows.at(-1).date,story.to);
  assert.equal(rows.find(r=>r.CCL>r.AMZN).date,'2020-03-20');
  assert.equal(rows.find(r=>r.RCL>r.AMZN).date,'2020-03-25');
  assert.equal(rows.find(r=>r.NCLH>r.AMZN).date,'2020-03-25');
  assert.deepEqual(ranked(story.symbols,rows.at(-1)),['CCL','NCLH','RCL','AMZN']);
  assert.equal(summary(rows,'NCLH').change,118629);
  assert.equal(rows.at(-1).RCL-rows.at(-1).AMZN,1617);
});

test('public comparison URLs round-trip symbols, period, selected day and dots',() => {
  const expanded = checkIndex({...index,symbols:{...index.symbols,'OTHER.B':'a','PKD~':'a'}});
  const request = {from:story.from,to:story.to,symbols:['OTHER.B','PKD~'],date:'2020-03-02'};
  assert.deepEqual(fromQuery(queryFor(request,request.date),expanded),request);
  assert.deepEqual(tickerList(' nclh, AmZN nclh, ,'),['NCLH','AMZN']);
  assert.equal(fromQuery('',index).date,story.to);
  assert.throws(()=>fromQuery('?symbols=%3Dformula',index));
  assert.throws(()=>fromQuery('?symbols=',index));
  assert.throws(()=>fromQuery('?date=2020-02-31',index));
  assert.throws(()=>fromQuery('?from=2020-03-28',index));
  assert.throws(()=>fromQuery('?to=2020-04-01',index));
  assert.throws(()=>fromQuery('?date=2019-01-01',index));
  assert.throws(()=>selection({...story,symbols:[...story.symbols,'ZM','NFLX','OTHER.B']},expanded));
});

test('null and absent rows remain blank, reported zero counts and single days survive',() => {
  const span = {symbols:['NEW'],from:'2020-02-28',to:'2020-03-02'};
  const d = viewRows(span,['2020-02-28','2020-03-01','2020-03-02'],{NEW:[0,12,null]});
  assert.deepEqual(d.map(r=>r.NEW),[0,null,12,null]);
  assert.equal(d[1].date,'2020-02-29');
  assert.equal(summary(d,'NEW').seen,2);
  assert.equal(summary(d,'NEW').change,null);
  assert.equal(summary(d,'NEW').last,'2020-03-01');
  assert.equal(summary(d,'NEW').peak.NEW,12);
  assert.equal(plotPath(d,'NEW',i=>i,n=>n),'M0,0h0.1M2,12h0.1');
  assert.deepEqual(ranked(['A','B','X'],{X:0,A:null,B:1}),['B','X','A']);
  assert.equal(dailyCsv(d,['NEW']),'date_utc,NEW_users_holding\r\n2020-02-28,0\r\n2020-02-29,\r\n2020-03-01,12\r\n2020-03-02,\r\n');
  assert.equal(viewRows({...span,to:span.from},[span.from],{NEW:[0]}).length,1);
});

test('invalid archive dates, malformed keys and truncated series are rejected',() => {
  assert.throws(()=>checkIndex({...index,dates:[...index.dates].reverse()}));
  assert.throws(()=>checkIndex({...index,symbols:{'ABC':'../escape'}}));
  assert.throws(()=>checkIndex({...index,symbols:{'=FORMULA':'a'}}));
  for (const arr of [[1],[true,0],[1,'2'],[-1,0],[1,2.3]]) assert.throws(()=>checkValues(arr,2));
  assert.deepEqual(checkValues([0,null,2],3),[0,null,2]);
});

test('all published series and preset windows fit the archive and match the short replay',
  {skip:!existsSync(new URL('data/index.json',data))},()=>{
    const archive=checkIndex(json('data/index.json'));
    const shards=new Map();
    for (const [sym,key] of Object.entries(archive.symbols)) {
      if (!shards.has(key)) shards.set(key,json('data/'+key+'.json'));
      const values=checkValues(shards.get(key)[sym],archive.dates.length);
      assert.ok(values.some(n=>n!==null),sym+' has no observations');
      if (Object.hasOwn(index.symbols,sym)) {
        for (const r of rows) assert.equal(values[archive.dates.indexOf(r.date)],r[sym],sym+' '+r.date);
      }
    }
    for (const example of presets) assert.doesNotThrow(()=>selection(example,archive),example.title);
});
