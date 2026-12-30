"""Check offline first render, interactive comparison and the Worker contract."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def check(page,base,width):
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(8000)
    seen=[]
    def handler(route):
        u=urlparse(route.request.url)
        if u.hostname=="127.0.0.1":return route.continue_()
        if u.path!="/figi":return route.abort()
        assert u.hostname=="coolcode-reference-api.jeffdyer.workers.dev"
        seen.append(u.query)
        data=dict(fetchedAt='2026-12-18T00:00:00Z',truncated=False,results=[])
        code=200
        if u.query.startswith('ticker=TEST'):
            data['results']=[dict(figi='BBG000000001',name='<img src=x>',ticker='TEST',exchCode='ABC')]
        if 'ticker=ERROR' in u.query:
            code=401
            data=dict(error=dict(code='rejected'))
        route.fulfill(status=code,json=data,headers={'Access-Control-Allow-Origin':'*'})
    page.route('**/*',handler)
    page.goto(base)
    expect(page.locator('#conclusion')).to_contain_text('Same share class')
    assert not seen
    page.screenshot(path=ROOT/'browser-checks'/f'{width}.png',full_page=True)
    page.click('[data-ticker=IBM]')
    expect(page.locator('#conclusion')).to_contain_text('Different share classes')
    expect(page.locator('#company')).to_contain_text('Canadian DR')
    page.click('[data-ticker=BCE]')
    expect(page.locator('#company')).to_contain_text('BEACON ENERGY')
    page.click('#browse')
    expect(page.locator('#shelf-title')).to_be_focused()
    page.click('[data-class=same]')
    expect(page.locator('#candidates button')).to_have_count(2)
    page.fill('#narrow','CT')
    expect(page.locator('#candidates button')).to_have_count(1)
    page.locator('#candidates button').click()
    expect(page.locator('#conclusion')).to_be_focused()
    expect(page.locator('#conclusion')).to_contain_text('Same share class')
    assert not seen
    page.select_option('#right','1')
    expect(page.locator('#conclusion')).to_contain_text('Same share class')
    page.goto(base+'#example=SHOP')
    expect(page.locator('#conclusion')).to_contain_text('and composite')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.fill('#ticker','test')
    page.fill('#currency','cad')
    page.fill('#exchange','abc')
    page.click('#search')
    expect(page.locator('#company')).to_contain_text('<img src=x>')
    assert page.locator('img').count()==0 and seen==['ticker=TEST&exchange=ABC&currency=CAD']
    expect(page.locator('#right')).to_be_disabled()
    expect(page.locator('#explorer')).to_be_hidden()
    expect(page.locator('#edition')).to_contain_text('1 result ·')
    page.fill('#ticker','ERROR')
    page.click('#search')
    expect(page.locator('#notice')).to_contain_text('rejected')
    expect(page.locator('#edition')).to_contain_text('TEST')
    page.fill('#ticker','empty')
    page.click('#search')
    expect(page.locator('#empty')).to_be_visible()
    expect(page.locator('#comparison')).to_be_hidden()
    assert not errors,errors

def main():
    (ROOT/'browser-checks').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
        shutil.copytree(ROOT/'dist',Path(tmp)/'tool')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=tmp))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
            for width in (360,1280):
                page=browser.new_page(viewport=dict(width=width,height=950))
                check(page,'http://127.0.0.1:'+str(server.server_port)+'/tool/',width)
                print('Passed browser tests',width)
                page.close()
            browser.close()
        finally:
            server.shutdown()

if __name__=='__main__':main()
