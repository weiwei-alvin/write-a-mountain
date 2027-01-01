"""Real Chromium touch events (emulated device), orientation, lifecycle freeze/recovery.
No claim of native iOS or native hidden visibility in headless.
"""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import os,json,argparse
p=argparse.ArgumentParser();p.add_argument('--out',required=True);a=p.parse_args();root=Path(__file__).resolve().parents[1];out=Path(a.out);out.mkdir(exist_ok=True,parents=True)
def route(r):
 f=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve();assert f.is_relative_to(root)
 if f.name=='ink.js':
  s=f.read_text().replace('const world = new WritingWorld();','const world = new WritingWorld();window.a03World=world;').replace('state.ready=true;lateGraceAllowed=!state.skipRequested;','state.ready=true;lateGraceAllowed=!state.skipRequested;window.a03Grace={deadline:Infinity,started:performance.now()};').replace('writeUntil=performance.now()+1000;','writeUntil=performance.now()+1000;window.a03Grace={deadline:writeUntil,started:performance.now()};')
  return r.fulfill(body=s,content_type='text/javascript')
 if f.name=='view.js':
  s=f.read_text().replace('renderer.render(scene,camera);','renderer.render(scene,camera);window.a03Draws=(window.a03Draws||0)+1;')
  return r.fulfill(body=s,content_type='text/javascript')
 return r.fulfill(path=f) if f.is_file() else r.fulfill(status=404,body='missing')
entry='?genesis' if os.getenv('GENESIS') else ''
def pick_up(page):
 if entry:
  page.locator('#pick').click()
  page.wait_for_selector('[data-phase=WRITING]')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 report={'errors':[],'browser':b.version}
 for mode in ['no-preference','reduce']:
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion=mode)
  page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
  page.route('https://a03.invalid/**',route);page.goto('https://a03.invalid/'+entry);pick_up(page);cdp=c.new_cdp_session(page)
  paper=page.locator('section > canvas').first;box=paper.bounding_box()
  def touch(i,x,y):
   cdp.send('Input.dispatchTouchEvent',{'type':i,'touchPoints':[] if i in ['touchEnd','touchCancel'] else [{'x':box['x']+box['width']*x,'y':box['y']+box['height']*y,'force':.6}]})
  page.evaluate("window.a03Downs=[];document.addEventListener('pointerdown',e=>a03Downs.push({at:performance.now(),t:e.timeStamp,type:e.pointerType,target:e.target.id||e.target.tagName,grace:window.a03Grace}),true)")
  for stroke in [[(.4,.12),(.4,.73)],[((.16),.30),(.16,.76),(.65,.76)],[(.65,.3),(.65,.77)]]:
   for i,(x,y) in enumerate(stroke):touch('touchStart' if i==0 else 'touchMove',x,y)
   touch('touchEnd',0,0)
  page.wait_for_function("window.a03Grace && !document.querySelector('#model').hidden",timeout=30000)
  # This is a real CDP touch, never assign a fictitious timestamp.
  # A software-only host can miss the one second window; distinguish that
  # from a gesture that actually was timestamped inside the allowed window.
  touch('touchStart',.80,.23)
  state=page.evaluate("""()=>({count:a03World.mountain.length,point:a03World.mountain.at(-1)[0],hidden:document.querySelector('#model').hidden,skip:document.querySelector('#skip').hidden,down:a03Downs.at(-1),grace:a03Grace,now:performance.now()})""")
  assert state['down']['type']=='touch'
  deadline=state['down'].get('grace',{}).get('deadline')
  within=deadline is None or state['down']['t']<=deadline
  if within:
   assert state['count']==4 and abs(state['point']['x']-.80)<.012 and abs(state['point']['y']-.23)<.012 and state['hidden'] and state['skip'],(mode,state)
   touch('touchMove',.81,.31);page.wait_for_timeout(2700)
   assert page.locator('#continue').is_hidden() and page.locator('#model').is_hidden()
   touch('touchEnd',0,0);page.locator('#raise').click()
  else:
   # Outside grace is intentionally an orbit/finish action, not another ink stroke.
   assert state['count']==3,(mode,state)
   touch('touchEnd',0,0)
  state['withinProductionGrace']=within
  expected=4 if within else 3
  page.set_viewport_size({'width':844,'height':390})
  # If reduced mode already reached final, no skip remains; either way can continue.
  if page.locator('#skip').is_visible():
   try:page.locator('#skip').click(force=True,timeout=2000)
   except Exception:pass
  page.locator('#continue').wait_for(timeout=30000)
  assert page.evaluate('a03World.mountain.length')==expected
  page.screenshot(path=out/f'{mode}-landscape.png')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
  page.locator('#rewrite').click()
  assert page.evaluate('a03World.mountain.length===0')
  report[mode]=state|{'rotation':True,'staleCancelled':within}
  c.close()
 # Freeze/active while the animation is preparing: only the completed view
 # may be exposed, and a Rewrite must cancel pending completion.
 c=b.new_context(viewport={'width':1280,'height':790},reduced_motion='no-preference')
 page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)));page.route('https://a03.invalid/**',route);page.goto('https://a03.invalid/'+entry);pick_up(page)
 paper=page.locator('section > canvas').first;box=paper.bounding_box()
 page.mouse.move(box['x']+box['width']*.35,box['y']+box['height']*.2);page.mouse.down();page.mouse.move(box['x']+box['width']*.4,box['y']+box['height']*.75);page.mouse.up()
 page.locator('#raise').click();cdp=c.new_cdp_session(page)
 cdp.send('Page.setWebLifecycleState',{'state':'frozen'});page.wait_for_timeout(1200);cdp.send('Page.setWebLifecycleState',{'state':'active'})
 page.locator('#continue').wait_for(timeout=30000);assert page.evaluate('a03World.mountain.length===1')
 page.locator('#rewrite').click();assert page.evaluate('a03World.mountain.length===0')
 report['lifecycle']={'frozenActive':True,'rewrite':True,'nativeHidden':False}
 c.close();b.close()
assert not report['errors'],report['errors'];(out/'results.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,ensure_ascii=False),flush=True)
