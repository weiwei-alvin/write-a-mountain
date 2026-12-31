"""Run at repo root. Record fixed simulated times, never use encoding rate for FPS."""
import base64, json, shutil, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path.cwd()
out=root/'evidence/11'
out.mkdir(exist_ok=True,parents=True)
def serve(route):
    name=route.request.url.split('invalid/')[1]
    if not name:
        return route.fulfill(body='<canvas width="960" height="960"></canvas>',content_type='text/html')
    path=(root/name).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path, content_type='text/javascript')

with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    p.goto('https://local.invalid/')
    p.evaluate("""async standard=>{
      const {createView}=await import('./view.js');
      const {WritingWorld}=await import('./world.mjs');
      const canvas=document.querySelector('canvas');
      const w=new WritingWorld(), v=createView(canvas);
      const add=paths=>w.current.push(...paths.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
      let now=0, callback;
      performance.now=()=>now;
      window.requestAnimationFrame=cb=>{callback=cb;return 1};
      add(standard);
      v.show(w.raise(),()=>{});
      now=3100; callback(); callback();
      w.continueWriting();
      v.overhead(()=>{}); now+=1100; callback();
      add([[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]);
      w.beginRain();
      const start=now;
      v.rainfall(w.rain,w.heights,ms=>{w.advanceFlow(ms);return w.flow?.depth},()=>{});
      now=start+5000; callback();
      canvas.setPointerCapture=()=>{};
      window.capture=(i)=>{
        now=start+12000.01+i*1000/12;
        if(i===120) canvas.onpointerdown({button:0,pointerId:1,clientX:0,clientY:0});
        if(i>=120) canvas.onpointermove({pointerId:1,clientX:(i-120)*canvas.clientWidth/120,clientY:0});
        callback();
        if(!w.rain.done || w.flow.tick!==720+i*5) throw Error([i,w.flow?.tick,w.rain.done]);
        return canvas.toDataURL().split(',')[1];
      };
    }""",json.loads((root/'tests/03.json').read_text())['standard'])
    for name,offset in [('fixed',0),('orbit',120)]:
        for i in range(120):
            data=base64.b64decode(p.evaluate('i=>capture(i)',i+offset))
            (Path(tmp)/f'{i:03}.png').write_bytes(data)
            if i==0 and offset==0:
                (out/'frame.png').write_bytes(data)
                subprocess.run(['convert',out/'frame.png','-resize','320x320',out/'320.png'],check=True)
            assert not errors,errors
        subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','12','-i',tmp+'/%03d.png','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',out/(name+'.mp4')],check=True)
    browser.close()
