"""Local Chromium rendering check. Run from repo root with Python Playwright and Pillow."""
import json, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path.cwd()
out=root/'evidence/29-wait'
out.mkdir(exist_ok=True,parents=True)
def serve(route):
    path=(root/(route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else 'text/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    p.goto('https://local.invalid/')
    p.evaluate("""async()=>{
      window.lines=(await import('./ink.js')).strokes;
      window.upTimes=[];
      document.addEventListener('pointerup',e=>{if(e.target.matches('section > canvas:first-of-type'))upTimes.push(performance.now())});
      window.openings=[];
      new MutationObserver(()=>{if(!model.hidden)openings.push(performance.now())}).observe(document.querySelector('#model'),{attributes:true,attributeFilter:['hidden']});
    }""")
    cdp=p.context.new_cdp_session(p)
    def draw(points):
        box=p.locator('section > canvas:first-of-type').bounding_box()
        for i,(x,y) in enumerate(points):
            point={'x':box['x']+x*box['width'],'y':box['y']+y*box['height']}
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':[point]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    def state():
        return p.evaluate("""()=>({pauseMs:performance.now()-upTimes.at(-1),count:lines.length,
          editing:!document.querySelector('section > canvas').hidden && !document.querySelector('#raise').hidden,
          preview:!document.querySelector('#model').hidden,openings:openings.length})""")
    center=[(.5,.12),(.5,.5),(.5,.78)]
    left=[(.23,.35),(.23,.78),(.77,.78)]
    right=[(.77,.35),(.77,.81)]
    result={'browser':browser.version}
    draw(center)
    p.wait_for_timeout(10500)
    result['one']=state()
    if '--before' in sys.argv:
        print(json.dumps(result,indent=2))
        assert result['one']['preview'] and not result['one']['editing']
        sys.exit()
    assert result['one']['editing'] and not result['one']['openings']
    p.screenshot(path=out/'paused.png')
    draw(left)
    p.wait_for_timeout(10500)
    result['two']=state()
    assert result['two']['editing'] and not result['two']['openings']
    draw(right)
    p.wait_for_timeout(1100)
    assert state()['editing'] and not state()['preview']
    p.locator('#continue').wait_for(timeout=16000)
    result['three']=state()
    result['firstPoints']=p.evaluate('lines.map(s=>[s[0].x,s[0].y])')
    assert result['three']['count']==3 and len(result['firstPoints'])==3
    for (x,y),path in zip(result['firstPoints'],[center,left,right]):
        assert abs(x-path[0][0])<.005 and abs(y-path[0][1])<.005
    result['autoMs']=p.evaluate('openings[0]-upTimes[2]')
    assert result['autoMs']>=1750
    p.locator('#rewrite').tap()
    draw(center)
    p.locator('#raise').tap()
    p.locator('#continue').wait_for(timeout=16000)
    result['manual']=state()
    assert result['manual']['count']==1 and result['manual']['preview']
    p.locator('#rewrite').tap()
    draw(center)
    p.locator('#rewrite').tap()
    p.wait_for_timeout(2100)
    assert state()['count']==0 and state()['editing'] and not p.locator('#finishHint').is_visible()
    assert not errors,errors
    result['reset']=True
    print(json.dumps(result,indent=2))
    browser.close()
