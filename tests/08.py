"""python tests/08.py http://127.0.0.1:8018/ results (Playwright + Chromium)."""
import base64
import json
from PIL import Image
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

url, dest = sys.argv[1:]
out = Path(dest)
out.mkdir(parents=True,exist_ok=True)
root = Path(__file__).resolve().parents[1]
errors = []
# Read vertex positions actually bound by WebGL. Restore the binding so the
# renderer's state cache remains valid. Compare every Y, not just the outline.
probe = """
const proto = WebGL2RenderingContext.prototype;
const names = new WeakSet();
const locate = proto.getUniformLocation;
proto.getUniformLocation = function(program, name) {
  const location = locate.call(this,program,name);
  if (location && name==='modelViewMatrix') names.add(location);
  return location;
};
const matrix = proto.uniformMatrix4fv;
proto.uniformMatrix4fv = function(location,transpose,values) {
  if (names.has(location)) window.pose=Array.from(values);
  return matrix.apply(this,arguments);
};
const get = proto.getAttribLocation;
let position;
proto.getAttribLocation = function(program,name) {
  const loc = get.call(this,program,name);
  if(name==='position') position=loc;
  return loc;
};
const arrays = proto.drawArrays;
window.rainFrames = [];
proto.drawArrays = function(mode,start,count) {
  const result = arrays.apply(this,arguments);
  if(mode===this.LINES && count>0) {
    rainFrames.push({ms:performance.now(),drops:count/2});
    if(!window.wet && count>250) window.wet=this.canvas.toDataURL();
  }
  return result;
};
const draw = proto.drawElements;
let buffer;
proto.drawElements = function(...args) {
  buffer=this.getVertexAttrib(position,this.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);
  return draw.apply(this,args);
};
window.readY = () => {
  const gl=document.querySelector('#model').getContext('webgl2');
  const saved=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  const data=new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4);
  gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);
  gl.bindBuffer(gl.ARRAY_BUFFER,saved);
  return data.filter((_,i)=>i%3===1);
};
"""
def check(page, mode):
    public = mode=='nonlocal'
    mobile = mode=='touch'
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(probe)
    if public:
        # Use the exact same files under a simulated non-loopback origin.
        def serve(route):
            relative=urlsplit(route.request.url).path.lstrip('/') or 'index.html'
            path=(root/relative).resolve()
            assert path.is_relative_to(root)
            route.fulfill(path=path,content_type='text/html' if relative.endswith('.html') else 'text/javascript')
        page.route('https://preview.invalid/**',serve)
    page.goto('https://preview.invalid/' if public else url)
    page.evaluate("""async()=>{
      window.lines=(await import('./ink.js')).strokes;
      window.generate=(await import('./terrain.mjs')).terrain;
    }""")
    paper=page.locator('canvas').first
    model=page.locator('#model')
    title=page.locator('h1')
    nav=page.locator('#continue')
    def buttons():
        assert not page.locator('button:disabled:visible').count()
        return page.locator('button:visible').all_inner_texts()
    def click(selector):
        el=page.locator(selector)
        el.tap() if mobile else el.click()
    def stroke(points):
        b=paper.bounding_box()
        coords=[(b['x']+u*b['width'],b['y']+v*b['height']) for u,v in points]
        if mobile:
            cdp=page.context.new_cdp_session(page)
            for i,(x,y) in enumerate(coords):
                cdp.send('Input.dispatchTouchEvent',dict(type='touchMove' if i else 'touchStart',
                         touchPoints=[dict(x=x,y=y)]))
            cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            cdp.detach()
        else:
            page.mouse.move(*coords[0])
            page.mouse.down()
            for pt in coords[1:]:
                page.mouse.move(*pt,steps=4)
            page.mouse.up()
    def assert_fresh():
        assert buttons()==['Raise','Rewrite'] and title.inner_text()=='Write 山.'
        assert paper.is_visible() and model.is_hidden()
        assert page.locator('section span').inner_text()=='山'
        assert page.evaluate('!lines.length && !document.querySelector("canvas").getContext("2d").getImageData(0,0,1440,1440).data.some(Boolean)')
    assert_fresh()
    stroke([(.5,.12),(.5,.76)])
    stroke([(.2,.38),(.2,.76),(.8,.76)])
    stroke([(.8,.38),(.8,.82)])
    assert nav.is_hidden()
    if mobile or public:
        click('#raise')
    page.locator('#model.orbit').wait_for(timeout=12000)
    page.wait_for_timeout(2100)
    assert title.inner_text()=='shān · mountain'
    orbit_buttons=buttons()
    page.screenshot(path=out/(mode+'-orbit.png'))
    assert '水' not in page.locator('body').inner_text()
    assert orbit_buttons==['Continue','Rewrite']
    page.evaluate('window.initial=readY();window.firstLines=JSON.stringify(lines)')
    assert page.evaluate('initial.length===65536 && initial.every((v,i)=>Number.isFinite(v))')
    assert page.evaluate('''()=>{const expected=generate(lines);return initial.every((v,i)=>v===expected[i])}''')
    if not mobile:
        b=model.bounding_box()
        page.mouse.move(b['x']+240,b['y']+335)
        page.mouse.down()
        page.mouse.move(b['x']+425,b['y']+240,steps=4)
        page.mouse.up()
    click('#continue')
    paper.wait_for(state='visible',timeout=6000)
    assert title.inner_text()=='Write 水.' and buttons()==['Rewrite']
    matrix = page.evaluate('pose')
    assert abs(matrix[0]-1)<1e-6 and abs(matrix[9]+1)<1e-6 and abs(matrix[10])<1e-6
    assert page.locator('section span').inner_text()=='水' and model.is_visible()
    page.screenshot(path=out/(mode+'-paper.png'))
    strokes=[[(.5,.13),(.5,.8),(.45,.75)],[(.2,.4),(.4,.4),(.2,.7)],
             [(.78,.28),(.55,.5)],[(.56,.4),(.78,.72)]]
    for s in strokes:
        stroke(s)
    page.wait_for_timeout(200)
    assert title.inner_text()=='Write 水.' and buttons()==['Rewrite']
    assert not any(label in page.locator('body').inner_text().lower() for label in ('rain','lake','木','火'))
    assert page.evaluate('JSON.stringify(lines)===firstLines')
    changed=page.evaluate('readY().filter((v,i)=>v!==initial[i]).length')
    assert changed==0
    pixels=page.evaluate('document.querySelector("canvas").getContext("2d").getImageData(0,0,1440,1440).data.filter((v,i)=>i%4===3&&v>0).length')
    assert pixels>1000
    page.screenshot(path=out/(mode+'-written.png'))
    page.wait_for_function("document.querySelector('h1').textContent==='Raining…'",timeout=5000)
    assert buttons()==['Rewrite'] and nav.is_hidden() and paper.is_hidden()
    assert not page.locator('#model.orbit').count()
    page.wait_for_function('window.wet!==undefined',timeout=6000)
    shot=out/(mode+'-rain.png')
    shot.write_bytes(base64.b64decode(page.evaluate('wet.split(",")[1]')))
    rgb=Image.open(shot).convert('RGB')
    blue=sum(b>r+30 for r,g,b in rgb.getdata())
    assert blue>100 and buttons()==['Rewrite']
    assert title.inner_text()=='Raining…'

    assert page.evaluate('readY().every((v,i)=>v===initial[i])')
    if mobile:
        click('#rewrite')
        page.wait_for_timeout(4800)
    else:
        page.locator('#model.orbit').wait_for(timeout=8000)
        assert title.inner_text()=='shuǐ · water' and buttons()==['Rewrite']
        assert page.evaluate('readY().every((v,i)=>v===initial[i])')
        page.screenshot(path=out/(mode+'-dry.png'))
        click('#rewrite')
    assert_fresh()
    page.screenshot(path=out/(mode+'-reset.png'))
    stroke([(.3,.3)])
    click('#raise')
    page.locator('#model.orbit').wait_for(timeout=10000)
    assert page.evaluate('''()=>{const expected=generate(lines);return lines.length===1 && readY().every((v,i)=>v===expected[i])}''')
    if mobile or public:
        page.emulate_media(reduced_motion='no-preference')
    # Interrupt the return in the same event turn, before slow software
    # rendering or a round trip to the driver can finish the animation.
    page.wait_for_function("!matchMedia('(prefers-reduced-motion: reduce)').matches")
    assert page.evaluate('''() => {
        document.querySelector('#continue').click();
        const returning = document.querySelector('canvas').hidden &&
                          !document.querySelector('#model').classList.contains('orbit');
        document.querySelector('#rewrite').click();
        return returning;
    }''')
    page.wait_for_timeout(1500)
    assert_fresh()
    return dict(bluePixels=blue,frames=page.evaluate("rainFrames"),orbit=orbit_buttons,changed=changed,cells=65536,inkPixels=pixels,
                rain="cancelled" if mobile else "completed",reset=True,newMeshMatches=True,resetDuringReturn=True,overhead=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    report=dict(browser=browser.version,url=url)
    for mode in ['nonlocal','desktop','touch']:
        mobile=mode=='touch'
        page=browser.new_page(viewport=dict(width=390,height=844) if mobile else dict(width=1280,height=1000),
            is_mobile=mobile,has_touch=mobile,reduced_motion='no-preference' if mode=='desktop' else 'reduce')
        report[mode]=check(page,mode)
        print(mode,report[mode],flush=True)
        page.close()
    assert not errors,errors
    (out/'browser.json').write_text(json.dumps(report,indent=2))
    browser.close()
