"""Refresh only small, reviewed teaching examples through the public OpenFIGI v3 API."""
from pathlib import Path
from urllib.request import urlopen, Request
from datetime import datetime, timezone
import json
ROOT = Path(__file__).resolve().parents[1]
TICKERS = ['RY','SHOP','IBM','BCE','GOOG']
MARKETS = [('CN','CAD'),('US','USD'),('CT','CAD')]
FIELDS = ['ticker','exchCode','figi','name','securityType','marketSector','shareClassFIGI','compositeFIGI']

def fetch(jobs):
    req = Request("https://api.openfigi.com/v3/mapping", data=json.dumps(jobs).encode(),
                  headers={'Content-Type':'application/json'})
    with urlopen(req, timeout=45) as result:
        rows = json.load(result)
    if len(jobs) != len(rows):
        raise ValueError('Partial response')
    return rows

def select(jobs, answers):
    data = []
    for job, response in zip(jobs, answers, strict=True):
        code = job['exchCode']
        eligible = [row for row in response['data'] if row['exchCode']==code and row['ticker']==job['idValue']]
        if len(eligible) != 1:
            raise ValueError(f"Review candidates for {job}")
        entry = {k:eligible[0][k] for k in FIELDS}
        if not all(entry.values()):
            raise ValueError("Incomplete record")
        data.append(dict(entry, currencyFilter=job.get('currency')))
    if len({r['figi'] for r in data})!=len(data):
        raise ValueError("Duplicate FIGI")
    return data

def main():
    jobs=[dict(idType='TICKER',idValue=t,exchCode=e,currency=c) for t in TICKERS for e,c in MARKETS]
    jobs.append(dict(idType='TICKER',idValue='BCE',exchCode='LN'))
    data=select(jobs,[a for i in range(0,len(jobs),10) for a in fetch(jobs[i:i+10])])
    day=datetime.now(timezone.utc).date().isoformat()
    output={'date':day,'results':data}
    path=ROOT/'web'/f'example-{day}.mjs'
    path.write_text("export const sample = "+json.dumps(output,indent=2,ensure_ascii=False)+";\n")
    print('Review and select this edition in web/config.mjs before release.',path)

if __name__=='__main__':
    main()
