"""Sample exact instants, not wall time. First run A03-interaction.py for fixtures.
CHROME=/usr/bin/chromium python tests/genesis-scenes.py fixtures.json OUT
"""
import json, sys, os, base64
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
fixtures=json.loads(Path(sys.argv[1]).read_text())
out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
errors=[]
water=[[[.38,.2,0],[.38,.56,300]],[[.64,.22,400],[.64,.62,700]]]

def route(r):
    path=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve()
    assert path.is_relative_to(root)
    if path.name=='view.js':
        code=path.read_text()
        # Only replace the clock and scheduling. Production material, camera,
        # draw, rain and all simulation ticks are retained.
        for old,new in [
            ('const elapsed=start===undefined?0:performance.now()-start;', 'const elapsed=window.time;'),
            ('frame=requestAnimationFrame(descend);','window.sampleFrame=descend;'),
            ('const elapsed = performance.now()-start;', 'const elapsed = window.time;'),
            ('frame = requestAnimationFrame(renderRain);','window.sampleFrame=renderRain;'),
            ('frame = requestAnimationFrame(afterRain);','window.sampleFrame=null;')]:
            assert old in code
            code=code.replace(old,new)
        code=code.replace('renderer.render(scene,camera);','''renderer.render(scene,camera);
          window.metrics={scale:mesh.scale.y,tilt,yaw,indices:geometry.index.count,
            ink:mesh.material.uniforms.inkBlend.value,side:canvas.width};
          if(window.captureFrame)window.image=canvas.toDataURL();''')
        return r.fulfill(body=code,content_type='text/javascript')
    if path.name=='ink.js':
        code=path.read_text()+'\nwindow.world=world;window.waterNow=startRain;'
        return r.fulfill(body=code,content_type='text/javascript')
    r.fulfill(path=path)

def stroke(paths):
    page.evaluate('''paths=>{
      const paper=document.querySelector('canvas'),box=paper.getBoundingClientRect();
      paper.setPointerCapture=()=>{};
      for(const line of paths)for(let i=0;i<line.length;i++){
        const [x,y,t]=line[i],type=i===0?'pointerdown':i===line.length-1?'pointerup':'pointermove';
        const e=new PointerEvent(type,{pointerId:1,pointerType:'mouse',button:0,buttons:type==='pointerup'?0:1,
          clientX:box.left+x*box.width,clientY:box.top+y*box.height});
        Object.defineProperty(e,'timeStamp',{value:100+t});
        paper.dispatchEvent(e);
      }
    }''',paths)

report={}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':900,'height':740})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://scene.invalid/**',route)
    page.goto('https://scene.invalid/?genesis')
    page.locator('#pick').wait_for()
    page.screenshot(path=out/'idle.png')
    page.mouse.click(450,370)
    page.wait_for_selector('[data-phase=WRITING]')
    for name,paths in fixtures.items():
        stroke(paths)
        page.evaluate('window.time=0;window.captureFrame=true;document.querySelector("#raise").click()')
        page.wait_for_function('window.sampleFrame instanceof Function')
        obs={}
        for t in [0,250,1150,1600,2350,2400,3550,4000]:
            if t: page.evaluate('t=>{window.time=t;sampleFrame()}',t)
            obs[t]=page.evaluate('metrics')
            if t in [0,1150,2350,4000]:
                (out/f'{name}-{t}.png').write_bytes(base64.b64decode(page.evaluate('image').split(',')[1]))
        assert obs[1150]['scale']==.001 and obs[1150]['tilt']>.6
        assert obs[4000]['indices']==390150 and obs[4000]['side']==960 and obs[4000]['ink']==0
        page.evaluate('window.captureFrame=false')
        page.screenshot(path=out/f'{name}-world.png')
        page.click('#continue')
        page.wait_for_selector('[data-phase=WRITING_WATER]')
        stroke(water)
        page.evaluate('window.time=2200;waterNow()')
        assert page.evaluate('world.rain.tick===132 && !world.rain.done')
        page.screenshot(path=out/f'{name}-rain.png')
        page.evaluate('window.time=5000;sampleFrame()')
        assert page.evaluate('world.flow.tick===300 && world.rain.done')
        page.screenshot(path=out/f'{name}-lake.png')
        report[name]=dict(frames=obs,water=page.evaluate('world.flow.budget()'))
        (out/'results.json').write_text(json.dumps(report,indent=2))
        print(name,report[name]['water'],flush=True)
        page.click('#rewrite')
    browser.close()
    assert not errors,errors
