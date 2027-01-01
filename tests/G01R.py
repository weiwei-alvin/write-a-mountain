"""CHROME=/usr/bin/chromium python tests/G01R.py OUT [--record]
The recording uses real CDP frame timestamps, input and the browser clock.
Only the test server exposes camera/UV observations to the driver.
"""
import argparse, base64, json, os, subprocess, time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

args=argparse.ArgumentParser()
args.add_argument('out',type=Path)
args.add_argument('--record',action='store_true')
cfg=args.parse_args()
out=cfg.out.resolve()
out.mkdir(parents=True,exist_ok=True)
root=Path(__file__).resolve().parents[1]
errors=[]
def route(r):
    f=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve()
    assert f.is_relative_to(root)
    if f.name=='ink.js':
        code=f.read_text()+'''
          window.probe={world,project:(x,y)=>view.project(x,y),hit:(x,y)=>view.hit(x,y)};
        '''
        return r.fulfill(body=code,content_type='text/javascript')
    if f.name=='genesis.js':
        code=f.read_text().replace('renderer.render(scene,camera);','''renderer.render(scene,camera);
          window.observations.push({ms:performance.now(),state:document.documentElement.dataset.phase,
            camera:camera.position.toArray(),fov:camera.fov,angle:camera.rotation.x,
            paper:page.visible?page.position.toArray():null,opacity:paper.material.opacity,
            corners:[[0,0],[0,1],[1,0],[1,1],[.18,.75]].map(([x,y])=>{
              if(page.visible)return project(x,y);
              const v=V((x-.5)*width,0,(y-.5)*width).applyMatrix4(mesh.matrixWorld).project(camera);
              return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2];
            }),
            ...renderer.info.memory,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});''')
        return r.fulfill(body=code,content_type='text/javascript')
    if f.name=='view.js':
        code=f.read_text().replace('      return pose;', '''      if(firstPerson)Object.assign(window.observations.at(-1),
          {elapsed,scale:mesh.scale.y,indices:geometry.index.count,ink:mesh.material.uniforms.inkBlend.value});
          return pose;''')
        return r.fulfill(body=code,content_type='text/javascript')
    return r.fulfill(path=f)

def phase(name):
    page.wait_for_selector('[data-phase='+name+']',timeout=45000)

def project(u,v):
    return page.evaluate('p=>probe.project(...p)',[u,v])

def stroke(line):
    coords=page.evaluate('line=>line.map(p=>probe.project(...p))',line)
    for i,pt in enumerate(coords):
        page.mouse.move(*pt,steps=8 if i else 1)
        if not i:page.mouse.down()
    page.mouse.up()

def draw():
    for path in [[(.49,.115),(.49,.76)],[(.245,.34),(.245,.76),(.75,.76)],[(.75,.34),(.75,.79)]]:
        stroke(path)

def begin():
    page.goto('https://g01r.invalid/?genesis')
    page.locator('#pick').wait_for()
    assert page.evaluate('!probe.world.heights && !probe.world.mountain.length')
    return project(.5,.5)

def check_uv():
    for point in [[0,0],[1,0],[0,1],[1,1],[.171,.811],[.825,.143]]:
        pixel=project(*point)
        assert 0<pixel[0]<page.viewport_size['width'] and 0<pixel[1]<page.viewport_size['height'],pixel
        uv=page.evaluate('xy=>probe.hit(...xy)',pixel)
        assert max(abs(uv[k]-v) for k,v in zip('xy',point))<1e-6

def record():
    folder=out/'frames'
    folder.mkdir(exist_ok=True)
    center=begin()
    times=[]
    def receive(e):
        cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
        timestamp=e['metadata']['timestamp']
        path=folder/f'f{len(times):04}.jpg'
        path.write_bytes(base64.b64decode(e['data']))
        times.append(timestamp)
    cdp.on('Page.screencastFrame',receive)
    cdp.send('Page.startScreencast',{'format':'jpeg','quality':94,'everyNthFrame':1})
    page.wait_for_timeout(3500)
    page.mouse.click(*center)
    phase('WRITING')
    check_uv()
    page.wait_for_timeout(3150)
    draw()
    phase('EXPLORE')
    page.wait_for_timeout(3100)
    # One genuine drag to show the volume of the final relief.
    page.mouse.move(540,320)
    page.mouse.down()
    page.mouse.move(570,330,steps=3)
    page.mouse.up()
    page.wait_for_timeout(1700)
    cdp.send('Page.stopScreencast')
    obs=page.evaluate('({frames:observations,strokes:probe.world.mountain})')
    assert len(obs['strokes'])==3
    rise=[x for x in obs['frames'] if 'scale' in x]
    assert rise[0]['scale']==.001 and rise[-1]['scale']==1
    assert rise[-1]['indices']==390150 and rise[-1]['ink']==0
    assert all(x['scale']==.001 for x in rise if x['elapsed']<=1150)
    assert all(x['scale']<=y['scale'] for x,y in zip(rise,rise[1:]))
    landing=[x for x in obs['frames'] if x['paper']][-1]
    assert landing['opacity']==0
    delta=max(abs(a-b) for p,q in zip(landing['corners'],rise[0]['corners']) for a,b in zip(p,q))
    assert delta<1,delta
    obs['landingErrorCSSpx']=delta
    assert all(abs(f['camera'][1]-1.624)<.0001 for f in rise)
    assert len(times)>20
    duration=times[-1]-times[0]
    obs.update(timestamps=times,seconds=duration,errors=errors,browser=browser.version)
    (out/'record.json').write_text(json.dumps(obs,indent=2))
    with (folder/'list.txt').open('w') as manifest:
        for i,t in enumerate(times):
            print(f"file 'f{i:04}.jpg'",file=manifest)
            if i+1<len(times):
                print(f'duration {max(.001,times[i+1]-t):.6f}',file=manifest)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',str(folder/'list.txt'),
                    '-fps_mode','vfr','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'G01R.mp4')],check=True)
    print('screencast',len(times),duration,'seconds',len(rise),'A03 frames',flush=True)

def check():
    center=begin()
    page.mouse.click(10,10)
    phase('WORLD_IDLE')
    page.keyboard.press('Enter')
    page.keyboard.press('Escape')
    phase('WORLD_IDLE')
    page.mouse.click(*center)
    page.mouse.click(506,301)
    phase('WRITING')
    assert page.evaluate('probe.world.mountain.length===1')
    center=begin()
    page.touchscreen.tap(*center)
    page.click('#skip')
    phase('WRITING')
    check_uv()
    for w,h in [(390,844),(844,390),(1366,768),(1920,1080),(1000,620)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_function('document.querySelector("#model").width/document.querySelector("#model").height-innerWidth/innerHeight<.008 && document.querySelector("#model").width/document.querySelector("#model").height-innerWidth/innerHeight>-.008')
        check_uv()
    stroke([(.16,.24),(.28,.82)])
    first=page.evaluate('probe.world.mountain[0][0]')
    assert abs(first['x']-.16)<.005 and abs(first['y']-.24)<.005 and first['t']>0
    page.click('#raise')
    phase('LOWERING')
    page.mouse.click(491,322)
    phase('WRITING')
    assert page.evaluate('probe.world.mountain.length===2')
    page.click('#raise')
    page.click('#skip')
    phase('EXPLORE')
    page.click('#rewrite')
    phase('WRITING')
    assert page.evaluate('!probe.world.heights && !probe.world.mountain.length')
    stroke([(.51,.12),(.49,.71)])
    page.click('#raise')
    phase('REVEALING')
    page.mouse.click(508,312)
    phase('WRITING')
    assert page.evaluate('probe.world.mountain.length===2')
    page.click('#raise')
    phase('REVEALING')
    page.emulate_media(reduced_motion='reduce')
    phase('EXPLORE')
    page.click('#rewrite')
    begin()
    page.keyboard.press('Enter')
    phase('WRITING')
    page.touchscreen.tap(*project(.24,.34))
    assert page.evaluate('Math.abs(probe.world.mountain[0][0].x-.24)<.01')
    page.click('#raise')
    phase('EXPLORE')
    assert page.evaluate('observations.at(-1).scale===1')
    page.click('#continue')
    phase('WRITING_WATER')
    page.click('#rewrite')
    phase('WRITING')
    check_uv()
    print('PASS pickup, ray, resize, touch/mouse, correction, skip, reduced, water entry, rewrite')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1080,'height':660},has_touch=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.add_init_script('window.observations=[]')
    page.route('https://g01r.invalid/**',route)
    cdp=page.context.new_cdp_session(page)
    if cfg.record:record()
    else:check()
    browser.close()
    assert not errors,errors
