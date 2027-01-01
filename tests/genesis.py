"""Run CHROME=/usr/bin/chromium python tests/genesis.py OUT. No virtual time."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import sys, os, json

root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
errors=[]

def route(r):
    path=(root/(urlsplit(r.request.url).path.lstrip('/') or 'index.html')).resolve()
    assert path.is_relative_to(root)
    if path.name=='ink.js':
        return r.fulfill(body=path.read_text()+'\nwindow.world=world;',content_type='text/javascript')
    if path.name=='genesis.js':
        code=path.read_text().replace('renderer.render(scene, camera);','''renderer.render(scene, camera);
          window.corners=paper.geometry.attributes.position.array.reduce((list,x,i)=>{
            if(i%3===0)list.push(new T.Vector3().fromBufferAttribute(paper.geometry.attributes.position,i/3)
              .applyMatrix4(paper.matrixWorld).project(camera).toArray());
            return list;
          },[]);
          window.cost=[renderer.info.render.calls,renderer.info.render.triangles];''')
        return r.fulfill(body=code,content_type='text/javascript')
    r.fulfill(path=path)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1366,'height':768},has_touch=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.route('https://local.invalid/**',route)
    def idle():
        page.goto('https://local.invalid/?genesis')
        page.locator('#pick').wait_for()
        assert page.evaluate('!world.mountain.length && !world.heights && !world.rain')
        assert page.evaluate('cost[0]<=10 && cost[1]<=1000')
    def phase(name):
        page.wait_for_selector('[data-phase='+name+']',timeout=6000)
    def shot(name):
        page.screenshot(path=out/(name+'.png'))
    idle()
    shot('idle')
    print(page.evaluate('cost'),flush=True)
    page.mouse.click(683,384)
    page.mouse.move(560,300)
    page.mouse.down()
    page.mouse.move(580,500)
    page.mouse.up()
    phase('WRITING')
    assert page.evaluate('world.mountain.length===1 && world.mountain[0].length>=3')
    shot('first')
    page.click('#raise')
    page.mouse.click(600,400)
    phase('WRITING')
    assert page.evaluate('world.mountain.length===2')
    page.click('#raise')
    page.keyboard.press('Escape')
    phase('WRITING')
    page.click('#raise')
    page.click('#rewrite')
    phase('WRITING')
    assert page.evaluate('!world.mountain.length')
    idle()
    page.keyboard.press('Tab')
    page.keyboard.press('Enter')
    page.keyboard.press('Escape')
    phase('WORLD_IDLE')
    page.keyboard.press('Enter')
    page.emulate_media(reduced_motion='reduce')
    phase('WRITING')
    print(page.evaluate('corners'),flush=True)
    for i,(x,y,z) in enumerate(page.evaluate('corners')):
        assert abs(x-(1 if i%2 else -1))*384<1 and abs(y-(1 if i<2 else -1))*384<1
    page.set_viewport_size({'width':390,'height':844})
    idle()
    shot('phone')
    cdp=page.context.new_cdp_session(page)
    def touch(kind,points):
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=422,id=i) for i,x in enumerate(points)]))
    touch('Start',[195])
    touch('Cancel',[])
    phase('WORLD_IDLE')
    touch('Start',[195])
    touch('Start',[195,225])
    touch('End',[])
    phase('WORLD_IDLE')
    page.touchscreen.tap(195,422)
    phase('WRITING')
    page.set_viewport_size({'width':844,'height':390})
    page.touchscreen.tap(422,195)
    assert page.evaluate('world.mountain.length===1 && Math.abs(world.mountain[0][0].x-.5)<.01')
    shot('landscape')
    assert not errors,errors
    browser.close()
    print('PASS')
