from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import json,os
root=Path(__file__).resolve().parent;repo=root/'repo';res=root/'results';out=root/'renders';out.mkdir(exist_ok=True)
test_html='''<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#f3efe5}canvas{display:block;width:960px;height:960px}</style><canvas id="model"></canvas><script type="module">
import {createView} from './view.js';
const canvas=document.querySelector('#model');
const view=createView(canvas);
const get=async n=>(await fetch('/data/'+n)).arrayBuffer();
window.renderFixed=async (name,tick,overhead=false)=>{
  const h=new Float32Array(await get(name+'-height.f32'));
  const d=new Float64Array(await get(name+'-'+tick+'-depth.f64'));
  const drops=await (await fetch('/data/'+name+'-drops.json')).json();
  // Test-only controlled snapshot, not a gameplay timer; original renderer and
  // unchanged height/depth values produced by the actual WritingWorld core.
  await new Promise(ok=>view.show(h,ok));
  const rain={drops,done:true,arrived:drops.length};
  await new Promise(ok=>view.rainfall(rain,h,()=>d,ok));
  if(overhead)await new Promise(ok=>view.overhead(ok));
  // Original capture invokes the actual terrain/lake render and reads same task.
  const output=document.createElement('canvas');output.width=output.height=960;
  view.capture(output.getContext('2d'));
  const url=output.toDataURL('image/png');view.stop();return url;
};
</script>'''
def serve(route):
 path=urlsplit(route.request.url).path
 if path=='/study.html':return route.fulfill(body=test_html,content_type='text/html')
 if path.startswith('/data/'):
  f=(res/path[len('/data/'):]).resolve();assert f.is_relative_to(res)
 else:
  f=(repo/path.lstrip('/')).resolve();assert f.is_relative_to(repo)
 return route.fulfill(path=f) if f.is_file() else route.fulfill(status=404)
import base64
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--enable-unsafe-swiftshader'])
 context=browser.new_context(viewport={'width':960,'height':960},reduced_motion='reduce')
 p=context.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('https://a04.invalid/**',serve)
 p.goto('https://a04.invalid/study.html');p.wait_for_function('typeof renderFixed==="function"')
 for name in ['full','cut']:
  for t in [276,600,1800,3600]:
   for overhead in ([False,True] if t==3600 else [True]):
    data=p.evaluate('([name,t,overhead])=>renderFixed(name,t,overhead)',[name,t,overhead])
    f=out/f'{name}-{t}-{"overhead" if overhead else "landscape"}.png';f.write_bytes(base64.b64decode(data.split(',')[1]));print(f.name,flush=True)
 assert not errors,errors
 (out/'metadata.json').write_text(json.dumps({'browser':browser.version,'source':'production createView, exact Node-computed field, fixed snapshot; no live-play time claim','errors':errors},indent=2))
 browser.close()
