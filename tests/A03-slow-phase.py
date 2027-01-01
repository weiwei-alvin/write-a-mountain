"""Capture exact planned instants using original renderer, not timed playback.
Use CHROME=/tmp/chromium python tests/A03-slow-phase.py --old /tmp/wam-a03 --out /tmp/a03-phase
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import os,json,argparse,base64
p=argparse.ArgumentParser();p.add_argument('--old',required=True);p.add_argument('--out',required=True);a=p.parse_args()
new=Path(__file__).resolve().parents[1];old=Path(a.old).resolve();out=Path(a.out);out.mkdir(exist_ok=True,parents=True)
fixture=json.loads((new/'tests'/'03.json').read_text())['standard']
html="""<!doctype html><style>body{margin:0}canvas{width:960px;height:960px}</style><canvas id="m"></canvas><script type="module">
import {createView} from './view.js';import {terrain} from './terrain.mjs';import {write} from './calligraphy.js';import {cinematicPose,prepareCinematic,END_MS} from './cinematic.mjs';
const view=createView(document.querySelector('#m'));
window.render=async (paths,t)=>{
 const strokes=paths.map(s=>s.map(([x,y,t])=>({x,y,t})));
 const paper=document.createElement('canvas');paper.width=paper.height=1440;write(paper.getContext('2d'),strokes);
 const field=terrain(strokes);window.phaseTime=t;
 // The observation hook changes only the analytic sample instant, not the
 // height field, camera pose, ink material or production input path.
 view.show(field,()=>{},paper);
 const r=window.phaseFrame;const pose=cinematicPose(prepareCinematic(field),t),duration=END_MS;
 view.stop();return {r,pose,duration};
};
</script>"""
report={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 for name,root in [('old',old),('slow',new)]:
  c=b.new_context(viewport={'width':960,'height':960},reduced_motion='no-preference');page=c.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  def route(r):
   path=urlsplit(r.request.url).path
   if path=='/phase.html':return r.fulfill(body=html,content_type='text/html')
   pp=(root/path.lstrip('/')).resolve();assert pp.is_relative_to(root)
   if pp.name=='view.js':
    s=pp.read_text().replace('const elapsed=start===undefined?0:performance.now()-start;','const elapsed=window.phaseTime;').replace('renderer.render(scene,camera);','renderer.render(scene,camera);window.phaseFrame=canvas.toDataURL("image/png");')
    assert 'window.phaseTime' in s
    return r.fulfill(body=s,content_type='text/javascript')
   return r.fulfill(path=pp)
  page.route('https://phase.invalid/**',route);page.goto('https://phase.invalid/phase.html');page.wait_for_function('typeof render==="function"')
  for t in (0,1100,2000,2600,3300,4000):
   r=page.evaluate('([paths,t])=>render(paths,t)',[fixture,t]);(out/f'{name}-{t}.png').write_bytes(base64.b64decode(r.pop('r').split(',')[1]));report[f'{name}-{t}']=r;print(name,t,r,flush=True)
  assert not errs,errs;c.close()
 b.close()
(out/'results.json').write_text(json.dumps(report,indent=2))
