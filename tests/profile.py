"""Run at the repo root with CHROME set. Only the test route exposes camera controls."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
root=Path(os.environ['P1_BASE'])
dest=Path('evidence/perf')
dest.mkdir(exist_ok=True,parents=True)
def serve(route):
    f=root/route.request.url.split('invalid/')[1]
    if f==root:
        return route.fulfill(body='<canvas></canvas>',content_type='text/html')
    if f.name=='view.js':
        code=f.read_text().replace('return {show, stop,', '''return {snapshot(field,depth,a,b,seconds){
          setTerrain(field); yaw=a; tilt=b; lake.update(depth,seconds); draw();
          return canvas.toDataURL();
        },spin(t){moving(true); yaw=t;tilt=1.22;
          mesh.visible=['land','full'].includes(window.mode);
          lake.mesh.visible=['lake','full'].includes(window.mode);
          scene.children.find(o=>o.isGroup).visible=['trees','full'].includes(window.mode);
          draw();
          const gl=renderer.getContext();
          gl.readPixels(240,240,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));},show, stop,''')
        return route.fulfill(body=code,content_type='text/javascript')
    route.fulfill(path=f,content_type='text/javascript')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    p=b.new_page(reduced_motion='reduce')
    errors=[]
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    p.goto('https://local.invalid/')
    info=p.evaluate("""async standard=>{
      const {createView}=await import('./view.js'), {WritingWorld}=await import('./world.mjs');

      const view=createView(document.querySelector('canvas')),w=new WritingWorld();
      const add=lines=>w.current.push(...lines.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
      add(standard); w.raise(); w.continueWriting();
      add([[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]);
      w.beginRain(); w.advanceFlow(6000); w.beginWood();
      add([[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]]);
      w.plant(); view.plant(w); window.spin=view.spin;
      const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(i=>i.toString(16).padStart(2,'0')).join('');
      window.shot=async ([yaw,tilt,t,wet,wood])=>{
        const png=view.snapshot(w.heights,wet?w.flow.depth:null,yaw*Math.PI/180,tilt*Math.PI/180,t);
        return png;
      };
      return {tick:w.flow.tick,heights:await hash(w.heights),depth:await hash(w.flow.depth),soil:await hash(w.flow.absorbed),plants:await hash(new Uint32Array(w.seedlings)),budget:w.flow.budget()};
    }""",json.loads(Path('tests/03.json').read_text())['standard'])
    assert info==json.loads(Path('evidence/P0/after.json').read_text())
    p.evaluate("()=>shot([0,70,6,true])")
    report={}
    for mode in ['empty','land','lake','trees','full']:
        result=p.evaluate("""mode=>{
          window.mode=mode;
          const times=[];
          for(let i=0;i<7;i++){
            const start=performance.now();
            spin(.16+i*.04);
            if(i) times.push(performance.now()-start);
          }
          return times;
        }""",mode)
        print(mode,result,flush=True)
        report[mode]=result
    assert not errors,errors
    (dest/'profile.json').write_text(json.dumps(report,indent=2))
    b.close()
