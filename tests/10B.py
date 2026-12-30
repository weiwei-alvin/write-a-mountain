"""Run from repo root with Playwright and Chromium. Functional checks only."""
import json, shutil
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path.cwd()
def serve(route):
    path=(root/(urlsplit(route.request.url).path.lstrip('/') or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else 'text/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':1000}, reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://local.invalid/**',serve)
    page.goto('https://local.invalid/')
    page.evaluate("""async()=>{
      const {WritingWorld}=await import('./world.mjs');
      const {fallTicks}=await import('./rain.mjs');
      const proto=WritingWorld.prototype;
      const advance=proto.advanceFlow,step=proto.stepFlow;
      let cursor=0;
      window.audit={batches:[],calls:0,wet:0};
      proto.stepFlow=function(amount){
        const tick=audit.calls+1;
        const drops=this.rain.drops;
        const expected=new Map();
        while(cursor<drops.length && drops[cursor].start+fallTicks===tick){
          const d=drops[cursor++];
          expected.set(d.cell,(expected.get(d.cell)||0)+d.amount);
        }
        if(amount===this.rain.landed || Boolean(amount)!==Boolean(expected.size))
          throw Error('bad increment');
        if(amount){
          audit.wet++;
          for(let i=0;i<amount.length;i++)
            if(amount[i] !== (expected.get(i)||0)) throw Error('wrong cell');
        }
        step.call(this,amount);
        audit.calls++;
      };
      proto.advanceFlow=function(ms){
        window.world=this;
        const old=audit.calls;
        advance.call(this,ms);
        const target=Math.floor(ms*60/1000);
        if(audit.calls!==target || (this.flow?.tick??0)!==target) throw Error('missing steps');
        audit.batches.push({ms,target,steps:audit.calls-old});
        if(ms>650 && !audit.delayed){
          audit.delayed=true;
          const raf=window.requestAnimationFrame;
          window.requestAnimationFrame=cb=>{
            window.requestAnimationFrame=raf;
            return setTimeout(()=>raf.call(window,cb),300);
          };
        }
      };
    }""")
    def stroke(x,y,endX,endY):
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(endX,endY,steps=4)
        page.mouse.up()
    stroke(640,260,640,715)
    stroke(450,400,450,735)
    stroke(450,735,840,735)
    stroke(840,400,840,735)
    page.locator('#raise').click()
    page.locator('#continue').click()
    page.locator('canvas').first.wait_for(state='visible')
    stroke(640,315,640,690)
    stroke(490,500,565,565)
    stroke(790,460,670,540)
    stroke(690,565,805,680)
    page.wait_for_function("audit.calls>=360 && world.canAdvance",timeout=25000)
    result=page.evaluate("()=>({...audit,budget:world.flow.budget(),done:world.rain.done})")
    assert result['done'] and result['delayed'] and max(b['steps'] for b in result['batches'])>=18
    assert abs(result['budget']['rain']-1)<1e-10 and result['wet']>0
    page.locator('#rewrite').click()
    before=page.evaluate('audit.calls')
    page.wait_for_timeout(400)
    assert page.evaluate('world.flow===null && world.rain===null && audit.calls')==before
    assert not errors,errors
    result.update(reset=True,chromium=browser.version)
    print(json.dumps(result,indent=2))
    browser.close()
