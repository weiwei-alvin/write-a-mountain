"""Actual UI, exact input/world and camera registration; test-only observation hooks.
CHROME=/tmp/chromium python tests/A03-interaction.py --out /tmp/evidence/A03
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from PIL import Image,ImageFilter
import numpy as np
import os,base64,json,argparse,time
p=argparse.ArgumentParser();p.add_argument('--out',required=True);a=p.parse_args();root=Path(__file__).resolve().parents[1];out=Path(a.out);out.mkdir(exist_ok=True,parents=True)
f=json.loads((root/'tests/03.json').read_text());std=f['standard']
left=[[[x*.76-.007,y,t] for x,y,t in s] for s in std]
free=[[[.15,.30,0],[.21,.54,250],[.25,.72,440],[.47,.77,700],[.77,.73,980]],[[.52,.13,1050],[.48,.37,1300],[.54,.68,1600]],[[.84,.29,1720],[.76,.48,1930],[.77,.73,2150]]]
fixtures={'standard':std,'skewed':f['skew'],'left':left,'free':free}
(out/'fixtures.json').write_text(json.dumps(fixtures,indent=2))
def route(r):
 path=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve();assert path.is_relative_to(root)
 if path.name=='ink.js':
  s=path.read_text().replace('const world = new WritingWorld();','const world = new WritingWorld();window.a03World=world;window.pauseFixture=()=>clearTimeout(idleTimer);').replace('writeUntil=performance.now()+1000;','writeUntil=performance.now()+1000;window.a03GraceDeadline=writeUntil;')
  return r.fulfill(body=s,content_type='text/javascript')
 if path.name=='view.js':
  s=path.read_text()
  target='renderer.render(scene,camera);'
  hook="""renderer.render(scene,camera);
      if(window.a03Collect){
        const info={at:performance.now(),width:canvas.width,zoom:camera.zoom,yaw,tilt,scale:mesh.scale.y,
          focus:typeof focusBlend==='undefined'?0:focusBlend,ink:mesh.material.uniforms.inkBlend?.value??0,
          pos:camera.position.toArray(),indices:geometry.index.count};
        if(!window.a03Frames.length)window.a03First=canvas.toDataURL();
        window.a03Frames.push(info);
      }"""
  assert s.count(target)==1
  s=s.replace('const elapsed=start===undefined?0:performance.now()-start;','const age=start===undefined?0:performance.now()-start; const elapsed=window.a03Hold?Math.min(age,1200):age;')
  return r.fulfill(body=s.replace(target,hook),content_type='text/javascript')
 return r.fulfill(path=path) if path.is_file() else r.fulfill(status=404,body='not found')
def save(data,name): (out/name).write_bytes(base64.b64decode(data.split(',')[1]))
def setup(page):
 page.route('https://a03.invalid/**',route);page.goto('https://a03.invalid/'+entry);pick_up(page)
 page.evaluate('window.a03Collect=false;window.a03Frames=[]')
 page.locator('#skip').wait_for(state='attached',timeout=5000)
def fixed(page,paths):
 page.evaluate('''paths=>{
   const paper=document.querySelector('canvas'),box=paper.getBoundingClientRect();
   paper.setPointerCapture=()=>{};
   for(const line of paths)for(let i=0;i<line.length;i++){
     const [x,y,t]=line[i],type=i===0?'pointerdown':i===line.length-1?'pointerup':'pointermove';
     const e=new PointerEvent(type,{pointerId:1,pointerType:'mouse',button:0,buttons:type==='pointerup'?0:1,clientX:box.left+x*box.width,clientY:box.top+y*box.height});
     Object.defineProperty(e,'timeStamp',{value:100+t});paper.dispatchEvent(e);
   }
   window.pauseFixture(); // Manual fixture screenshots may take longer than the idle timeout.
 }''',paths)
def collect(page):page.evaluate('window.a03Collect=true;window.a03Frames=[]')
def world(page):
 return page.evaluate('''async()=>{const w=a03World; const h=async a=>a?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a.buffer))).map(x=>x.toString(16).padStart(2,'0')).join(''):null;
  return {raw:JSON.stringify(w.mountain),hash:await h(w.heights),current:w.current===w.water?'water':w.current===w.wood?'wood':'mountain'};}''')
def pose(page):
 a=page.evaluate('a03Frames.at(-1)');return {k:a[k] for k in ['width','zoom','yaw','tilt','scale','focus','ink','pos','indices']}
def normal(page,paths,label,skip=False):
 setup(page);fixed(page,paths)
 save(page.evaluate("document.querySelector('canvas').toDataURL()"),label+'-raw.png')
 page.locator('section').screenshot(path=out/f'{label}-before.png')
 collect(page);start=time.monotonic();page.locator('#raise').click()
 if skip:
  page.locator('#skip').wait_for();page.locator('#skip').click(force=True,timeout=5000)
 page.locator('#continue').wait_for(timeout=30000)
 t=time.monotonic()-start
 assert page.locator('#skip').is_hidden()
 result={'world':world(page),'pose':pose(page),'seconds':t,'frames':page.evaluate('a03Frames')}
 save(page.evaluate('a03First'),label+'-first.png')
 page.locator('section').screenshot(path=out/f'{label}-final.png')
 return result
entry='?genesis' if os.getenv('GENESIS') else ''
def pick_up(page):
 if entry:
  page.locator('#pick').click()
  page.wait_for_selector('[data-phase=WRITING]')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 report={'cases':{},'errors':[],'browser':b.version}
 def new(reduced='no-preference'):
  c=b.new_context(viewport={'width':900,'height':740},reduced_motion=reduced)
  page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)));return c,page
 for name,paths in fixtures.items():
  c,page=new();r=normal(page,paths,name);report['cases'][name]=r
  assert r['frames'][0]['scale']<.002 and r['frames'][0]['ink']==1 and r['frames'][0]['tilt']==0
  assert r['pose']['scale']==1 and r['pose']['ink']==0 and r['pose']['focus']==1 and r['pose']['indices']==255*255*6
  assert r['frames'][0]['indices']<r['pose']['indices']
  raw=np.asarray(Image.open(out/f'{name}-raw.png').convert('RGBA').resize((960,960),Image.Resampling.LANCZOS))[:,:,3]>90
  rendered=np.asarray(Image.open(out/f'{name}-first.png').convert('RGB')).mean(axis=2)<150
  near_raw=np.asarray(Image.fromarray((raw*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0
  near_rendered=np.asarray(Image.fromarray((rendered*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0
  align={'recall2px':float((raw&near_rendered).sum()/raw.sum()),'precision2px':float((rendered&near_raw).sum()/rendered.sum())}
  assert min(align.values())>=.98,align
  r['registration']=align
  assert r['world']['current']=='mountain'
  # Continue actually returns to pure overhead and to the water state.
  if name=='standard':
   page.locator('#continue').click();page.wait_for_function("document.querySelector('h1').textContent.includes('水')")
   assert world(page)['current']=='water'
   p0=pose(page);assert p0['yaw']==0 and p0['tilt']==0 and p0['focus']==0, p0
   report['waterOverhead']=p0
  c.close();print(name,r['seconds'],r['pose'],flush=True)
 # Skip and reduced motion present the same final camera and same world.
 expected=report['cases']['left']
 for name,reduce,skip in [('skip','no-preference',True),('reduced','reduce',False)]:
  c,page=new(reduce);r=normal(page,left,name,skip=skip);report[name]=r
  assert r['world']==expected['world'] and r['pose']==expected['pose'],(name,r['pose'],expected['pose'])
  c.close()
 # True browser mouse event during the post-first-render grace. Hold down past
 # the old finish callback; no stale completion is allowed to steal the paper.
 for mode in ['no-preference','reduce']:
  c,page=new(mode);setup(page);paper=page.locator('section > canvas').first
  box=paper.bounding_box()
  def at(x,y):return (box['x']+box['width']*x,box['y']+box['height']*y)
  for s in left:
   for i,(x,y,t) in enumerate(s):
    page.mouse.move(*at(x,y))
    if i==0:page.mouse.down()
   page.mouse.up()
  collect(page)
  page.wait_for_function("a03Frames.length>0 && !document.querySelector('#model').hidden",timeout=30000)
  x,y=at(.79,.27);page.mouse.move(x,y);page.mouse.down()
  result=page.evaluate('''()=>({n:a03World.mountain.length,point:a03World.mountain.at(-1)[0],modelHidden:document.querySelector('#model').hidden,skipHidden:document.querySelector('#skip').hidden})''')
  assert result['n']==4 and result['modelHidden'] and result['skipHidden'],(mode,result)
  assert abs(result['point']['x']-.79)<.004 and abs(result['point']['y']-.27)<.004,result
  page.wait_for_timeout(2800);assert page.locator('#continue').is_hidden() and page.locator('#model').is_hidden()
  page.mouse.move(*at(.80,.34));page.mouse.up();page.locator('#raise').click();page.locator('#continue').wait_for(timeout=30000)
  assert page.evaluate('a03World.mountain.length===4')
  report['grace-'+mode]=result|{'staleCancelled':True}
  page.locator('#rewrite').click();assert page.evaluate('a03World.mountain.length===0')
  c.close()
 c,page=new();setup(page);fixed(page,std);collect(page);page.locator('#raise').click();page.locator('#skip').wait_for()
 page.locator('#rewrite').click();page.wait_for_timeout(2900)
 assert page.locator('#model').is_hidden() and page.locator('#continue').is_hidden() and page.locator('#skip').is_hidden()
 assert page.evaluate("a03World.heights===null && a03World.mountain.length===0 && !document.querySelector('canvas').getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")
 report['rewriteDuringReveal']=True;c.close()
 # Deterministic delivery-boundary regression: in the slow mobile run a
 # real pointerdown was timestamped before the grace deadline but dispatched
 # on the model after it became interactive. Preserve that same raw event.
 c,page=new();setup(page);fixed(page,left);page.locator('#raise').click();page.locator('#continue').wait_for(timeout=30000)
 delayed=page.evaluate('''()=>{const model=document.querySelector('#model'),paper=document.querySelector('section>canvas'),box=model.getBoundingClientRect();model.setPointerCapture=paper.setPointerCapture=()=>{};
  const e=new PointerEvent('pointerdown',{pointerType:'touch',pointerId:5,button:0,buttons:1,clientX:box.left+.81*box.width,clientY:box.top+.24*box.height});Object.defineProperty(e,'timeStamp',{value:a03GraceDeadline-100});model.dispatchEvent(e);
  return {n:a03World.mountain.length,p:a03World.mountain.at(-1)[0],hidden:model.hidden};}''')
 assert delayed['n']==4 and delayed['hidden'] and abs(delayed['p']['x']-.81)<.01 and abs(delayed['p']['y']-.24)<.01,delayed
 report['delayedModelDown']=delayed;c.close()
 # A real drag may take over during the post-grace portion of the reveal.
 # Hold analytic animation time at 1.2s only here to make the window reliable
 # even on a heavily throttled software renderer (not a performance test).
 c,page=new();setup(page);fixed(page,std);page.evaluate('window.a03Hold=true');page.locator('#raise').click()
 page.wait_for_function("document.querySelector('#model').classList.contains('orbit') && !document.querySelector('#skip').hidden",timeout=30000)
 box=page.locator('#model').bounding_box();x=box['x']+box['width']*.52;y=box['y']+box['height']*.5
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+box['width']*.04,y+box['height']*.03,steps=3);page.mouse.up()
 page.locator('#continue').wait_for(timeout=30000)
 assert page.evaluate('a03World.mountain.length===3')
 report['dragAfterGrace']=True;c.close();b.close()
(out/'results.json').write_text(json.dumps(report,indent=2))
assert not report['errors'],report['errors']
print('PASS exact world/camera, actual grace/resume, skip, reduced and Rewrite',flush=True)
