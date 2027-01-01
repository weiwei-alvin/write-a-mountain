"""Three paired renders and mature-orbit FPS using real fixed-step inputs.
Only the test route injects camera control; no production test hooks.
CHROME=/path/to/chrome OUT_16A=/tmp/16A python tests/16A.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json, base64
root=Path.cwd()
out=Path(os.environ.get('OUT_16A','evidence/16A'));out.mkdir(parents=True,exist_ok=True)
standard=json.loads((root/'tests/03.json').read_text())['standard']
water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]
wood=[[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]]
dense=[];y=.15
while y<=.86:
 dense.append([[.08,y],[.92,y]]);y+=.035
fixtures={'standard':(water,wood),'left':(water[1:2],wood),'right':(water[2:],wood),'stress':(water+dense,wood+dense)}

def serve(route):
    f=root/route.request.url.split('invalid/')[1]
    if f==root:return route.fulfill(body='<canvas></canvas>',content_type='text/html')
    if f.name=='view.js':
        code=f.read_text().replace('return {show, stop,', '''return {prepare(w){
          setTerrain(w.heights);yaw=tilt=0;lake.update(w.flow.depth,6);draw();
          orbit.prepare(renderer,w.heights,w.flow.depth);
        },spin(t){moving(true);yaw=t;tilt=1.22;draw();return renderer.info.render.triangles;},
        shot(a,b){moving(false);yaw=a;tilt=b;draw();return canvas.toDataURL();},show, stop,''')
        assert 'prepare(w)' in code
        return route.fulfill(body=code,content_type='text/javascript')
    route.fulfill(path=f,content_type='text/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    growth=bool(os.getenv('GROWTH_ONLY'))
    p=browser.new_page(viewport={'width':1482,'height':687},reduced_motion='no-preference' if growth else 'reduce')
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    report={'browser':browser.version,'viewport':[1482,687],'cases':{}}
    for name,(rain,trees) in fixtures.items():
        if growth and name!='standard':continue
        p.goto('https://local.invalid/')
        if growth:p.evaluate("()=>{window.now=0;performance.now=()=>window.now;window.requestAnimationFrame=()=>1;}")
        result=p.evaluate('''async ([mountain,water,wood])=>{
          const {createView}=await import('./view.js'),{WritingWorld}=await import('./world.mjs');
          const view=createView(document.querySelector('canvas')),w=new WritingWorld();
          const add=ls=>w.current.push(...ls.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
          add(mountain);w.raise();w.continueWriting();add(water);w.beginRain();w.advanceFlow(6000);if(!w.beginWood())throw Error('rain not done');add(wood);w.plant();
          const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(i=>i.toString(16).padStart(2,'0')).join('');
          const state=async()=>({tick:w.flow.tick,heights:await hash(w.heights),depth:await hash(w.flow.depth),soil:await hash(w.flow.absorbed),plants:await hash(new Uint32Array(w.seedlings)),budget:w.flow.budget()});
          const before=await state();view.prepare(w);view.plant(w);window.spin=view.spin;window.shot=view.shot;window.state=state;
          const gl=document.querySelector('canvas').getContext('webgl2'), ext=gl.getExtension('WEBGL_debug_renderer_info');
          return {before,plants:w.seedlings.length,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
        }''',[standard,rain,trees]);report['cases'][name]=result
        assert result['plants']>0
        if name=='standard':assert result['before']==json.loads((root/'evidence/P0/after.json').read_text())
        if growth:
            for label,ms in [('sprout',0),('growing',1100),('mature',3000)]:
                p.evaluate('ms=>{window.now=ms}',ms)
                data=p.evaluate('()=>shot(-.32,1.22)');(out/f'{label}.png').write_bytes(base64.b64decode(data.split(',')[1]))
            assert len({(out/f'{label}.png').read_bytes() for label in ['sprout','growing','mature']})==3
            assert p.evaluate('state()')==result['before']
            continue
        for angle,a,b in [('top',0,0),('side',-.32,1.22)]:
            data=p.evaluate('([a,b])=>shot(a,b)',[a,b]);(out/f'{name}-{angle}.png').write_bytes(base64.b64decode(data.split(',')[1]))
        assert p.evaluate('state()')==result['before'],'rendering modified the deterministic world'
        print(name,result['plants'],result['renderer'],flush=True)
        if name not in ('standard','stress') or os.getenv('NO_PERF'):continue
        p.evaluate('spin(0)')
        perf=p.evaluate('''()=>new Promise(resolve=>{
          const start=performance.now(),bins=Array(30).fill(0);let frames=0,triangles=0;
          function frame(){const ms=performance.now()-start;if(ms>=30000)return resolve({ms,frames,fps:frames*1000/ms,seconds:bins,triangles});
            bins[Math.floor(ms/1000)]++;triangles=spin(ms*.0002);frames++;requestAnimationFrame(frame);}
          requestAnimationFrame(frame);
        })''');perf['windowsAtLeast30']=sum(n>=30 for n in perf['seconds']);report['cases'][name]['perf']=perf
        assert p.locator('canvas').evaluate('c=>c.width')==480
        assert p.evaluate('state()')==result['before']
        print(name,perf,flush=True)
    assert not errors,errors
    (out/('growth.json' if growth else 'results.json')).write_text(json.dumps(report,indent=2))
    browser.close()
