"""python tests/01.py URL OUTPUT_DIR (Playwright Python + Chromium)"""
import json
import math
import shutil
import statistics
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

url, directory = sys.argv[1:]
out = Path(directory)
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_context(viewport=dict(width=1482, height=687)).new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    response = page.goto(url)
    assert response.status == 200
    assert page.locator('h1').inner_text() == 'Write 山.'
    paper = page.locator('canvas').first
    box = paper.bounding_box()
    page.screenshot(path=out/'load.png')
    page.evaluate("""async () => {
      const {strokes} = await import('./ink.js');
      window.samples = strokes;
      const c = document.querySelector('canvas'), ctx = c.getContext('2d');
      const r = c.getBoundingClientRect();
      window.empty = () => !ctx.getImageData(0,0,c.width,c.height).data.some(Boolean);
      window.events = [];
      window.frames = [];
      await new Promise(done => {
        function tick(t) {
          frames.push(t);
          if(frames.length === 31) done(); else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      for (const type of ['pointerdown','pointermove','pointerup']) {
        c.addEventListener(type, e => {
          if (!e.buttons && type === 'pointermove') return;
          const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
          const row={type,x,y,t:e.timeStamp,ms:null};
          events.push(row);
          function check() {
            if(ctx.getImageData(x*c.width,y*c.height,1,1).data[3]>200)
              row.ms=performance.now()-row.t;
            else if(performance.now()-row.t<100) requestAnimationFrame(check);
          }
          requestAnimationFrame(check);
        });
      }
    }""")
    def move(x, y):
        page.mouse.move(box['x']+x*box['width'], box['y']+y*box['height'])

    move(.1,.1)
    page.mouse.down()
    start = time.monotonic()
    while True:
        f = min(1, (time.monotonic()-start)/10.1)
        move(.1+.8*f, .5-.4*math.cos(20*math.pi*f))
        if f == 1:
            break
    page.mouse.up()
    page.wait_for_timeout(150)
    page.screenshot(path=out/'ink.png')
    data = page.evaluate('({events,frames,samples})')
    (out/'raw.json').write_text(json.dumps(data))
    events = data['events']
    stroke, = data['samples']
    assert all(a['t'] <= b['t'] for a,b in zip(stroke,stroke[1:]))
    assert all(any(abs(s['x']-e['x'])<.002 and abs(s['y']-e['y'])<.002
                   and abs(s['t']-e['t'])<1 for s in stroke) for e in events)
    frame = statistics.median(b-a for a,b in zip(data['frames'],data['frames'][1:]))
    delays = sorted(e['ms'] if e['ms'] is not None else math.inf for e in events)
    hits = sum(d <= frame*2 for d in delays)
    duration = stroke[-1]['t']-stroke[0]['t']
    page.get_by_role('button', name='Rewrite').click()
    assert page.evaluate('empty() && !samples.length')
    page.mouse.click(box['x']+100, box['y']+100)
    assert page.evaluate('!empty() && samples.length === 1')
    page.screenshot(path=out/'rewrite.png')
    report = dict(url=url, browser=browser.version, status=response.status,
                  duration_ms=duration, samples=len(stroke), events=len(events),
                  frame_ms=frame, within_two=hits, percent=100*hits/len(events),
                  p95_ms=delays[math.ceil(.95*len(events))-1], rewrite=True, errors=errors)
    print(report)
    (out/'result.json').write_text(json.dumps(report,indent=2))
    browser.close()
    assert not errors and duration>=10000 and hits>=.95*len(events)
