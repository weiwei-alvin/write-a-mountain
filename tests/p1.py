"""Run at the repo root with CHROME set. Only the test route exposes camera controls."""
from pathlib import Path
import os,sys,json,base64
from playwright.sync_api import sync_playwright
root=Path.cwd()
dest=root/'evidence/P1'
dest.mkdir(exist_ok=True,parents=True)
prefix='p1'
growth='--growth' in sys.argv
def serve(route):
    f=root/route.request.url.split('invalid/')[1]
    if f==root:
        return route.fulfill(body='<canvas></canvas>',content_type='text/html')
    if f.name=='view.js':
        code=f.read_text().replace('return {show, stop,', '''return {snapshot(field,depth,a,b,seconds){
          setTerrain(field); yaw=a; tilt=b; lake.update(depth,seconds); draw();
          return canvas.toDataURL();
        },spin(t){moving(true); yaw=t;tilt=1.22;draw();},show, stop,''')
        return route.fulfill(body=code,content_type='text/javascript')
    route.fulfill(path=f,content_type='text/javascript')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    p=b.new_page(reduced_motion='no-preference' if growth else 'reduce')
    errors=[]
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    p.goto('https://local.invalid/')
    if growth:
        p.evaluate("()=>{window.now=0;performance.now=()=>window.now;window.requestAnimationFrame=()=>1;}")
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
    angles=dict(forest=[0,70,6,True],side=[-28,61,6,True],wood=[0,0,6,True])
    if growth: angles=dict(sprout=[-28,61,6,True],grown=[-28,61,6,True])
    for name,args in angles.items():
        if name=='grown': p.evaluate("window.now=3000")
        data=p.evaluate('a=>shot(a)',args)
        assert not errors,errors
        (dest/(prefix+'-'+name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
    print(b.version,info)
    (dest/(prefix+'.json')).write_text(json.dumps(info,indent=2))
    assert info==json.loads(Path('evidence/P0/after.json').read_text())
    if growth:
        b.close()
        assert (dest/'p1-sprout.png').read_bytes()!=(dest/'p1-grown.png').read_bytes()
        exit(0)
    perf=p.evaluate("""()=>new Promise(resolve=>{
      const start=performance.now(); let frames=0;
      function frame(){
        const ms=performance.now()-start;
        if(ms>=10000) return resolve({ms,frames,fps:frames*1000/ms});
        spin(ms*.0002);frames++;requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    })""")
    assert p.locator('canvas').evaluate('c=>c.width')==480
    print(perf)
    (dest/'orbit.json').write_text(json.dumps(perf,indent=2))
    b.close()
