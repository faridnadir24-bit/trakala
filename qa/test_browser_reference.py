from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path
import re, os
root=Path(__file__).resolve().parents[1]/'public'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
out=Path(__file__).resolve().parent/'browser_qa';out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1366,900),(768,1024),(390,844),(320,720)]:
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(base+'/v12/');page.wait_for_selector('#threshold')
  assert '82.975' in page.locator('#threshold').inner_text()
  assert page.locator('#batches').inner_text()=='28'
  page.screenshot(path=str(out/f'v12-{w}.png'),full_page=True)
  ow=page.evaluate('document.documentElement.scrollWidth')
  assert ow<=w+1,(w,ow)
  page.locator('#preset').select_option('light');assert '41.883' in page.locator('#threshold').inner_text()
  page.locator('#incrementMargin').fill('100000');assert 'Melampaui' in page.locator('#status').inner_text()
  page.locator('#reset').click();assert '82.975' in page.locator('#threshold').inner_text()
  page.locator('#utilization').fill('0');assert 'Tidak ada batch' in page.locator('#status').inner_text()
  page.locator('#utilization').fill('101');assert 'tidak valid' in page.locator('#error').inner_text()
  page.locator('#reset').click();assert '82.975' in page.locator('#threshold').inner_text()
  assert not errors,errors
  print('PASS viewport',w,h,'default/preset/margin/reset/zero/invalid/no overflow')
  page.close()
 page=b.new_page(viewport={'width':1366,'height':900});page.goto(base+'/v10/')
 page.wait_for_function("document.querySelector('#ensemble-water').textContent.includes('0,873')",timeout=20000)
 assert page.get_by_role('link',name='Kelayakan V12').count()==1
 page.get_by_role('link',name='Kelayakan V12').click();assert '82.975' in page.locator('#threshold').inner_text()
 print('PASS V10 real worker + navigation to V12')
 b.close()
server.shutdown()
