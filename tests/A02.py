"""A02: fixed-timestamp, real canvas and input handler comparison; separate real-event smoke.
CHROME=/tmp/chromium python tests/A02.py --base /path/to/main --out /path/to/evidence
"""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import argparse,base64,json,os,time
p=argparse.ArgumentParser()
p.add_argument('--base',required=True);p.add_argument('--out',required=True)
a=p.parse_args();root=Path(__file__).resolve().parents[1];out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
def line(points,dt=45,start=0):
 return [[x,y,start+i*dt] for i,(x,y) in enumerate(points)]
def horizontal(x,y,length,n=13): return [(x+length*i/(n-1),y) for i in range(n)]
fixtures=[
 {'name':'fast','lines':[line(horizontal(.08,.16,.38),4)]},
 {'name':'slow','lines':[line(horizontal(.54,.16,.38),85)]},
 {'name':'turn','lines':[line([(.08,.32),(.14,.32),(.21,.32),(.27,.32),(.27,.37),(.27,.44),(.27,.48)],45)]},
 {'name':'dot/dwell','lines':[[[.60,.39,0],[.60,.39,700]]]},
 {'name':'long','lines':[line([(.08+i*.84/38,.61+.018*(i%9)/8) for i in range(39)],15)]},
 {'name':'edge','lines':[line([(.008,.74),(.008,.77),(.012,.81),(.019,.84)],20)]},
 {'name':'multiple','lines':[line(horizontal(.21,.80,.25),30),line(horizontal(.21,.85,.25),30),line(horizontal(.58,.80,.30),18),line(horizontal(.58,.85,.30),18)]},
]
(out/'fixtures.json').write_text(json.dumps(fixtures,indent=2))
def route(repo):
 def serve(r):
  path=(repo/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve()
  assert path.is_relative_to(repo)
  if not path.exists():return r.fulfill(status=404,body='missing')
  return r.fulfill(path=path)
 return serve
def save(page,uri,name):
 (out/name).write_bytes(base64.b64decode(uri.split(',')[1]))
 with Image.open(out/name) as im: im.verify()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 report={}
 for mode,repo in [('base',Path(a.base)),('a02',root)]:
  c=b.new_context(viewport={'width':1280,'height':1000},reduced_motion='reduce')
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('https://a02.invalid/**',route(repo));page.goto('https://a02.invalid/')
  data=page.evaluate("""async (fixtures)=>{
   const canvas=document.querySelector('canvas'),box=canvas.getBoundingClientRect();
   const {strokes}=await import('./ink.js'),{terrain}=await import('./terrain.mjs'),{rainCells}=await import('./rain.mjs');
   canvas.setPointerCapture=()=>{}; let t=100;
   for(const fixture of fixtures)for(const line of fixture.lines){
     for(let j=0;j<line.length;j++){
       const [x,y,dt]=line[j],type=j===0?'pointerdown':j===line.length-1?'pointerup':'pointermove';
       const event=new PointerEvent(type,{clientX:box.left+x*box.width,clientY:box.top+y*box.height,pointerId:1,button:0,buttons:type==='pointerup'?0:1,pointerType:'mouse',pressure:.5});
       Object.defineProperty(event,'timeStamp',{value:t+dt});canvas.dispatchEvent(event);
     } t+=line.at(-1)[2]+100;
   }
   const data=canvas.toDataURL();
   const {sheet}=await import('./paper.js'), flat=document.createElement('canvas');flat.width=flat.height=1440;
   const ctx=flat.getContext('2d');ctx.drawImage(sheet,0,0,1440,1440);ctx.drawImage(canvas,0,0);
   const rep=document.createElement('canvas');rep.width=rep.height=1440;
   const {write}=await import('./calligraphy.js');
   const hash=async arr=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',arr.buffer))).map(x=>x.toString(16).padStart(2,'0')).join('');
   let replayStrokes=strokes;
   try { replayStrokes=(await import('./ink-style.mjs')).snapshotInk(strokes); } catch {}
   write(rep.getContext('2d'),replayStrokes);
   const heightHash=await hash(terrain(strokes));
   const rain=Array.from(rainCells(strokes));
   const {WritingWorld}=await import('./world.mjs');
   const w=new WritingWorld();w.mountain.push(...strokes);w.raise();w.continueWriting();
   w.water.push(...strokes);w.beginRain();w.advanceFlow(6000);
   const world={height:await hash(w.heights),water:await hash(w.flow.depth),soil:await hash(w.flow.absorbed),budget:w.flow.budget(),tick:w.flow.tick};
   w.advanceFlow(18000);
   if(w.canAdvance){w.beginWood();w.wood.push(...strokes);world.plants=w.plant();}

   const raw=JSON.stringify(strokes);
   return {raw,heightHash,rain,world,replay:rep.toDataURL()===data,png:flat.toDataURL(),transparent:data};
  }""",fixtures)
  save(page,data.pop('png'),f'{mode}-sheet.png');save(page,data.pop('transparent'),f'{mode}-ink.png')
  report[mode]={**data,'errors':errors}
  assert not errors,errors
  if mode=='a02':assert data['replay'],'snapshot must replay exactly'
  c.close()
 assert report['base']['raw']==report['a02']['raw'],'sample data changed'
 assert report['base']['heightHash']==report['a02']['heightHash'],'terrain changed'
 assert report['base']['rain']==report['a02']['rain'],'rain changed'
 assert report['base']['world']==report['a02']['world'],'full deterministic world changed'
 assert ImageChops.difference(Image.open(out/'base-sheet.png').convert('RGB'),Image.open(out/'a02-sheet.png').convert('RGB')).getbbox()
 report['sameRaw']=True;report['sameWorld']=True;report['browser']=b.version
 # Test a real browser dispatch path with CDP pen events (emulated hardware).
 c=b.new_context(viewport={'width':1280,'height':850},reduced_motion='reduce')
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://a02.invalid/**',route(root));page.goto('https://a02.invalid/')
 canvas=page.locator('section > canvas').first
 box=canvas.bounding_box();cdp=c.new_cdp_session(page)
 for idx,force in enumerate([.16,.94]):
  y=box['y']+box['height']*(.20+.21*idx)
  for j in range(18):
   x=box['x']+box['width']*(.20+.6*j/17)
   cdp.send('Input.dispatchMouseEvent',{'type':'mousePressed' if j==0 else 'mouseMoved','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':force})
  cdp.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x,'y':y,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen','force':0})
 pressure=page.evaluate("""async()=>{
  const {strokes}=await import('./ink.js'),{inkMeta,snapshotInk}=await import('./ink-style.mjs'),{write}=await import('./calligraphy.js');
  const canvas=document.querySelector('canvas'),copy=document.createElement('canvas');copy.width=copy.height=1440;
  write(copy.getContext('2d'),snapshotInk(strokes));
  return {lengths:strokes.map(s=>s.length),pressure:strokes.map(s=>s.slice(0,-1).map(p=>inkMeta(p)?.pressure)),identical:copy.toDataURL()===canvas.toDataURL(),
          onlyRaw:strokes.every(s=>s.every(p=>Object.keys(p).join(',')==='x,y,t'))}
 }""")
 assert len(pressure['lengths'])==2 and pressure['identical'] and pressure['onlyRaw']
 assert max(pressure['pressure'][0])<.3 and min(pressure['pressure'][1])>.8,pressure
 canvas.screenshot(path=out/'emulated-pen.png')
 # actual mouse: write, outside capture, rewrite. Pointer cancellation separately.
 page.locator('#rewrite').click();box=canvas.bounding_box()
 page.mouse.move(box['x']+box['width']*.5,box['y']+box['height']*.25);page.mouse.down()
 page.mouse.move(box['x']+box['width']*.5,box['y']+box['height']*.66,steps=7)
 page.mouse.move(box['x']+box['width']+12,box['y']+box['height']*.67,steps=4);page.mouse.up()
 actual=page.evaluate("""async()=>{let {strokes}=await import('./ink.js');return {n:strokes.length,outside:strokes[0].at(-1).x>1}}""")
 assert actual['n']==1 and actual['outside'],actual
 page.locator('#rewrite').click()
 assert canvas.evaluate("c=>!c.getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")
 assert not errors,errors
 report['penEmulated']=pressure;report['mouse']=actual;report['errors']=errors
 c.close();b.close()
(out/'results.json').write_text(json.dumps(report,indent=2))
print('PASS fixed 7 cases; identical samples, terrain, rain and candidate replay; emulated pen, real mouse capture/rewrite',flush=True)
