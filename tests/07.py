"""Ticket 07 opt-in trial. CHROME=/path/to/chrome python tests/07.py [--headed]
Observation hooks only: expose actual draw, camera, fog uniforms, and world state.
Fixed-camera 30s GPU-completion benchmark, plus actual page lifecycle.
"""
import argparse, json, os, time, hashlib
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
from statistics import median
p=argparse.ArgumentParser();p.add_argument('--headed',action='store_true');p.add_argument('--out',default='evidence/07');args=p.parse_args()
root=Path(__file__).resolve().parents[1]; out=Path(args.out).resolve();out.mkdir(parents=True,exist_ok=True)
standard=json.loads((root/'tests/03.json').read_text())['standard']
report={'base':'45036a99b9d3c13854c8303438f56ddc9a84dc19','viewport':[1482,687],'errors':[],'modes':{}}
def serve(route):
    path=(root/(urlsplit(route.request.url).path.lstrip('/') or 'index.html')).resolve()
    assert path.is_relative_to(root)
    if path.name=='view.js':
        s=path.read_text();mark='  return {show, stop, overhead, reset, rainfall, capture};'
        assert s.count(mark)==1
        s=s.replace(mark,'''  window.fogQA={draw,renderer, camera, mist, read:()=>{
          const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');
          return {yaw,tilt,zoom:camera.zoom,visible:mist?.mesh.visible??false,seconds:mist?.mesh.material.uniforms.seconds.value??null,
          geometry:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
          calls:renderer.info.render.calls,renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
        }};\n'''+mark)
        s=s.replace('renderer.render(scene,camera);','renderer.render(scene,camera);window.drawCount=(window.drawCount||0)+1;')
        return route.fulfill(body=s,content_type='text/javascript')
    if path.name=='ink.js':
        s=path.read_text().replace('const world = new WritingWorld();','const world = new WritingWorld();window.testWorld=world;')
        return route.fulfill(body=s,content_type='text/javascript')
    if not path.is_file():return route.fulfill(status=404,body='not found')
    route.fulfill(path=path,content_type={'html':'text/html','js':'text/javascript','mjs':'text/javascript','webp':'image/webp','png':'image/png'}.get(path.suffix[1:],'application/octet-stream'))
def benchmark(page):
    return page.evaluate('''()=>new Promise(resolve=>{
      const {draw,renderer}=fogQA,gl=renderer.getContext(),times=[];
      const start=performance.now();
      function frame(){if(performance.now()-start>=30000){resolve({times,elapsed:performance.now()-start});return;}
        draw();gl.finish();times.push(performance.now()-start);requestAnimationFrame(frame);
      }requestAnimationFrame(frame);
    })''')
def summarize(b):
    bins=[sum(i*1000<=x<(i+1)*1000 for x in b['times']) for i in range(30)]
    return {'elapsedMs':b['elapsed'],'frames':len(b['times']),'fps':len(b['times'])/(b['elapsed']/1000),'secondBins':bins,'median':median(bins),'secondsAt30':sum(v>=30 for v in bins)}
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],headless=not args.headed,args=['--enable-unsafe-swiftshader'])
    report['browser']=b.version
    for mode in ['off','on']:
        context=b.new_context(viewport={'width':1482,'height':687},reduced_motion='reduce',accept_downloads=True)
        page=context.new_page()
        page.on('pageerror',lambda e:report['errors'].append(str(e)))
        page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' else None)
        page.route('https://local.invalid/**',serve);page.goto('https://local.invalid/?mist='+('1' if mode=='on' else '0'))
        page.evaluate('''async paths=>{const {strokes}=await import('./ink.js');strokes.push(...paths.map(s=>s.map(([x,y,t])=>({x,y,t}))));}''',standard)
        page.locator('#raise').click();model=page.locator('#model.orbit');model.wait_for(timeout=60000)
        r=report['modes'][mode]={'front':page.evaluate('fogQA.read()')}
        def snap(name):
            page.evaluate('fogQA.draw()');model.screenshot(path=out/f'{mode}-{name}.png')
        snap('front')
        r['fixedTerrain']=page.evaluate('''()=>Array.from(testWorld.heights)''')
        r['terrainHash']=hashlib.sha256(json.dumps(r.pop('fixedTerrain')).encode()).hexdigest()
        r['benchmark']=summarize(benchmark(page))
        print(mode,r['front'],r['benchmark'],flush=True)
        box=model.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
        def drag(dx,dy):
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+box['width']*dx/360,y+box['height']*dy/180);page.mouse.up()
        drag(70,-12);snap('side');r['side']=page.evaluate('fogQA.read()')
        drag(-70,-85);snap('top');r['top']=page.evaluate('fogQA.read()')
        drag(0,80);snap('front-revisit')
        if mode=='on':
            # Actual system preference changes. Static reduced-motion images
            # must match even after waiting; normal motion must advance.
            r['reducedA']=page.evaluate('fogQA.read()');count=page.evaluate('window.drawCount')
            page.wait_for_timeout(1400);r['reducedB']=page.evaluate('fogQA.read()');r['reducedNoIdleDraw']=page.evaluate('window.drawCount')==count
            page.emulate_media(reduced_motion='no-preference');page.wait_for_timeout(2600)
            r['animatedA']=page.evaluate('fogQA.read()');model.screenshot(path=out/'on-moving-a.png')
            page.wait_for_timeout(3500);r['animatedB']=page.evaluate('fogQA.read()');model.screenshot(path=out/'on-moving-b.png')
            page.emulate_media(reduced_motion='reduce')
            page.wait_for_function("matchMedia('(prefers-reduced-motion: reduce)').matches")
            page.wait_for_timeout(1800)
            r['restoredReduced']=page.evaluate('fogQA.read()');count=page.evaluate('window.drawCount')
            page.wait_for_timeout(2000)
            r['restoredReducedB']=page.evaluate('fogQA.read()')
            r['restoredNoIdleDraw']=page.evaluate('window.drawCount')==count
            # The camera points overhead: even normal motion must not start invisible fog draws.
            page.emulate_media(reduced_motion='no-preference');drag(0,-90)
            page.wait_for_timeout(1500);count=page.evaluate('window.drawCount')
            page.wait_for_timeout(1500)
            r['topNormalNoIdleDraw']=page.evaluate('window.drawCount')==count
            r['topNormal']=page.evaluate('fogQA.read()')
            page.emulate_media(reduced_motion='reduce');drag(0,80)
        # Real Continue + water stroke, after rainfall compare fixed view.
        page.locator('#continue').click();page.locator('section.overlay').wait_for(timeout=30000)
        paper=page.locator('section > canvas').first
        water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]
        # Deterministic exact strokes and existing page rain handler triggered via last real pointer-up.
        # Traditional pointer path uses fixed coordinate fixture; duration does not affect water amount.
        for line in water:
            box=paper.bounding_box()
            for i,(xx,yy) in enumerate(line):
                page.mouse.move(box['x']+xx*box['width'],box['y']+yy*box['height'])
                if i==0:page.mouse.down()
            page.mouse.up()
        page.wait_for_function("testWorld.rain?.done && document.querySelector('h1').textContent.includes('water')",timeout=90000)
        r['lake']=page.evaluate('fogQA.read()');snap('water')
        with page.expect_download(timeout=60000) as dl:page.locator('#save').click()
        file=out/f'{mode}-saved.png';dl.value.save_as(file)
        with Image.open(file) as im:r['savedSize']=im.size;im.verify()
        page.locator('#picture button').click();page.locator('#rewrite').click()
        page.wait_for_function('testWorld.mountain.length===0 && testWorld.water.length===0')
        count=page.evaluate('window.drawCount');page.wait_for_timeout(1000)
        r['rewriteClean']=page.evaluate("testWorld.flow===null && document.querySelector('#model').hidden") and page.evaluate('window.drawCount')==count
        context.close()
        (out/'results.json').write_text(json.dumps(report,indent=2))
    b.close()
off,on=report['modes']['off'],report['modes']['on']
report['sameTerrain']=off['terrainHash']==on['terrainHash']
report['sameFrontCamera']=all(off['front'][k]==on['front'][k] for k in ('yaw','tilt','zoom'))
report['fpsDeltaPct']=(on['benchmark']['fps']/off['benchmark']['fps']-1)*100
def diff(a,b):
    x=Image.open(out/a).convert('RGB');y=Image.open(out/b).convert('RGB');d=ImageChops.difference(x,y);return {'changedPixels':sum(v!=(0,0,0) for v in d.getdata()),'size':x.size,'bbox':d.getbbox()}
report['frontDiff']=diff('off-front.png','on-front.png')
report['topDiff']=diff('off-top.png','on-top.png')
report['movingDiff']=diff('on-moving-a.png','on-moving-b.png')
(out/'results.json').write_text(json.dumps(report,indent=2))
assert report['sameTerrain'] and report['sameFrontCamera']
assert on['front']['visible'] and not off['front']['visible'] and not on['top']['visible']
assert on['reducedA']['seconds']==on['reducedB']['seconds']==0
assert on['restoredReduced']['seconds']==on['restoredReducedB']['seconds'] and on['restoredNoIdleDraw']
assert on['topNormalNoIdleDraw'] and not on['topNormal']['visible']
assert on['reducedNoIdleDraw'] and on['animatedB']['seconds']>on['animatedA']['seconds']
assert report['frontDiff']['changedPixels']>0 and report['topDiff']['changedPixels']==0 and report['movingDiff']['changedPixels']>0
assert off['rewriteClean'] and on['rewriteClean'] and not report['errors'],report
(out/'results.json').write_text(json.dumps(report,indent=2));print('PASS behavior, same world, same cameras; hardware FPS separately required',flush=True)
