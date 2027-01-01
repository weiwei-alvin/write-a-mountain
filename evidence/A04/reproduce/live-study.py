from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import time,json,base64,hashlib,os
root=Path(__file__).resolve().parent;repo=root/'repo';out=root/'live';out.mkdir(exist_ok=True)
exp=json.loads((root/'results/experiment.json').read_text())
def serve(route):
 p=(repo/(urlsplit(route.request.url).path.lstrip('/') or 'index.html')).resolve();assert p.is_relative_to(repo)
 if p.name=='ink.js':
  s=p.read_text().replace('const world = new WritingWorld();','const world = new WritingWorld();window.a04World=world;')
  return route.fulfill(body=s,content_type='text/javascript')
 if p.name=='view.js':
  s=p.read_text();hook='renderer.render(scene,camera);';assert s.count(hook)==1
  s=s.replace(hook,hook+'''if(window.a04World?.flow && canvas.width===960){
    const w=window.a04World,f=w.flow;
    window.a04Frames??={};
    for(const [label,target] of [['rain-done',276],['after-30',1800]]){
      if(f.tick>=target&&!window.a04Frames[label]){
        window.a04Frames[label]={tick:f.tick,budget:f.budget(),lakeCells:[...f.depth].filter(x=>x>=.01).length,visibleCells:[...f.depth].filter(x=>x>=.002).length,canvas:canvas.toDataURL('image/png'),drops:w.rain.drops};
      }
    }
  }''')
  return route.fulfill(body=s,content_type='text/javascript')
 return route.fulfill(path=p)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--enable-unsafe-swiftshader'])
 report={'browser':b.version,'source':'actual mouse via CDP; exact controlled fixture separate in Node; live observed timestamps/coordinates captured','cases':{}}
 for name in ['full','cut']:
  c=b.new_context(viewport={'width':900,'height':740},reduced_motion='reduce')
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://a04.invalid/**',serve)
  p.goto('https://a04.invalid/');p.wait_for_function('!!a04World');paper=p.locator('section > canvas').first
  cd=c.new_cdp_session(p)
  def draw(fixture):
   box=paper.bounding_box();base=time.time()
   for stroke in fixture:
    for i,(x,y,t) in enumerate(stroke):
     # Trusted browser input with explicit relative timestamps; final vertex
     # sampled on release, not duplicated. Mouse coordinates are CSS pixels.
     typ='mousePressed' if i==0 else 'mouseReleased' if i==len(stroke)-1 else 'mouseMoved'
     cd.send('Input.dispatchMouseEvent',{'type':typ,'x':box['x']+x*box['width'],'y':box['y']+y*box['height'],'button':'left','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'timestamp':base+t/1000})
   return p.evaluate('()=>a04World.current.map(s=>s.map(o=>({...o})))')
  # Capture actual in-game input and 3D state. No clock injection or depth override.
  m=draw(exp['mountain'][name]);p.locator('section').screenshot(path=out/f'{name}-written.png')
  p.locator('#raise').click();p.locator('#continue').wait_for(timeout=40000);p.locator('section').screenshot(path=out/f'{name}-mountain.png')
  p.locator('#continue').click();p.locator('section.overlay').wait_for();w=draw(exp['water']);p.locator('section').screenshot(path=out/f'{name}-water-written.png')
  p.wait_for_function("a04World.rain?.done && document.querySelector('h1').textContent.includes('water')",timeout=60000)
  def snap(label):
   p.wait_for_function('(label)=>!!window.a04Frames?.[label]',arg=label,timeout=120000)
   d=p.evaluate('(label)=>window.a04Frames[label]',label)
   (out/f'{name}-{label}.png').write_bytes(base64.b64decode(d.pop('canvas').split(',')[1]))
   print(name,label,{k:v for k,v in d.items() if k!='drops'},flush=True)
   return d
  early=snap('rain-done')
  late=snap('after-30')
  # Read existing simulation panel canvas directly after selecting Water depth.
  p.locator('#toggle').evaluate('b=>b.click()');p.locator('#depth').evaluate('b=>b.click()')
  data=p.locator('#grid').evaluate("c=>c.toDataURL('image/png')")
  (out/f'{name}-simulation-map.png').write_bytes(base64.b64decode(data.split(',')[1]))
  report['cases'][name]={'mountain':m,'water':w,'rainDone':early,'after30':late,'errors':errors};assert not errors,errors
  c.close()
 b.close()
(out/'results.json').write_text(json.dumps(report,indent=2))
