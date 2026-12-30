import {test} from "node:test";
import assert from "node:assert/strict";
import {sample,presets} from "../web/config.mjs";
import {alternatives,compare,orderPair,query,validate} from "../web/model.mjs";
const response={results:sample.results,fetchedAt:sample.date+"T00:00:00Z",truncated:false};
test("every saved record has a unique FIGI",()=>assert.equal(validate(response),response));
test("query trims and normalizes ticker and omits blank filters",()=>{
  assert.equal(query({ticker:" ry ",exchange:" "}).toString(),"ticker=RY");
  assert.equal(query({ticker:"brk/b",exchange:"un",currency:"usd"}).toString(),"ticker=BRK%2FB&exchange=UN&currency=USD");
  assert.equal(query({ticker:"BRK B"}).get("ticker"),"BRK B");
});
test("rejects non-ticker input before making a request",()=>{
  for(const bad of [{},{ticker:" "},{ticker:"https://url"},{ticker:"a&b"},{ticker:"ry",currency:"CC"},{ticker:"RY",exchange:"US*"}])
    assert.throws(()=>query(bad));
});
for(const p of presets){
  test(p.ticker+" identifiers from saved edition",()=>{
    const rows=sample.results.filter(r=>r.ticker===p.ticker);
    const [a,b]=orderPair([...rows].reverse(),p.compare);
    assert.deepEqual([a.exchCode,b.exchCode],p.compare);
    const share=["SHOP","RY"].includes(p.ticker);
    assert.equal(a.shareClassFIGI===b.shareClassFIGI,share);
    assert.match(compare(a,b),share?/Same share/:/Different share/);
    if(p.ticker==="BCE")assert.equal(b.name,"BEACON ENERGY PLC");
    if(p.ticker==="SHOP")assert.equal(a.compositeFIGI,b.compositeFIGI);
  });
}
test("same row, one row, unknown class, empty set",()=>{
 const a=response.results[0];
 assert.match(compare(a,a),/Same instrument/);
 assert.match(compare(a),/One result/);
 assert.match(compare(a,{figi:"BBG000BCJHV8",shareClassFIGI:null}),/unknown/);
 assert.deepEqual(orderPair([]),[undefined,undefined]);
});
test("new input can use an unknown market",()=>{
 const x={...response.results[0],figi:"BBG000000001",exchCode:"TEST"};
 assert.equal(validate({...response,results:[x]}).results[0],x);
});
test("invalid or incomplete responses are rejected",()=>{
 for(const broken of [null,{}, {fetchedAt:""}, {results:{}},{results:[null]},{results:[response.results[0],response.results[0]]},{results:[{figi:"abc"}]},{truncated:null}]){
   assert.throws(()=>validate(broken===null||!Object.keys(broken).length?broken:{...response,...broken}));
 }
});

test("compare other listings with A using only reported share classes",()=>{
  const bce=sample.results.filter(r=>r.ticker==="BCE");
  const base=bce[0];
  assert.deepEqual(alternatives(bce,base).counts,{all:3,same:2,different:1,unknown:0});
  const diff=alternatives(bce,base,"different"," beAcOn ");
  assert.equal(diff.rows.length,1);
  assert.equal(bce[diff.rows[0].index].exchCode,"LN");
  assert.equal(alternatives(bce,base,"same","ln").rows.length,0);
  assert.equal(alternatives(bce,base,"all","bbg000bcxns3").rows[0].record.exchCode,"US");
});
test("absent IDs never imply a match",()=>{
  const [a,b]=sample.results;
  const absent={figi:"BBG000000001"};
  assert.deepEqual(alternatives([a,b,absent],absent).counts,{all:2,same:0,different:0,unknown:2});
  assert.equal(alternatives([a,b,absent],a,"unknown").rows[0].record,absent);
  assert.equal(alternatives([a],a).counts.all,0);
  assert.deepEqual(alternatives([],undefined).rows,[]);
});
