"""python tests/04.py URL OUTPUT_DIR. Playwright, Chromium and Pillow."""
import json
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

url, directory = sys.argv[1:]
out = Path(directory)
out.mkdir(parents=True, exist_ok=True)
# Observe actual model-view transforms submitted to WebGL. The Z basis
# remains unit length while the mesh's vertical scale changes.
probe = """
window.trace = [];
const record = (type,fields={}) => trace.push({type,ms:performance.now(),...fields});
const gl = WebGL2RenderingContext.prototype;
const getLocation = gl.getUniformLocation;
const mv = new WeakSet();
gl.getUniformLocation = function (program,name) {
  const location = getLocation.call(this,program,name);
  if (location && name==='modelViewMatrix') mv.add(location);
  return location;
};
const upload = gl.uniformMatrix4fv;
gl.uniformMatrix4fv = function (location,transpose,matrix) {
  const result = upload.apply(this,arguments);
  if(mv.has(location)) record('camera',{angle:Math.atan2(-matrix[9],matrix[10])*180/Math.PI});
  return result;
};
const draw = gl.drawElements;
gl.drawElements = function() {
  const result = draw.apply(this,arguments);
  record('draw');
  return result;
};
document.addEventListener('DOMContentLoaded',()=>{
  const title=document.querySelector('h1');
  new MutationObserver(()=>record('title',{text:title.textContent}))
    .observe(title,{childList:true,subtree:true});
  for(const type of ['pointerup','pointerdown']) document.addEventListener(type,e=>{
    const b=e.target.getBoundingClientRect();
    record(type,{ms:e.timeStamp,x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height});
  },true);
});
"""

def entries(trace, kind):
    return [r for r in trace if r['type']==kind]

def title_times(trace, text):
    return [r['ms'] for r in entries(trace,'title') if r['text']==text]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':1280,'height':1000})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script(probe)
    page.goto(url)
    page.evaluate("async()=>{window.lines=(await import('./ink.js')).strokes}")
    paper = page.locator('canvas').first
    rect = paper.bounding_box()
    x,y = rect['x'],rect['y']
    report = dict(browser=browser.version,url=url,pauses=[])
    def reset():
        page.locator('#rewrite').click()
        page.evaluate('trace.length=0')
        assert paper.is_visible() and page.evaluate('lines.length===0')
    def save(name):
        trace = page.evaluate('trace')
        (out/(name+'.json')).write_text(json.dumps(trace,indent=2))
        return trace
    def write():
        for points in [[(360,90),(360,560)],[(160,240),(160,560),(560,560)],[(560,250),(560,585)]]:
            page.mouse.move(x+points[0][0],y+points[0][1])
            page.mouse.down()
            for dx,dy in points[1:]:
                page.mouse.move(x+dx,y+dy,steps=4)
            page.mouse.up()
    def after_up(delay):
        page.wait_for_timeout(max(0,delay-page.evaluate("performance.now()-trace.filter(r=>r.type==='pointerup').at(-1).ms")))

    for delay in [500,1400,1700,2500,4000]:
        reset()
        page.mouse.click(x+180,y+230)
        page.mouse.move(x+468,y+315)
        after_up(delay)
        page.mouse.down()
        state = page.evaluate("""() => ({
            count:lines.length,first:lines.at(-1)[0],
            ink:document.querySelector('canvas').getContext('2d').getImageData(936,630,1,1).data[3],
            title:document.querySelector('h1').textContent,hidden:document.querySelector('#model').hidden
        })""")
        page.mouse.move(x+480,y+500)
        page.mouse.up()
        log = save(str(delay))
        up = entries(log,'pointerup')[0]['ms']
        down = entries(log,'pointerdown')[1]
        cues = title_times(log,'Still writing?')
        draws = entries(log,'draw')
        row = dict(target=delay,gap=down['ms']-up,cue=cues[0]-up if cues else None,
                   sinceStart=down['ms']-draws[0]['ms'] if draws else None,**state)
        print(row,flush=True)
        report['pauses'].append(row)
        assert abs(row['gap']-delay)<150
        assert bool(cues)==(delay>=1500)
        if cues:
            assert 1490<=row['cue']<=1600
        if delay<=2500:
            first=state['first']
            assert state['count']==2 and state['ink']==255 and state['hidden']
            assert state['title']=='Write 山.'
            assert first=={'x':down['x'],'y':down['y'],'t':down['ms']}
            if delay==2500:
                assert row['sinceStart']<=1000
                page.screenshot(path=out/'resumed.png')
        else:
            assert draws and state['count']==1 and not state['hidden']
            assert all(t > down['ms'] and t > draws[-1]['ms'] for t in title_times(log,'shān · mountain'))

    # Exercise the end of the one-second window separately from cold startup.
    reset()
    page.mouse.click(x+150,y+180)
    page.mouse.move(x+468,y+315)
    page.wait_for_function("trace.some(r=>r.type==='draw')")
    elapsed = page.evaluate("performance.now()-trace.find(r=>r.type==='draw').ms")
    page.wait_for_timeout(max(0,900-elapsed))
    page.mouse.down()
    page.mouse.up()
    log = save("late-resume")
    down = entries(log,"pointerdown")[-1]
    report["lateResumeMs"] = down["ms"]-entries(log,"draw")[0]["ms"]
    print("late resume",report["lateResumeMs"],flush=True)
    assert 750<=report["lateResumeMs"]<=1000
    assert page.evaluate("lines.length===2 && lines[1][0].t===trace.filter(r=>r.type==='pointerdown').at(-1).ms")

    for mode in ['no-preference','reduce']:
        reset()
        page.emulate_media(reduced_motion=mode)
        write()
        if mode=='no-preference':
            page.screenshot(path=out/'writing.png')
        page.locator('#model.orbit').wait_for(timeout=8500)
        log = save(mode)
        up = entries(log,'pointerup')[-1]['ms']
        cue, = title_times(log,'Still writing?')
        label, = title_times(log,'shān · mountain')
        frames = entries(log,'draw')
        angles = [r['angle'] for r in entries(log,'camera')]
        duration = frames[-1]['ms']-frames[0]['ms']
        row = dict(cue=cue-up,start=frames[0]['ms']-up,duration=duration,frames=len(frames),
                   first=angles[0],last=angles[-1],captionAfterFinal=label-frames[-1]['ms'])
        print(mode,row,flush=True)
        report[mode]=row
        assert 1490<=row['cue']<=1600 and row['captionAfterFinal']>0
        assert 10-1e-4 <= angles[-1] <= 20
        if mode=='reduce':
            assert duration<=500 and len(frames)==1
        else:
            assert 2700<=duration<=3300 and abs(angles[0]-90)<.01
            assert all(a>=b for a,b in zip(angles,angles[1:]))
        page.screenshot(path=out/(mode+'.png'))
        page.mouse.move(x+280,y+360)
        page.mouse.down()
        page.mouse.move(x+455,y+255,steps=4)
        page.mouse.up()
        page.screenshot(path=out/(mode+'-orbit.png'))
        a,b=[Image.open(out/(mode+s+'.png')).convert('L') for s in ['', '-orbit']]
        row['orbitChangedPixels']=sum(ImageChops.difference(a,b).histogram()[10:])
        assert row['orbitChangedPixels']>5000 and page.evaluate('lines.length===3')
    assert not errors,errors
    (out/'report.json').write_text(json.dumps(report,indent=2))
    browser.close()
