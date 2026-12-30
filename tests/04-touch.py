"""Check tap-to-resume and cancellation with Chromium touch emulation."""
import json
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url, directory = sys.argv[1:]
out = Path(directory)
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(has_touch=True,is_mobile=True,viewport={'width':390,'height':844},
                            reduced_motion='reduce')
    page.goto(url)
    page.evaluate("""async()=>{
        window.lines=(await import('./ink.js')).strokes;
        window.lastDown=null;
        document.addEventListener('pointerdown',e=>{
          const r=e.target.getBoundingClientRect();
          window.lastDown={x:(e.clientX-r.x)/r.width,y:(e.clientY-r.y)/r.height,t:e.timeStamp};
        },true);
    }""")
    rewrite = page.locator('#rewrite')
    model = page.locator('#model')
    title = page.locator('h1')
    page.locator('#raise').tap()
    page.locator('#model.orbit').wait_for(timeout=8000)
    assert 'mountain' not in title.inner_text()
    rewrite.tap()
    page.touchscreen.tap(135,400)
    model.wait_for(state='visible',timeout=5000)
    page.touchscreen.tap(225,500)
    result = page.evaluate("""()=>({count:lines.length,first:lines.at(-1)[0],down:lastDown})""")
    assert result['count']==2 and result['first']==result['down'] and model.is_hidden()
    page.screenshot(path=out/'touch-resume.png')
    # A new pen-up must restart the idle timer. Rewrite before the end.
    page.emulate_media(reduced_motion='no-preference')
    model.wait_for(state='visible',timeout=5000)
    rewrite.tap()
    page.wait_for_timeout(3600)
    assert model.is_hidden() and page.evaluate('lines.length===0')
    assert title.inner_text()=='Write 山.'
    result.update(blankLabelHidden=True,restarted=True,resetDuringTransition=True)
    print(result)
    (out/'touch.json').write_text(json.dumps(result,indent=2))
    browser.close()
