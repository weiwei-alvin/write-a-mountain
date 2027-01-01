from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import json,time,base64,os
root=Path(__file__).resolve().parent;repo=root/'repo';out=root/'record';out.mkdir(exist_ok=True)
r=json.loads((root/'results'/'experiment.json').read_text())
def serve(route):
 f=(repo/(urlsplit(route.request.url).path.lstrip('/') or 'index.html')).resolve();assert f.is_relative_to(repo)
 return route.fulfill(path=f)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':900,'height':740},reduced_motion='no-preference')
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://a04.invalid/**',serve);p.goto('https://a04.invalid/')
 paper=p.locator('section > canvas').first;session=c.new_cdp_session(p);frames=[];stages={}
 def receive(e):
  t=e.get('metadata',{}).get('timestamp')
  if t is not None:
   name=f'frame-{len(frames):05d}.jpg';(out/name).write_bytes(base64.b64decode(e['data']));frames.append({'t':t,'name':name})
  session.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
 session.on('Page.screencastFrame',receive);session.send('Page.startScreencast',{'format':'jpeg','quality':92,'maxWidth':900,'maxHeight':740,'everyNthFrame':1})
 def mark(s):stages[s]=time.time();print(s,stages[s],flush=True)
 def stroke(paths):
  box=paper.bounding_box()
  for line in paths:
   for i,(x,y,t) in enumerate(line):
    p.mouse.move(box['x']+x*box['width'],box['y']+y*box['height'],steps=6 if i else 1)
    if i==0:p.mouse.down()
    p.wait_for_timeout(15)
   p.mouse.up()
 mark('writeMountain');stroke(r['mountain']['full']);mark('mountainWritten')
 p.locator('#raise').click();mark('raiseClicked');p.locator('#continue').wait_for(timeout=40000);mark('mountainReady');p.wait_for_timeout(400)
 p.locator('#continue').click();mark('continueClicked');p.locator('section.overlay').wait_for();mark('writeWater');stroke(r['water']);mark('waterWritten')
 p.wait_for_function("document.querySelector('h1').textContent.includes('Raining') || document.querySelector('h1').textContent.includes('water')",timeout=30000);mark('rainVisible')
 p.wait_for_function("document.querySelector('h1').textContent.includes('water')",timeout=60000);mark('rainDone')
 p.wait_for_timeout(500);session.send('Page.stopScreencast');assert not errors,errors
 (out/'manifest.json').write_text(json.dumps({'browser':b.version,'stages':stages,'frames':frames,'errors':errors,'source':'actual gameplay recording; separate fixed snapshots for exact experiment'},indent=2))
 print('frames',len(frames),flush=True);b.close()
