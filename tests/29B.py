"""Local Chromium rendering check. Run from repo root with Python Playwright and Pillow."""
import os,json, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path.cwd()
out=root/'evidence/29B'
out.mkdir(exist_ok=True,parents=True)
def serve(route):
    path=(root/(route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else ('image/webp' if path.suffix=='.webp' else 'text/javascript'))

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True,reduced_motion='no-preference')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    mode=sys.argv[1]
    p.add_init_script("""window.log={};
      new MutationObserver(()=>{
        const demo=document.querySelector('#demo');
        if(demo)log.start??=performance.now();
        if(demo?.dataset.phase==='peaks')log.peaks??=performance.now();
        if(!demo && log.start)log.end??=performance.now();
      }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-phase']});
    """)
    def enter():
        p.goto('https://local.invalid/')
        p.evaluate("""async()=>{
          window.lines=(await import('./ink.js')).strokes;
          window.paper=document.querySelector('section > canvas');
          window.ready=performance.now();
          window.addEventListener('pointerdown',e=>{
            log.down=performance.now();log.dispatchMs=log.down-e.timeStamp;
            log.sync=!document.querySelector('#demo');
            if(e.target===paper)log.points=lines.length && lines[0].length;
          });
        }""")
    def wait(sec):
        p.evaluate('s=>new Promise(r=>setTimeout(r,Math.max(0,ready+s*1000-performance.now())))',sec)
    def save():
        p.locator('#save').click()
        with p.expect_download() as dl:
            p.locator('#picture a').click()
        p.locator('#picture button').click()
        return dl.value.path().read_bytes()
    cdp=p.context.new_cdp_session(p)
    def down():
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':180,'y':385}]})
    def up():
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    data=[]
    if mode in ('write','reset'):
        for sec in range(11):
            enter()
            wait(sec)
            if mode=='write':
                down()
                assert p.evaluate("""()=>{
                  const r=paper.getBoundingClientRect(),a=lines[0]?.[0];
                  return log.points===1 && lines.length===1 && Math.abs(a.x*r.width+r.x-180)<1 &&
                    Math.abs(a.y*r.height+r.y-385)<1 && paper.getContext('2d').getImageData(a.x*1440,a.y*1440,1,1).data[3]>0;
                }""")
                up()
            else:
                p.locator('#rewrite').tap()
                assert p.evaluate("lines.length===0 && !paper.hidden && model.hidden && !paper.getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")
            p.wait_for_timeout(120)
            assert p.evaluate('log.sync && !document.querySelector("#demo") && model.hidden')
            data.append(p.evaluate('s=>({s,ready,...log})',sec))
            print(data[-1],flush=True)
        p.wait_for_timeout(2300)
        assert p.locator('#demo').count()==0
    else:
        enter()
        baseline=save()
        for reduced in [False,True]:
            p.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
            enter()
            p.wait_for_function("!!log.start")
            if not reduced:
                wait(2.95)
                p.screenshot(path=out/'trace.png')
            p.wait_for_function("!!log.peaks",timeout=11000)
            assert p.evaluate('log.peaks<10000 && lines.length===0 && model.hidden && !paper.hidden')
            p.screenshot(path=out/('static.png' if reduced else 'peaks.png'))
            data.append(p.evaluate('()=>({ready,...log})'))
            print(data[-1],flush=True)
            if reduced:
                assert save()==baseline
            else:
                p.wait_for_function("!!log.end",timeout=9000)
                assert p.evaluate('lines.length===0 && !paper.hidden && model.hidden')
                data[-1]['end']=p.evaluate('log.end')
        p.emulate_media(reduced_motion='no-preference')
        enter()
        wait(2.4)
        assert save()==baseline
        enter()
        wait(4.6)
        assert p.evaluate('!!log.start && !log.peaks')
        assert save()==baseline
        enter()
        wait(3)
        p.locator('#toggle').click()
        assert p.locator('#waiting').is_visible() and not p.locator('#grid').is_visible()
        # Simulate unavailable animation data while retaining the static asset.
        p.route('**/demo-frames.webp',lambda r:r.fulfill(body=b'',content_type='image/webp'))
        enter()
        p.wait_for_function("!!log.peaks",timeout=10000)
        assert p.evaluate('log.peaks-log.start>=1600')
        assert p.evaluate('log.peaks<10000 && lines.length===0')
        data.append(p.evaluate('()=>({fallback:true,ready,...log})'))
        p.screenshot(path=out/'fallback.png')
    assert not errors,errors
    (out/(mode+'.json')).write_text(json.dumps(dict(version=browser.version,tests=data),indent=2))
    browser.close()
