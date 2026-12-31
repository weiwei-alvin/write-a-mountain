"""Run from repo root with CHROME set to the Google Chrome executable."""
from pathlib import Path
import os, json, hashlib, shutil
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
root=Path.cwd()
out=Path(os.environ.get('OUT12','evidence/12')).resolve()
out.mkdir(parents=True,exist_ok=True)
def serve(route):
    path=(root/(route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else 'text/javascript')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('google-chrome'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':1000},reduced_motion='reduce')
    page.route('https://local.invalid/**',serve)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:(errors.append(d.message),d.dismiss()))
    page.goto('https://local.invalid/')
    paper=page.locator('section > canvas').first
    report={'version':browser.version,'files':{}}
    def stroke(*points):
        box=paper.bounding_box()
        for i,(x,y) in enumerate(points):
            page.mouse.move(box['x']+box['width']*x,box['y']+box['height']*y)
            if not i: page.mouse.down()
        page.mouse.up()
    def save(name):
        with page.expect_download(timeout=16000) as event:
            page.locator('#save').click()
        event.value.save_as(out/(name+'.png'))
        assert page.locator('#picture img').is_visible()
        assert page.locator('#picture a').is_visible()
        if name=='after': page.screenshot(path=out/'desktop.jpg')
        page.locator('#picture button').click()
        print(name,flush=True)
    if os.environ.get('TRANSITION'):
        page.emulate_media(reduced_motion='no-preference')
        stroke((.5,.12),(.5,.78))
        page.locator('#raise').click()
        page.locator('#model').wait_for()
        with page.expect_download(timeout=20000) as transition:
            page.evaluate('''()=>{if(!document.querySelector('#continue').hidden)throw Error('transition ended');
              document.querySelector('#save').click()}''')
        transition.value.save_as(out/'transition.png')
        page.locator('#picture button').click()
        page.locator('#continue').wait_for()
        page.locator('#rewrite').click()
        page.emulate_media(reduced_motion='reduce')
    save('blank')
    stroke((.5,.12),(.5,.78))
    save('one')
    stroke((.23,.35),(.23,.78),(.77,.78))
    stroke((.77,.35),(.77,.81))
    page.locator('#raise').click()
    page.locator('#continue').wait_for()
    save('mountain')
    page.locator('#continue').click()
    page.locator('section.overlay').wait_for()
    save('paper')
    stroke((.5,.13),(.5,.8),(.45,.75))
    save('water-start')
    # Download time can exceed the water idle timer. Use a fresh run for full rain.
    page.locator('#rewrite').click()
    stroke((.5,.12),(.5,.78))
    stroke((.23,.35),(.23,.78),(.77,.78))
    stroke((.77,.35),(.77,.81))
    page.locator('#raise').click()
    page.locator('#continue').click()
    page.locator('section.overlay').wait_for()
    stroke((.5,.13),(.5,.8),(.45,.75))
    stroke((.2,.4),(.4,.4),(.2,.7))
    stroke((.78,.28),(.55,.5))
    stroke((.56,.4),(.78,.72))
    page.wait_for_function("document.querySelector('h1').textContent.includes('Rain')")
    page.wait_for_timeout(650)
    save('rain')
    page.wait_for_function("document.querySelector('h1').textContent.includes('water')")
    save('after')
    page.locator('#toggle').click()
    page.locator('#depth').click()
    save('simulation')
    page.locator('#rewrite').click()
    save('reset')
    stroke((.15,.25),(.25,.4))
    save('fresh')
    assert (out/'blank.png').read_bytes()==(out/'reset.png').read_bytes()
    def gray(name):
        return Image.open(out/(name+'.png')).convert('L')
    # All changed pixels must be inside the bounds of the new short stroke.
    bounds=ImageChops.difference(gray('fresh'),gray('blank')).crop((0,0,1080,390)).getbbox()
    assert bounds and bounds[0]>=410 and bounds[1]>=113 and bounds[2]<=457 and bounds[3]<=178
    report['freshBounds']=bounds
    assert gray('after').crop((0,0,1080,390)).tobytes()==gray('simulation').crop((0,0,1080,390)).tobytes()
    for name,points in [('one',[(540,190)]),('mountain',[(444,200),(540,190),(636,200)]),('after',[(236,200),(332,190),(428,200),(748,190)])]:
        im=gray(name)
        for x,y in points:
            assert im.crop((x-4,y-4,x+5,y+5)).getextrema()[0]<60
        assert im.crop((0,390,1080,1470)).getextrema()[0]<100
    # Reopen each actual downloaded file in a separate Chrome tab.
    tab=browser.new_page(viewport={'width':800,'height':900})
    for file in sorted(out.glob('*.png')):
        tab.goto(file.as_uri())
        dimensions=tab.evaluate('''async()=>{const img=document.images[0];await img.decode();return [img.naturalWidth,img.naturalHeight]}''')
        assert dimensions==[1080,1590]
        report['files'][file.name]=dict(dimensions=dimensions,sha256=hashlib.sha256(file.read_bytes()).hexdigest())
        if file.stem=='after': tab.screenshot(path=out/'opened.jpg')
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,
                          user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')
    page.route('https://local.invalid/**',serve)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://local.invalid/')
    paper=page.locator('section > canvas').first
    stroke((.55,.24),(.5,.7))
    page.locator('#save').tap()
    page.locator('#picture img').wait_for()
    assert 'Touch and hold' in page.locator('#picture p').inner_text()
    assert page.locator('#picture img').evaluate('async img=>{await img.decode();return img.naturalWidth}')==1080
    page.screenshot(path=out/'fallback.jpg')
    with page.expect_download() as manual:
        page.locator('#picture a').tap()
    manual.value.save_as(out/'manual.png')
    with Image.open(out/'manual.png') as png:
        assert png.size==(1080,1590)
        png.verify()
    page.locator('#picture button').click()
    page.wait_for_function("!document.querySelector('#picture img').hasAttribute('src')")
    assert not errors,errors
    report['safariBranchInChrome']=True
    (out/'results.json').write_text(json.dumps(report,indent=2))
    browser.close()
