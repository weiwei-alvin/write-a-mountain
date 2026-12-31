"""Local Chromium rendering check. Run from repo root with Python Playwright and Pillow."""
import json, shutil, sys
from pathlib import Path
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright
root=Path.cwd()
out=root/'evidence/06'
out.mkdir(exist_ok=True,parents=True)
def serve(route):
    path=(root/(route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else 'text/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1482,'height':687},device_scale_factor=1,reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    p.goto('https://local.invalid/')
    def bench(selector,method):
        rect=p.locator(selector).bounding_box()
        p.mouse.move(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
        p.mouse.down()
        times=p.evaluate("""async ([selector,method])=>new Promise((resolve,reject)=>{
          const canvas=document.querySelector(selector), rect=canvas.getBoundingClientRect();
          const ctx=canvas.getContext(method==='stroke'?'2d':'webgl2');
          let draws=0,start;
          const original=ctx[method],times=[];
          ctx[method]=function(...args){draws++; return original.apply(this,args)};
          function rotate(){
            const now=performance.now();
            start??=now;
            const t=now-start;
            if(t>=30000){ctx[method]=original;resolve(times);return;}
            const before=draws;
            const write=method==='stroke';
            canvas.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,
              clientX:rect.x+rect.width*(.5+(write ? .33*Math.sin(t*.004):t/30000)),
              clientY:rect.y+rect.height*(.5+(write ? .33*Math.sin(t*.007):0))}));
            if(draws<=before){reject(Error('No draw'));return;}
            times.push(t);
            requestAnimationFrame(rotate);
          }
          requestAnimationFrame(rotate);
        })""",[selector,method])
        p.mouse.up()
        windows=[sum(i*1000<=t<(i+1)*1000 for t in times) for i in range(30)]
        return dict(times=times,windows=windows,passed=sum(v>=30 for v in windows))
    if '--fps' in sys.argv:
        writing=bench('section > canvas:first-of-type','stroke')
        p.reload()
    p.evaluate("""async paths=>{
      const {strokes}=await import('./ink.js');
      strokes.push(...paths.map(s=>s.map(([x,y,t])=>({x,y,t}))));
    }""",json.loads((root/'tests/03.json').read_text())['standard'])
    p.locator('#raise').click()
    model=p.locator('#model.orbit')
    model.wait_for(timeout=12000)
    box=model.bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    def drag(dx,dy):
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+box['width']*dx/360,y+box['height']*dy/180)
        p.mouse.up()
    def snap(name):
        model.screenshot(path=out/(name+'.png'))
        im=Image.open(out/(name+'.png')).convert('L')
        im.resize((320,320),Image.Resampling.LANCZOS).save(out/(name+'-gray.png'))
        return im
    front=snap('front')
    drag(90,0)
    snap('side')
    drag(-90,-82)
    top=snap('top')
    def tone(x,y):
        a,b=int(x*top.width),int(y*top.height)
        return ImageStat.Stat(top.crop((a-6,b-6,a+7,b+7))).median[0]
    report=dict(browser=browser.version,viewport=p.viewport_size,tones=[tone(.50,.45),tone(.36,.78),tone(.1,.1)])
    assert not errors,errors
    (out/'tones.json').write_text(json.dumps(report,indent=2))
    if '--fps' in sys.argv:
        drag(0,80)
        report.update(writing=writing,orbit=bench('#model','drawElements'))
        (out/'desktop.json').write_text(json.dumps(report,indent=2))
    assert not errors,errors
    browser.close()
