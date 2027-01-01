"""Use real terrain/flow and WebGL rendering; route adds only snapshot/observation.
CHROME=/path/to/chrome python tests/A01.py --base /path/to/base --out evidence/A01
--headed uses the installed browser/GPU. --quick skips comparative performance.
"""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
import os,sys,json,base64,argparse,hashlib
from statistics import median
p=argparse.ArgumentParser();p.add_argument('--base',required=True);p.add_argument('--out',required=True);p.add_argument('--headed',action='store_true');p.add_argument('--quick',action='store_true');p.add_argument('--one',action='store_true');args=p.parse_args()
root=Path(__file__).resolve().parents[1];base=Path(args.base).resolve();out=Path(args.out).resolve();out.mkdir(exist_ok=True,parents=True)
f=json.loads((root/'tests/03.json').read_text())
free=[[[.15,.30,0],[.21,.54,250],[.25,.72,440],[.47,.77,700],[.77,.73,980]],[[.52,.13,1050],[.48,.37,1300],[.54,.68,1600]],[[.84,.29,1720],[.76,.48,1930],[.77,.73,2150]]]
water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]
wood=[[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]]
fixtures={'standard':f['standard'],'skew':f['skew'],'free':free}
(out/'fixtures.json').write_text(json.dumps({'mountains':fixtures,'water':water,'wood':wood,'flowMs':6000,'cameras':{'top':[0,0],'low':[0,70],'side':[-28,61]}},indent=2))
report={'viewport':[1482,687],'renderTarget':960,'modes':{},'errors':[]}
def serve_for(repo):
    def serve(route):
        path=(repo/(urlsplit(route.request.url).path.lstrip('/') or 'index.html')).resolve();assert path.is_relative_to(repo)
        if path.name=='index.html':return route.fulfill(body='<canvas></canvas>',content_type='text/html')
        if path.name=='view.js':
            s=path.read_text().replace('return {show, stop,','''return {prepare(w){setTerrain(w.heights);yaw=0;tilt=0;lake.update(w.flow.depth,6);draw();},
              shot(a,b,seconds=6){moving(false);yaw=a;tilt=b;lake.update(window.w.flow.depth,seconds);draw();return canvas.toDataURL();},
              dryShot(a,b){moving(false);yaw=a;tilt=b;lake.mesh.visible=false;draw();return canvas.toDataURL();},
              benchDraw(){draw();renderer.getContext().finish();return renderer.info.render.triangles;},
              size(p){renderer.setSize(p,p,false);},
              info(){const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures};},
              show, stop,''')
            assert 'benchDraw()' in s
            return route.fulfill(body=s,content_type='text/javascript')
        if not path.is_file():return route.fulfill(status=404,body='not found')
        return route.fulfill(path=path,content_type='text/javascript')
    return serve
def screenshot(page,expr,path):
    uri=page.evaluate(expr);path.write_bytes(base64.b64decode(uri.split(',')[1]))
    with Image.open(path) as im:assert im.size==(960,960);im.verify()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],headless=not args.headed,args=['--enable-unsafe-swiftshader'])
    report['browser']=b.version
    for mode,repo in [('base',base),('a01',root)]:
        if args.one and mode=='base':continue
        c=b.new_context(viewport={'width':1482,'height':687},reduced_motion='reduce')
        page=c.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)));page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' else None)
        page.route('https://local.invalid/**',serve_for(repo));m=report['modes'][mode]={}
        for label,paths in fixtures.items():
            if args.one and label!='standard':continue
            page.goto('https://local.invalid/')
            s=page.evaluate('''async ([mountain,rain])=>{
              const {createView}=await import('./view.js'),{WritingWorld}=await import('./world.mjs');
              const w=window.w=new WritingWorld(),v=window.v=createView(document.querySelector('canvas'));
              const add=lines=>w.current.push(...lines.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
              add(mountain);w.raise();w.continueWriting();add(rain);w.beginRain();w.advanceFlow(6000);
              const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(i=>i.toString(16).padStart(2,'0')).join('');
              window.state=async()=>({tick:w.flow.tick,heights:await hash(w.heights),depth:await hash(w.flow.depth),soil:await hash(w.flow.absorbed),wetCells:w.flow.depth.reduce((n,x)=>n+(x>=.002),0),budget:w.flow.budget()});
              const before=await state();const start=performance.now();v.prepare(w);
              return {before,info:v.info(),prepareMs:performance.now()-start};
            }''',[paths,water])
            m[label]=s;print(mode,label,s['info'],s['prepareMs'],flush=True)
            for name,expr in [('top','()=>v.shot(0,0)'),('low','()=>v.shot(0,Math.PI*70/180)'),('side','()=>v.shot(-Math.PI*28/180,Math.PI*61/180)')]:
                screenshot(page,expr,out/f'{mode}-{label}-{name}.png')
            if label=='standard':
                screenshot(page,'()=>v.dryShot(0,Math.PI*80/180)',out/f'{mode}-{label}-dry.png')
                screenshot(page,'()=>v.shot(0,Math.PI*70/180)',out/f'{mode}-{label}-water.png')
                if not args.quick:
                    # Test fixed view, complete the same GPU work each frame in both variants.
                    # Real rain behavior and input regression are separate tests.
                    page.evaluate('v.size(480)')
                    d=page.evaluate('''()=>new Promise(resolve=>{
                      const t=performance.now(),bins=Array(30).fill(0);let frames=0,triangles=0;
                      function frame(){const before=performance.now()-t;if(before>=30000)return resolve({elapsed:before,bins,frames,triangles});
                      triangles=v.benchDraw();const ms=performance.now()-t;if(ms<30000){bins[Math.floor(ms/1000)]++;frames++;}requestAnimationFrame(frame)}
                      requestAnimationFrame(frame)
                    })''')
                    d.update(fps=d['frames']*1000/d['elapsed'],median=median(d['bins']),min=min(d['bins']),secondsAt30=sum(n>=30 for n in d['bins']))
                    s['performance480']=d;print(mode,'PERF',d,flush=True)
                    page.evaluate('v.size(960)')
            assert page.evaluate('state()')==s['before']
        c.close()
    b.close()
if not args.one:
    for label in fixtures:
        assert report['modes']['base'][label]['before']==report['modes']['a01'][label]['before'],'material changed physics'
        for angle in ['top','low','side']:
            i=Image.open(out/f'base-{label}-{angle}.png').convert('RGB')
            j=Image.open(out/f'a01-{label}-{angle}.png').convert('RGB')
            assert ImageChops.difference(i,j).getbbox() is not None
    report['stateIdentical']=True
assert not report['errors'],report['errors']
(out/'results.json').write_text(json.dumps(report,indent=2));print('PASS fixed camera and state',flush=True)
