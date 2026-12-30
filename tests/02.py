"""python tests/02.py URL OUTPUT_DIR with Chromium, Playwright and Pillow."""
import json
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

url, dest = sys.argv[1:]
out = Path(dest)
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 820})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: print(m.text) if m.type=='error' else None)
    page.goto(url)
    page.evaluate("async()=>{ window.lines=(await import('./ink.js')).strokes }")
    paper = page.locator('canvas').first
    model = page.locator('#model')
    rect = paper.bounding_box()

    def move(x,y,steps=1):
        page.mouse.move(rect['x']+rect['width']*x,rect['y']+rect['height']*y,steps=steps)

    def stroke(points):
        move(*points[0])
        page.mouse.down()
        for x,y in points[1:]:
            move(x,y,steps=12)
        page.mouse.up()

    def show():
        page.locator('#raise').click()
        model.wait_for(state='visible',timeout=12000)
        page.wait_for_timeout(700)

    def reset():
        page.locator('#rewrite').click()
        assert paper.is_visible() and model.is_hidden()
        assert page.evaluate("!lines.length && !document.querySelector('canvas').getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")

    def snapshot(name):
        path = out/(name+'.png')
        model.screenshot(path=path)
        return Image.open(path).convert('L')

    def changed(a,b):
        return sum(ImageChops.difference(a,b).histogram()[10:])

    stroke([(.52,.12),(.48,.76)])
    stroke([(.24,.38),(.23,.78),(.78,.75)])
    stroke([(.79,.3),(.78,.82)])
    page.screenshot(path=out/'writing.png')
    lines = page.evaluate('lines')
    (out/'input.json').write_text(json.dumps(lines))
    assert len(lines)==3
    show()
    top = snapshot('top')
    stroke([(.4,.25),(.53,.6)])
    side = snapshot('side')
    stroke([(.5,.5),(.78,.5)])
    other = snapshot('orbit')
    changes = [changed(top,side),changed(side,other)]
    assert min(changes)>5000
    reset()
    results = []
    for name in ['blank','dot','long','hundred']:
        if name == 'dot':
            stroke([(.5,.5)])
        if name == 'long':
            move(0,.5)
            page.mouse.down()
            page.evaluate("""() => {
              const c=document.querySelector('canvas'),r=c.getBoundingClientRect();
              for(let i=1;i<=9998;i++) c.dispatchEvent(new PointerEvent('pointermove',{
                pointerId:1,buttons:1,clientX:r.x+r.width*i/9999,
                clientY:r.y+r.height*(.5+.4*Math.sin(i/100))}));
            }""")
            page.mouse.up()
        if name == 'hundred':
            for i in range(100):
                stroke([((i%10+.5)/10,(i//10+.5)/10)])
        counts = page.evaluate('lines.map(l=>l.length)')
        assert len(counts)==dict(blank=0,dot=1,long=1,hundred=100)[name]
        if name=='long':
            assert counts==[10000], counts
        show()
        image = snapshot(name)
        if name=='blank':
            blank = image
            assert changed(top,blank)>5000
        else:
            assert changed(image,blank)>100
        reset()
        stroke([(.3,.3)])
        assert page.evaluate('lines.length===1 && document.querySelector("canvas").getContext("2d").getImageData(432,432,1,1).data[3]>0')
        reset()
        results.append(dict(case=name,strokes=len(counts),points=sum(counts),rewrite=True))
        print(results[-1],flush=True)
    assert not errors, errors
    report = dict(version=browser.version,url=url,changes=changes,results=results,errors=errors)
    (out/'browser.json').write_text(json.dumps(report,indent=2))
    print(report)
    browser.close()
