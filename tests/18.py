"""Local Chromium rendering check. Run from repo root with Python Playwright and Pillow."""
import json, shutil, sys, os
from pathlib import Path
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright
root=Path.cwd()
lakes = '--lakes' in sys.argv
out=root/('evidence/lakes' if lakes else 'evidence/18')
out.mkdir(exist_ok=True,parents=True)
def serve(route):
    path=(root/(route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else 'text/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1482,'height':687},device_scale_factor=1,reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    p.goto('https://local.invalid/')
    click=lambda name:p.locator('#'+name).click()
    assert p.locator('#simulation').is_hidden()
    click('toggle')
    assert p.locator('#waiting').is_visible()
    click('depth')
    assert p.locator('#mapBox').is_hidden()
    click('height')
    click('toggle')
    p.evaluate("""async standard=>{
      const {WritingWorld}=await import('./world.mjs');
      const {strokes}=await import('./ink.js');
      const path=s=>s.map(([x,y,t],i)=>({x,y,t:t??100*i}));
      strokes.push(...standard.map(path));
      const water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]];
      const ref=new WritingWorld();
      ref.mountain.push(...standard.map(path));
      ref.raise();ref.continueWriting();ref.water.push(...water.map(path));ref.beginRain();
      const begin=WritingWorld.prototype.beginRain;
      WritingWorld.prototype.beginRain=function(){
        this.water.splice(0,this.water.length,...water.map(path));
        window.live=this;
        let time=performance.now(),base=time,next;
        const raf=window.requestAnimationFrame.bind(window);
        performance.now=()=>time;
        window.requestAnimationFrame=cb=>{
          if(['renderRain','afterRain'].includes(cb.name)){next=cb;return -1}
          return raf(cb);
        };
        window.stepTo=t=>{
          time=base+t*1000/60+.01;
          next();
          ref.advanceFlow(t*1000/60+.01);
        };
        window.check=t=>{
          const a=live,b=ref;
          if(a.flow.tick!==t||a.rain.tick!==t||a.rain.arrived!==b.rain.arrived)throw Error('clock');
          for(const [x,y] of [[a.heights,b.heights],[a.flow.depth,b.flow.depth],
              [a.flow.absorbed,b.flow.absorbed],[a.rain.landed,b.rain.landed]]){
            if(x.length!==65536||!x.every((v,i)=>v===y[i]))throw Error('grid');
          }
          if(JSON.stringify([a.mountain,a.water,a.flow.budget()])!==JSON.stringify([b.mountain,b.water,b.flow.budget()]))throw Error('state');
          return a.flow.budget();
        };
        return begin.call(this);
      };
    }""",json.loads((root/'tests/03.json').read_text())['standard'])
    # Resume a stroke inside the grace period. The previous height field is now stale.
    click('raise')
    p.locator('#model').wait_for()
    p.locator('section > canvas:first-of-type').click()
    click('toggle')
    assert p.locator('#mapBox').is_hidden()
    click('toggle')
    p.evaluate("async()=>{const {strokes}=await import('./ink.js');strokes.pop()}")
    click('raise')
    p.locator('#continue').wait_for()
    click('toggle')
    assert p.locator('#grid').is_visible()
    click('depth')
    assert p.locator('#mapBox').is_hidden()
    click('continue')
    p.locator('section.overlay').wait_for()
    p.locator('section > canvas:first-of-type').click()
    p.wait_for_function("!!window.live")
    p.evaluate('stepTo(120)')
    click('toggle')
    assert p.locator('#step').inner_text()=='Step 120'
    p.evaluate('check(120)')
    click('toggle')
    p.evaluate('check(120)')
    p.evaluate('stepTo(720)')
    report=dict(browser=browser.version,defaultClosed=True,resumedInkClearsMap=True,checkedTicks=[120,720,780],before=p.evaluate('check(720)'),cells=[])
    def water_pixels(path):
        im=Image.open(path).convert('RGB')
        return [sum(g-r>25 and b-r>25 for r,g,b in im.crop((x,0,x+im.width//2,im.height)).getdata())
                for x in (0,im.width//2)]
    if lakes:
        assert p.locator('#simulation').is_hidden()
        assert p.evaluate('live.rain.done')
        p.locator('#model').screenshot(path=out/'landscape.png')
        report['landscape']=water_pixels(out/'landscape.png')
        assert min(report['landscape'])>300
        with p.expect_download() as event:
            click('save')
        event.value.save_as(out/'saved.png')
        report['saved']=water_pixels(out/'saved.png')
        assert min(report['saved'])>300
    click('toggle')
    cells=[[0,0],[128,115],[93,155],[163,155],[95,199]]
    for layer in ['height','depth']:
        click(layer)
        for x,y in cells:
            sample=p.evaluate("""([layer,x,y])=>{
              const grid=document.querySelector('#grid'),r=grid.getBoundingClientRect();
              grid.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.x+(x+.5)*r.width/256,clientY:r.y+(y+.5)*r.height/256}));
              const text=document.querySelector('#reading').textContent;
              const value=(layer==='height'?live.heights:live.flow.depth)[256*y+x];
              if(!text.includes('('+x+', '+y+')')||!text.endsWith(' '+value.toFixed(6)))throw Error(text);
              const pixel=[...grid.getContext('2d').getImageData(x,y,1,1).data];
              const h=layer==='height',k=Math.max(0,Math.min(1,h?(value+.13)/1.26:value/.08));
              const color=h?[247-219*k,241-203*k,221-182*k]:[244-240*k,245-167*k,236-104*k];
              if(color.some((v,i)=>Math.abs(v-pixel[i])>.501))throw Error('pixel');
              return {x,y,layer,value,text,pixel};
            }""",[layer,x,y])
            report['cells'].append(sample)
        p.evaluate('''()=>{
          const c=document.querySelector('#grid'),r=c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.x+93.5*r.width/256,clientY:r.y+155.5*r.height/256}));
        }''')
        p.screenshot(path=out/(layer+'.png'))
    click('toggle')
    report['after']=p.evaluate('check(720)')
    assert report['before']==report['after']
    click('toggle')
    p.evaluate('stepTo(780)')
    assert p.locator('#step').inner_text()=='Step 780'
    report['continued']=p.evaluate('check(780)')
    p.set_viewport_size({'width':390,'height':844})
    p.screenshot(path=out/'mobile.png')
    if lakes:
        click('toggle')
        p.screenshot(path=out/'phone.png')
    click('rewrite')
    if lakes:
        assert p.evaluate('!live.flow && !live.rain && !live.heights')
        p.screenshot(path=out/'reset.png')
        report['reset']=water_pixels(out/'reset.png')
        assert sum(report['reset'])==0
    assert p.locator('#simulation').is_hidden()
    click('toggle')
    assert p.locator('#mapBox').is_hidden()
    assert not errors,errors
    (out/'checks.json').write_text(json.dumps(report,indent=2))
    browser.close()
