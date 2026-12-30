"""Run with python tests/touch.py URL. Chromium touch emulation only."""
import json
import shutil
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(has_touch=True, is_mobile=True, viewport={'width':390, 'height':844})
    page.goto(sys.argv[1])
    cdp = page.context.new_cdp_session(page)
    page.evaluate("""async () => {
      window.lines = (await import('./ink.js')).strokes;
      window.gaps = [];
      window.maxScroll = 0;
      let lastUp;
      document.addEventListener('pointerup', e => {
        if (e.target.tagName === 'CANVAS') lastUp = e.timeStamp;
      });
      document.querySelector('#rewrite').onpointerdown = e => gaps.push(e.timeStamp-lastUp);
      window.onscroll = () => maxScroll = Math.max(maxScroll,Math.abs(scrollY),Math.abs(scrollX));
    }""")

    def drag(x):
        for i in range(32):
            kind = 'touchStart' if not i else 'touchEnd' if i == 31 else 'touchMove'
            points = [] if i == 31 else [dict(x=x, y=580-i*8)]
            cdp.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))

    button = page.locator('#rewrite')
    box = button.bounding_box()
    drag(120)
    for _ in range(5):
        page.touchscreen.tap(box['x']+20, box['y']+20)
        assert page.evaluate("lines.length===0 && !document.querySelector('canvas').getContext('2d').getImageData(0,0,1440,1440).data.some(Boolean)")
        drag(195)
        assert page.evaluate('lines.length===1 && lines[0].length>20')
    drag(280)
    result = page.evaluate('({maxScroll,gaps,strokes:lines.map(l=>l.length)})')
    print(json.dumps(result))
    assert result['maxScroll'] == 0 and len(result['strokes']) == 2 and min(result['strokes'])>20
    page.screenshot(path='touch.png')
    browser.close()
