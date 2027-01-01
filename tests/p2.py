"""P2 presentation regression and matched-input comparison. Run from repo root.
BASELINE=1 captures the old layout without requiring the new visual contract.
CHROME=/path/to/chrome OUTP2=/tmp/p2 python tests/p2.py
"""
from pathlib import Path
import json, mimetypes, os, shutil
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path.cwd()
out = Path(os.environ.get('OUTP2', '/tmp/p2')).resolve()
out.mkdir(parents=True, exist_ok=True)
reference = json.loads((root / 'tests/03.json').read_text())['standard']
reference = [[dict(zip(('x', 'y', 't'), point)) for point in path] for path in reference]
water = [[{'x':x,'y':y,'t':i*100+j*20} for j,(x,y) in enumerate(path)] for i,path in enumerate([
    [(0.5,0.13),(0.5,0.8),(0.45,0.75)],[(0.2,0.4),(0.4,0.4),(0.2,0.7)],[(0.78,0.28),(0.55,0.5)],[(0.56,0.4),(0.78,0.72)]])]
baseline = os.getenv('BASELINE') == '1'

def serve(route):
    path = (root / (route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or 'text/javascript')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('google-chrome'), args=['--enable-unsafe-swiftshader'])
    report = {'browser':browser.version, 'baseline':baseline, 'layouts':[]}
    for width, height in [(1482,687),(390,844),(320,568),(844,390)]:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce',has_touch=width<500)
        page.route('https://local.invalid/**',serve)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('https://local.invalid/')
        page.keyboard.press('Tab')  # cancel idle demo, prove keyboard has a visible focus path
        page.screenshot(path=out/f'paper-{width}x{height}.png', animations='disabled')
        layout=page.evaluate('''()=>{const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};return {viewport:[innerWidth,innerHeight],doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],paper:box(document.querySelector('section')),controls:[...document.querySelectorAll('header button,footer button')].filter(b=>!b.hidden).map(b=>({id:b.id,box:box(b)})),focus:document.activeElement?.id}}''')
        if not baseline:
            assert layout['doc'][0] <= width, layout
            assert layout['focus'] in ['raise','rewrite'],layout
            for c in layout['controls']:
                x,y,w,h=c['box']; assert w>=44 and h>=44 and x>=0 and x+w<=width+1, (width,c)
            assert layout['paper'][2] >= 220, layout
            assert layout['doc'][1] <= height+1,layout
            for c in layout['controls']:
                x,y,w,h=c['box']; assert y>=0 and y+h<=height+1,(height,c)
            # Short landscape uses its horizontal space instead of pushing Save below the fold.
            if height<500: assert layout['paper'][2] >= height-40, layout
            assert page.locator('#save').is_enabled()
            assert page.locator('#continue').is_hidden()
        report['layouts'].append(layout)
        if width == 1482 and not os.getenv('LAYOUT_ONLY'):
            # Inject only the known fixture via the exported array; no recognition or stylization.
            page.evaluate('''async paths=>{const {strokes}=await import('./ink.js');strokes.push(...paths)}''',reference)
            page.locator('#raise').click()
            page.locator('#continue').wait_for(timeout=30000)
            page.screenshot(path=out/'mountain-ui.png',animations='disabled')
            def save_png(name):
                page.locator('#save').click()
                page.locator('#picture img').wait_for(timeout=30000)
                assert page.locator('#picture img').evaluate('async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}') == [1080,1590]
                assert page.locator('#picture a').is_visible()
                with page.expect_download() as d: page.locator('#picture a').click()
                d.value.save_as(out/f'{name}.png')
                with Image.open(out/f'{name}.png') as image: image.verify()
                page.locator('#picture button').click()
            save_png('mountain-export')
            # Replace the single trigger stroke in the test only, giving both builds identical water input.
            page.evaluate('''async paths=>{const {WritingWorld}=await import('./world.mjs');const original=WritingWorld.prototype.beginRain;WritingWorld.prototype.beginRain=function(){this.water.splice(0,this.water.length,...paths);return original.call(this)}}''',water)
            page.locator('#continue').click()
            page.locator('section.overlay').wait_for(timeout=30000)
            box=page.locator('section > canvas').first.bounding_box()
            page.mouse.move(box['x']+box['width']*.4,box['y']+box['height']*.4);page.mouse.down();page.mouse.move(box['x']+box['width']*.6,box['y']+box['height']*.6);page.mouse.up()
            page.wait_for_function("document.querySelector('h1').textContent.includes('water')",timeout=45000)
            page.screenshot(path=out/'water-ui.png', animations='disabled')
            save_png('water-export')
            page.locator('#toggle').click(); page.locator('#depth').click()
            page.screenshot(path=out/'simulation.png', animations='disabled')
            page.locator('#toggle').click();page.locator('#rewrite').click()
            assert page.locator('#raise').is_visible()
        assert not errors,errors
        page.close()
    (out/'results.json').write_text(json.dumps(report, indent=2))
    browser.close()
