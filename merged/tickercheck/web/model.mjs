const id = /^[A-Z0-9]{11}[0-9]$/;
export function query(fields) {
  const out={};
  for (const [name,rule] of Object.entries({
    ticker:/^[A-Z0-9][A-Z0-9 .\/-]{0,19}$/,exchange:/^[A-Z0-9]{1,10}$/,currency:/^[A-Z]{3}$/
  })) {
    const value=(fields[name]||"").trim().toUpperCase();
    if(!value && name!=="ticker") continue;
    if(!rule.test(value)) throw new Error("Check the "+name+" field.");
    out[name]=value;
  }
  return new URLSearchParams(out);
}
export function compare(a,b) {
  if(!b) return "One result. Broaden your lookup to compare markets.";
  if(a.figi===b.figi) return "Same instrument identifier.";
  if(!a.shareClassFIGI || !b.shareClassFIGI) return "Share class unknown. At least one identifier is missing.";
  if(a.shareClassFIGI!==b.shareClassFIGI)
    return "Different share classes. Check the issuer and security type.";
  if(a.compositeFIGI && a.compositeFIGI===b.compositeFIGI)
    return "Same share class and composite. The instrument identifiers differ.";
  return "Same share class across these records.";
}
export function validate(data){
  if(!Array.isArray(data?.results) || data.results.length>50 || !Number.isFinite(Date.parse(data.fetchedAt)) ||
      typeof data.truncated!=="boolean") throw new Error("invalid");
  const seen = new Set();
  for (const r of data.results) {
    if(!r || typeof r.figi!=="string" || !id.test(r.figi) || seen.has(r.figi))throw new Error("invalid");
    for(const field of ["shareClassFIGI","compositeFIGI"]) if(r[field]!=null && !id.test(r[field]))throw new Error("invalid");
    for(const field of ["ticker","exchCode","name","securityType","marketSector"]) {
      if(r[field]!=null && typeof r[field]!=="string")throw new Error("invalid");
    }
    seen.add(r.figi);
  }
  return data;
}
export function orderPair(rows, requested=[]){
  const first=rows.find(row=>row.exchCode===requested[0])||rows[0];
  const second=rows.find(row=>row!==first && row.exchCode===requested[1])||
    rows.find(row=>row!==first && row.shareClassFIGI && row.shareClassFIGI!==first?.shareClassFIGI)||
    rows.find(row=>row!==first);
  return [first,second];
}

// Share-class grouping is local to the returned records, including partial lookups.
export function alternatives(records, primary, filter="all", term=""){
  const counts={all:0,same:0,different:0,unknown:0};
  const rows=[];
  const needle=term.trim().toUpperCase();
  for (const [index,record] of records.entries()) {
    if(!primary || record.figi===primary.figi) continue;
    const relation=!primary.shareClassFIGI || !record.shareClassFIGI ? "unknown" :
      primary.shareClassFIGI===record.shareClassFIGI ? "same" : "different";
    counts.all++;
    counts[relation]++;
    if(filter!=="all" && relation!==filter)continue;
    const keys=["name","ticker","exchCode","figi","shareClassFIGI","compositeFIGI","securityType"];
    if(needle && !keys.some(key=>record[key]?.toUpperCase().includes(needle)))continue;
    rows.push({record,index,relation});
  }
  return {counts,rows};
}
