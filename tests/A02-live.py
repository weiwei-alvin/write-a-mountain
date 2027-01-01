"""A02 interactive and bounded-resource checks. CDP touch/pen are emulations."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from statistics import median,quantiles
import os,json,argparse,base64,subprocess
p=argparse.ArgumentParser();p.add_argument('--out',required=True);p.add_argument('--headed',action='store_true')
a=p.parse_args();root=Path(__file__).resolve().parents[1];out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
def route(r):
 path=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve()
 assert path.is_relative_to(root)
 return r.fulfill(path=path) if path.is_file() else r.fulfill(status=404,body='not found')
def blank(c):return c.evaluate("c=>!c.getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],headless=not a.headed,args=['--enable-unsafe-swiftshader'])
 report={'browser':b.version,'errors':[]}
 c=b.new_context(viewport={'width':900,'height':740},reduced_motion='reduce')
 page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.route('https://a02.invalid/**',route);page.goto('https://a02.invalid/')
 canvas=page.locator('section > canvas').first
 # Actual DOM screenshot recording via Chromium screencast, not redrawn frames.
 cdp=c.new_cdp_session(page);frames=[];frame_dir=out/'recording';frame_dir.mkdir(exist_ok=True)
 def receive(e):
  ts=e.get('metadata',{}).get('timestamp')
  if ts is not None:
   path=frame_dir/f'frame-{len(frames):05d}.jpg';path.write_bytes(base64.b64decode(e['data']));frames.append((ts,path))
  cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
 cdp.on('Page.screencastFrame',receive)
 cdp.send('Page.startScreencast',{'format':'jpeg','quality':90,'maxWidth':900,'maxHeight':740,'everyNthFrame':1})
 box=canvas.bounding_box()
 page.evaluate("""()=>{const c=document.querySelector('canvas');window.firstInk=[]; c.addEventListener('pointerdown',()=>{const t=performance.now();requestAnimationFrame(()=>firstInk.push(performance.now()-t));},{capture:true})}""")
 def mouse_line(points,delay):
  for i,(x,y) in enumerate(points):
   page.mouse.move(box['x']+box['width']*x,box['y']+box['height']*y)
   if i==0:page.mouse.down()
   page.wait_for_timeout(delay)
  page.mouse.up()
 def segment(a,b,n):return [(a[0]+(b[0]-a[0])*i/(n-1),a[1]+(b[1]-a[1])*i/(n-1)) for i in range(n)]
 mouse_line(segment((.51,.13),(.49,.76),18),28)
 mouse_line(segment((.22,.28),(.23,.77),15)+segment((.23,.77),(.77,.75),16)[1:],22)
 mouse_line(segment((.77,.30),(.78,.76),15),9)
 canvas.screenshot(path=out/'actual-mouse-mountain.png')
 page.wait_for_timeout(250);cdp.send('Page.stopScreencast')
 report['firstDomFrameMs']=page.evaluate('firstInk')
 # Duration is derived from the actual monotonic stream timestamps.
 if len(frames)>1:
  path=frame_dir/'frames.txt'
  with path.open('w') as f:
   for i,(ts,pth) in enumerate(frames):
    f.write(f"file '{pth.name}'\n")
    if i+1<len(frames):f.write(f'duration {max(.001,frames[i+1][0]-ts):.6f}\n')
   f.write(f"file '{frames[-1][1].name}'\n")
  subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',str(path),'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0','-c:v','libx264','-pix_fmt','yuv420p','-vsync','vfr',str(out/'actual-writing.mp4')],check=True)
  report['video']={'frames':len(frames),'seconds':frames[-1][0]-frames[0][0],'source':'actual browser CDP timestamps; no animation generation'}
 # Press Rewrite before the auto-reveal and test 100 strokes per round.
 page.locator('#rewrite').click();assert blank(canvas)
 cdp.send('HeapProfiler.enable')
 def heap():
  cdp.send('HeapProfiler.collectGarbage');return cdp.send('Runtime.getHeapUsage')
 def round_strokes():
  return page.evaluate("""async()=>{
   const canvas=document.querySelector('canvas'),box=canvas.getBoundingClientRect(),old=canvas.setPointerCapture;
   canvas.setPointerCapture=()=>{};
   const {strokes}=await import('./ink.js');let t=100,handler=[];
   for(let j=0;j<100;j++){
     for(let i=0;i<18;i++){
       const e=new PointerEvent(i===0?'pointerdown':i===17?'pointerup':'pointermove',
         {pointerType:'pen',pointerId:2,pressure:i===17?0:(i+j)%9/10+.1,button:0,buttons:i===17?0:1,
          clientX:box.left+box.width*(.05+.9*i/17),clientY:box.top+box.height*(.06+.88*(j%20)/19)});
       Object.defineProperty(e,'timeStamp',{value:t});t+=i%2?11:6;
       const before=performance.now();canvas.dispatchEvent(e);handler.push(performance.now()-before);
     }
   }
   canvas.setPointerCapture=old;
   const count=strokes.length,points=strokes.reduce((s,x)=>s+x.length,0);
   document.querySelector('#rewrite').click();
   return {count,points,empty:strokes.length===0,handler};
  }""")
 records=[]
 for j in range(3):
  before=heap();r=round_strokes();after=heap()
  values=r.pop('handler');r.update({'medianMs':median(values),'p95Ms':quantiles(values,n=20)[18],
    'maxMs':max(values),'heapBefore':before,'heapAfter':after})
  assert r['count']==100 and r['points']==1800 and r['empty'] and blank(canvas),r
  records.append(r)
 report['resourceRounds']=records
 # Native pen hardware and native browser hidden state are not emulated here.
 c.close()
 # Touch event dispatch and actual cancellation, both orientations.
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.route('https://a02.invalid/**',route);page.goto('https://a02.invalid/')
 canvas=page.locator('section > canvas').first;cdp=c.new_cdp_session(page)
 def touch(cancel=False):
  box=canvas.bounding_box()
  for i in range(8):
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if i==0 else 'touchMove','touchPoints':[{'x':box['x']+box['width']*(.2+i*.055),'y':box['y']+box['height']*(.2+i*.055),'force':.7}]})
  cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel' if cancel else 'touchEnd','touchPoints':[]})
 touch(True);touch()
 n=page.evaluate("""async()=>{const {strokes}=await import('./ink.js');const {inkMeta}=await import('./ink-style.mjs');return {n:strokes.length,nonPen:strokes.every(s=>s.every(p=>inkMeta(p)?.pressure===undefined))}}""")
 assert n=={'n':2,'nonPen':True},n
 page.locator('section').screenshot(path=out/'touch-portrait.png');page.locator('#rewrite').click();assert blank(canvas)
 page.set_viewport_size({'width':844,'height':390});touch();page.locator('section').screenshot(path=out/'touch-landscape.png')
 assert page.evaluate("async()=>{const {strokes}=await import('./ink.js');return strokes.length===1}")
 page.locator('#rewrite').click();assert blank(canvas)
 report['touch']=n|{'landscape':True,'rewrites':True,'cancel':True,'emulated':True}
 c.close();b.close()
assert not report['errors'],report['errors']
(out/'live-results.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
