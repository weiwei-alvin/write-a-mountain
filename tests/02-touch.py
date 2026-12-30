"""Emulated touch, including tapping Raise immediately after a stroke."""
import json
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

url, dest = sys.argv[1:]
out = Path(dest)
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(has_touch=True,is_mobile=True,viewport={'width':390,'height':844})
    page.goto(url)
    cdp = page.context.new_cdp_session(page)

    def drag(x,y,dx,dy):
        for i in range(13):
            cdp.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',
                     touchPoints=[dict(x=x+i*dx,y=y+i*dy)]))
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))

    def tap(selector):
        box = page.locator(selector).bounding_box()
        page.touchscreen.tap(box['x']+20,box['y']+20)

    drag(140,330,3,17)
    tap('#raise')
    model = page.locator('#model')
    model.wait_for(state='visible',timeout=10000)
    page.wait_for_timeout(800)
    page.screenshot(path=out/'touch-top.png')
    drag(120,450,8,0)
    page.screenshot(path=out/'touch-side.png')
    a,b = [Image.open(out/f'touch-{name}.png').convert('L') for name in ['top','side']]
    changed = sum(ImageChops.difference(a,b).histogram()[10:])
    assert changed>3000
    tap('#rewrite')
    assert model.is_hidden()
    drag(180,340,0,15)
    assert page.evaluate("document.querySelector('canvas').getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")
    page.screenshot(path=out/'touch-rewrite.png')
    print(json.dumps(dict(changed=changed,rewrite=True,emulated=True)))
    browser.close()
