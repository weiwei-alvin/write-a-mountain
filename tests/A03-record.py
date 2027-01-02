"""Actual browser screen recordings: drawing -> reveal -> orbit -> Continue.
No interpolated/generated frames. CDP screenshot timestamps drive encoding.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import os,json,base64,subprocess,time,argparse,math
p=argparse.ArgumentParser();p.add_argument('--out',required=True);p.add_argument('--only',default='');a=p.parse_args()
genesis=bool(os.getenv('GENESIS'))
root=Path(__file__).resolve().parents[1];out=Path(a.out).resolve();out.mkdir(exist_ok=True,parents=True)
f=json.loads((root/'tests/03.json').read_text());std=f['standard'];left=[[[x*.76-.007,y,t] for x,y,t in s] for s in std]
free=[[[.15,.30,0],[.21,.54,250],[.25,.72,440],[.47,.77,700],[.77,.73,980]],[[.52,.13,1050],[.48,.37,1300],[.54,.68,1600]],[[.84,.29,1720],[.76,.48,1930],[.77,.73,2150]]]
fixtures={'standard':std,'skewed':f['skew'],'left':left,'free':free}
def route(r):
 f=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve();assert f.is_relative_to(root)
 if f.name=='view.js':
  s=f.read_text().replace('      draw();\n      return pose;', '''      draw();
      window.a03Record?.push({at:performance.now(),elapsed,pose,width:canvas.width,index:geometry.index.count});
      return pose;''');assert 'a03Record' in s
  return r.fulfill(body=s,content_type='text/javascript')
 return r.fulfill(path=f) if f.is_file() else r.fulfill(status=404,body='missing')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 report={'errors':[],'browser':b.version,'cases':{}}
 for name,paths in fixtures.items():
  if a.only and name!=a.only:continue
  folder=out/name;folder.mkdir(exist_ok=True)
  c=b.new_context(viewport={'width':900,'height':740},reduced_motion='no-preference')
  page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
  page.route('https://a03.invalid/**',route);page.goto('https://a03.invalid/'+('?genesis' if genesis else ''));page.evaluate('window.a03Record=[]')
  paper=page.locator('section > canvas').first;box=paper.bounding_box()
  cdp=c.new_cdp_session(page);frames=[]
  def receive(e):
   ts=e.get('metadata',{}).get('timestamp')
   if ts is not None:
    path=folder/f'frame-{len(frames):05d}.jpg';path.write_bytes(base64.b64decode(e['data']));frames.append((ts,path))
   cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
  cdp.on('Page.screencastFrame',receive);cdp.send('Page.startScreencast',{'format':'jpeg','quality':89,'maxWidth':900,'maxHeight':740,'everyNthFrame':1})
  if genesis:
   page.locator('#pick').wait_for()
   page.wait_for_timeout(2200)
   page.mouse.click(450,370)
   page.wait_for_selector('[data-phase=WRITING]')
   page.wait_for_timeout(1300)
  for line in paths:
   for i,(x,y,t) in enumerate(line):
    page.mouse.move(box['x']+x*box['width'],box['y']+y*box['height'],steps=6 if i else 1)
    if i==0:page.mouse.down()
    page.wait_for_timeout(16)
   page.mouse.up()
  page.locator('section').screenshot(path=out/f'{name}-actual-ink.png')
  start=time.monotonic()
  if not genesis:page.locator('#raise').click()
  page.locator('#continue').wait_for(timeout=60000)
  elapsed=time.monotonic()-start;page.locator('section').screenshot(path=out/f'{name}-actual-mountain.png')
  obs=page.evaluate('a03Record');model=page.locator('#model');mb=model.bounding_box()
  page.mouse.move(mb['x']+mb['width']*.5,mb['y']+mb['height']*.50);page.mouse.down()
  page.mouse.move(mb['x']+mb['width']*.62,mb['y']+mb['height']*.52,steps=3 if genesis else 10);page.mouse.up()
  page.locator('#continue').click();page.wait_for_function("document.querySelector('h1').textContent.includes('水')",timeout=30000)
  page.locator('section').screenshot(path=out/f'{name}-actual-water-entry.png')
  if genesis:
   for line in [[(.50,.16),(.50,.75),(.44,.7)],[(.22,.39),(.4,.39),(.24,.67)],[(.74,.28),(.56,.48)],[(.56,.42),(.75,.7)]]:
    for i,(x,y) in enumerate(line):
     page.mouse.move(box['x']+x*box['width'],box['y']+y*box['height'],steps=7 if i else 1)
     if not i:page.mouse.down()
    page.mouse.up()
   page.wait_for_selector('[data-phase=RAIN]',timeout=60000)
   page.screenshot(path=out/'rain.png')
   page.wait_for_selector('[data-phase=EXPLORE]',timeout=90000)
   page.screenshot(path=out/'lake.png')
   page.wait_for_timeout(2400)
  page.wait_for_timeout(200);cdp.send('Page.stopScreencast')
  if len(frames)<3:raise RuntimeError('insufficient real frames')
  manifest=folder/'frames.txt'
  with manifest.open('w') as file:
   for i,(ts,path) in enumerate(frames):
    file.write(f"file '{path.name}'\n")
    if i+1<len(frames):file.write(f'duration {max(.001,frames[i+1][0]-ts):.6f}\n')
   file.write(f"file '{frames[-1][1].name}'\n")
  subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',str(manifest),'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0','-c:v','libx264','-pix_fmt','yuv420p','-vsync','vfr',str(out/f'{name}-actual.mp4')],check=True)
  (folder/'timestamps.json').write_text(json.dumps([{'t':t,'name':p.name} for t,p in frames]))
  report['cases'][name]={'recordedFrames':len(frames),'screenCaptureSeconds':frames[-1][0]-frames[0][0],('inkCaptureToContinueSeconds' if genesis else 'clickToContinueSeconds'):elapsed,'revealDraws':len(obs),'observedRevealMs':obs[-1]['at']-obs[0]['at'],'drawObservations':obs,'first':obs[0],'final':obs[-1]}
  if genesis:
   page.locator('#toggle').click(timeout=60000)
   page.locator('#depth').click(timeout=60000)
   page.screenshot(path=out/'simulation.png')
  print(name,'frames',len(frames),'reveal draw calls',len(obs),'click→Continue sec',elapsed,flush=True);c.close()
 b.close()
assert not report['errors'],report['errors'];(out/'results.json').write_text(json.dumps(report,indent=2))
