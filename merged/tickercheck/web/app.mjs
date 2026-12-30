import {endpoint,presets,sample,timeoutMs} from "./config.mjs";
import {alternatives,compare,orderPair,query,validate} from "./model.mjs";
const $=id=>document.getElementById(id);
const element=(name,text)=>{
  const node=document.createElement(name);
  node.textContent=text;
  return node;
};
const controls=[$("left"),$("right")];
let data=[],generation=0,request;
const messages={
  missing:"The lookup service is awaiting configuration.",
  rejected:"OpenFIGI rejected the service credential.",
  quota:"The OpenFIGI quota has been reached. Try later.",
  limited:"Too many requests. Try again in a minute.",
  bad_request:"Check the symbol and OpenFIGI exchange or currency code.",
  invalid:"The lookup returned an unreadable result."
};
let subset="all";
const classes=[...$("classes").querySelectorAll("button")];
function resetFilter(){
  subset="all";
  $("narrow").value="";
}
function showAlternatives(){
  $("browse").hidden=$("explorer").hidden=data.length<2;
  if(data.length<2)return;
  const primary=data[$("left").value];
  const {counts,rows}=alternatives(data,primary,subset,$("narrow").value);
  $("anchor").textContent=[primary.ticker,primary.exchCode,primary.name].filter(Boolean).join(" · ")||primary.figi;
  for(const button of classes){
    const name=button.dataset.class;
    button.setAttribute("aria-pressed",String(name===subset));
    button.querySelector("b").textContent=counts[name];
    button.disabled=!counts[name];
  }
  $("match-report").textContent=rows.length ?
    "Showing "+rows.length+" of "+counts.all+(counts.all===1?" other record":" other records") :
    "No matches. Clear the text filter and choose All others.";
  $("candidates").replaceChildren();
  $("candidates").classList.toggle("long",rows.length>4);
  for(const {record,index,relation} of rows){
    const item=element("button","");
    item.type="button";
    item.dataset.match=relation;
    const exchange=[record.ticker,record.exchCode].filter(Boolean).join(" · ")||"—";
    const detail=element("span",record.name||"Name unavailable");
    detail.append(element("small",[record.securityType,record.figi].filter(Boolean).join(" · ")));
    const label={same:"Same class",different:"Different class",unknown:"Unknown class"}[relation];
    const selected=String(index)===$("right").value;
    item.setAttribute("aria-pressed",String(selected));
    item.append(element("strong",exchange),detail,element("span",label),element("b",selected?"Selected B":"Set as B"));
    item.onclick=()=>{
      $("right").value=String(index);
      draw();
      $("conclusion").focus({preventScroll:true});
      $("comparison").scrollIntoView({block:"start"});
    };
    $("candidates").append(item);
  }
}
for(const button of classes)button.onclick=()=>{
  subset=button.dataset.class;
  showAlternatives();
};
$("narrow").oninput=showAlternatives;
$("browse").onclick=()=>{
  $("shelf-title").focus({preventScroll:true});
  $("explorer").scrollIntoView({block:"start"});
};
function draw(){
  showAlternatives();
  const rows=controls.map(c=>data[c.value]);
  const [a,b]=rows;
  if(!a)return;
  $("conclusion").textContent=compare(a,b);
  $("conclusion").dataset.state=!b || !a.shareClassFIGI || !b.shareClassFIGI ?
    "unknown" : a.shareClassFIGI===b.shareClassFIGI ? "same" : "different";
  $("company").replaceChildren();
  for(const r of rows) {
    const col=element("div","");
    if(r)col.append(element("strong",r.name||"Name unavailable"),
      element("small",[r.securityType,r.marketSector,r.currencyFilter&&("Filter "+r.currencyFilter)].filter(Boolean).join(" · ")));
    $("company").append(col);
  }
  $("levels").replaceChildren();
  for(const [key,label] of [["figi","Instrument"],["compositeFIGI","Composite"],["shareClassFIGI","Share class"]]){
    const row=element("div","");
    const equal=Boolean(a[key] && a[key]===b?.[key]);
    const state=!b?"Single":!a[key]||!b[key]?"Unknown":equal?"Same":"Different";
    row.className="level"+(equal?" same":"");
    const line=element("div","");
    line.className="pair";
    for(const [i,r] of rows.entries()){
      const v=r?.[key];
      const item=element(v?"a":"span",v||(r?"Unavailable":"—"));
      if(v)item.href="https://www.openfigi.com/id/"+v;
      item.setAttribute("aria-label",(i?"B":"A")+" "+label+" FIGI "+item.textContent);
      line.append(item);
    }
    const head=element("h3",label);
    head.append(element("span",state));
    row.append(head,line);
    $("levels").append(row);
  }
}
function load(rows,preset,caption,limit){
  data=rows;
  resetFilter();
  $("edition").textContent=caption;
  $("link").hidden=!preset;
  $("comparison").hidden=!rows.length;
  $("empty").hidden=!!rows.length;
  $("limits").textContent=limit;
  document.querySelectorAll("#presets button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.ticker===preset?.ticker)));
  const pair=orderPair(data,preset?.compare);
  for(const [i,c] of controls.entries()){
    c.replaceChildren();
    data.forEach((r,j)=>c.add(new Option([r.ticker||"?",r.exchCode||"?",r.name||r.figi,r.figi].join(" · "),j)));
    c.value=pair[i]?String(rows.indexOf(pair[i])):"";
    c.disabled=!pair[i];
  }
  draw();
}
$("left").onchange=()=>{resetFilter();draw()};
$("right").onchange=draw;
function example(preset){
  generation++;
  request?.abort();
  $("search").disabled=false;
  $("notice").textContent="";
  $("ticker").value=preset.ticker;
  $("currency").value=$("exchange").value="";
  $("link").href="#example="+encodeURIComponent(preset.ticker);
  const rows=sample.results.filter(x=>x.ticker===preset.ticker);
  load(rows,preset,"OpenFIGI example · "+sample.date+" UTC · "+rows.length+" selected records",
    "Select two records to compare. The example includes selected markets only. Use the live lookup to explore other matches.");
}
for(const p of presets) {
  const b=element("button",p.ticker);
  b.append(element("small",p.label));
  b.onclick=()=>{history.replaceState(null,"","#example="+encodeURIComponent(p.ticker));example(p)};
  b.dataset.ticker=p.ticker;
  $("presets").append(b);
}
function start(){
  const code=new URLSearchParams(location.hash.slice(1)).get("example");
  example(presets.find(p=>p.ticker===code)||presets[0]);
}
window.addEventListener("hashchange",()=>{if(location.hash.startsWith("#example="))start()});
start();
document.querySelector("form").onsubmit=async e=>{
  e.preventDefault();
  let params;
  try {params=query(Object.fromEntries(new FormData(e.target)))} catch(err){$("notice").textContent=err.message;return}
  const stamp=++generation;
  request?.abort();
  request=new AbortController();
  const timer=setTimeout(()=>request.abort(),timeoutMs);
  $("search").disabled=true;
  $("notice").textContent="Checking "+params.get("ticker")+"…";
  try {
    const response=await fetch(endpoint+"?"+params,{signal:request.signal,credentials:"omit",referrerPolicy:"no-referrer"});
    const body=await response.json();
    if(stamp!==generation)return;
    if(!response.ok)throw new Error(body?.error?.code||"upstream");
    const {results,fetchedAt,truncated}=validate(body);
    const title=Array.from(params.values()).join(" / ");
    const source="OpenFIGI lookup · "+title+" · "+results.length+(truncated?"+ results":results.length===1?" result":" results")+" · "+
      new Date(fetchedAt).toISOString().slice(0,16).replace("T"," ")+" UTC";
    history.replaceState(null,"",location.pathname+location.search);
    load(results,null,source,truncated?"Partial results. Narrow by exchange code or currency to see more targeted matches.":"");
    $("notice").textContent="";
  }catch(err){
    if(generation===stamp)$("notice").textContent=(Object.hasOwn(messages,err.message)?messages[err.message]:"OpenFIGI is unavailable. Try again later.")+" Previous results remain below.";
  }finally{
    clearTimeout(timer);
    if(generation===stamp)$("search").disabled=false;
  }
};
