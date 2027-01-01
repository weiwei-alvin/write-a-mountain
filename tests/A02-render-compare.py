"""A02 diagnostic, not formal 17B: exact world, identical direct render work, A/B/A."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from statistics import median
import os,json,argparse
p=argparse.ArgumentParser();p.add_argument('--base',required=True);p.add_argument('--candidate',required=True);p.add_argument('--out',required=True);a=p.parse_args()
base=Path(a.base).resolve();candidate=Path(a.candidate).resolve()
standard=json.loads((base/'tests/03.json').read_text())['standard']
water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]
wood=[[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]]
def route(repo):
 def serve(r):
  f=(repo/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve();assert f.is_relative_to(repo)
  if f.name=='index.html':return r.fulfill(body='<canvas></canvas>',content_type='text/html')
  if f.name=='view.js':
   code=f.read_text().replace('return {show, stop,','''return {prepare(w){
     setTerrain(w.heights); yaw=tilt=0; lake.update(w.flow.depth,6);draw();orbit.prepare(renderer,w.heights,w.flow.depth);},
     spin(t){moving(true);yaw=t;tilt=1.22;draw();renderer.getContext().finish();return renderer.info.render.triangles;},
     show, stop,''')
   assert 'spin(t)' in code
   return r.fulfill(body=code,content_type='text/javascript')
  return r.fulfill(path=f)
 return serve
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 rows=[]
 for mode,repo in [('base1',base),('candidate',candidate),('base2',base)]:
  c=b.new_context(viewport={'width':1482,'height':687},reduced_motion='reduce')
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('https://a02.invalid/**',route(repo));page.goto('https://a02.invalid/')
  row=page.evaluate('''async ([mountain,water,wood])=>{
   const {createView}=await import('./view.js'),{WritingWorld}=await import('./world.mjs');
   const w=new WritingWorld(),v=createView(document.querySelector('canvas'));
   const add=ls=>w.current.push(...ls.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
   add(mountain);w.raise();w.continueWriting();add(water);w.beginRain();w.advanceFlow(6000);w.beginWood();add(wood);w.plant();v.prepare(w);v.plant(w);window.v=v;
   const h=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a.buffer))).map(x=>x.toString(16).padStart(2,'0')).join('');
   const gl=document.querySelector('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');
   return {state:{h:await h(w.heights),d:await h(w.flow.depth),s:await h(w.flow.absorbed),trees:w.seedlings.length,treeState:w.seedlings,budget:w.flow.budget()},renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
  }''',[standard,water,wood])
  page.evaluate('v.spin(0)')
  perf=page.evaluate('''()=>new Promise(resolve=>{let bins=Array(20).fill(0),start=performance.now(),frames=0,triangles=0;
    function step(){let dt=performance.now()-start;if(dt>=20000)return resolve({elapsed:dt,bins,frames,triangles});
      triangles=v.spin(dt*.0002);let end=performance.now()-start;if(end<20000){bins[Math.floor(end/1000)]++;frames++}requestAnimationFrame(step);}
      requestAnimationFrame(step);
  })''')
  row.update(mode=mode,perf=perf,fps=perf['frames']*1000/perf['elapsed'],median=median(perf['bins']),errors=errors)
  assert not errors,errors
  if rows:assert row['state']==rows[0]['state']
  rows.append(row);print(mode,row['state']['trees'],row['fps'],row['median'],perf['bins'],flush=True);c.close()
 b.close()
Path(a.out).write_text(json.dumps(rows,indent=2))
