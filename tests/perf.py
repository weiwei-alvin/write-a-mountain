"""Run at the repo root with CHROME set. Only the test route exposes camera controls."""
from pathlib import Path
import os,json,base64,hashlib
from playwright.sync_api import sync_playwright
root=Path.cwd()
dest=root/'evidence/perf'
dest.mkdir(exist_ok=True,parents=True)
base=Path(os.environ['P1_BASE'])
def serve(route):
    f=source/route.request.url.split('invalid/')[1]
    if f==source:
        return route.fulfill(body='<canvas></canvas>',content_type='text/html')
    if f.name=='view.js':
        code=f.read_text().replace('return {show, stop,', '''return {prepare(w){
          setTerrain(w.heights);yaw=tilt=0;lake.update(w.flow.depth,6);draw();
          if(typeof orbit!=='undefined') orbit.prepare(renderer,w.heights,w.flow.depth);
        },spin(t){moving(true); yaw=t;tilt=1.22;draw();return renderer.info.render.triangles;},
        check(t,active){moving(active);yaw=t;tilt=1.22;draw();return canvas.toDataURL();},show, stop,''')
        return route.fulfill(body=code,content_type='text/javascript')
    route.fulfill(path=f,content_type='text/javascript')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
    p=b.new_page(reduced_motion='reduce')
    errors=[]
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('https://local.invalid/**',serve)
    def prepare():
        p.goto('https://local.invalid/')
        info=p.evaluate("""async standard=>{
      const {createView}=await import('./view.js'), {WritingWorld}=await import('./world.mjs');

      const view=createView(document.querySelector('canvas')),w=new WritingWorld();
      const add=lines=>w.current.push(...lines.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
      add(standard); w.raise(); w.continueWriting();
      add([[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]);
      w.beginRain(); w.advanceFlow(6000); w.beginWood();
      add([[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]]);
      w.plant();view.prepare(w);view.plant(w);window.spin=view.spin;window.check=view.check;
      const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(i=>i.toString(16).padStart(2,'0')).join('');
      return {tick:w.flow.tick,heights:await hash(w.heights),depth:await hash(w.flow.depth),soil:await hash(w.flow.absorbed),plants:await hash(new Uint32Array(w.seedlings)),budget:w.flow.budget()};
    }""",json.loads(Path('tests/03.json').read_text())['standard'])
        assert info==json.loads(Path('evidence/P0/after.json').read_text())
        triangles=p.evaluate('spin(0)')
        for active in [True,False]:
            data=p.evaluate('a=>check(-.2,a)',active)
            assert not errors,errors
            if source==root:
                (dest/('drag.png' if active else 'still.png')).write_bytes(base64.b64decode(data.split(',')[1]))
        return triangles,hashlib.sha256(base64.b64decode(data.split(',')[1])).hexdigest()
    source=base
    original,old_hash=prepare()
    source=root
    current,new_hash=prepare()
    print(original,current,old_hash,new_hash,flush=True)
    assert old_hash==new_hash
    print('warmed',flush=True)
    perf=p.evaluate("""()=>new Promise(resolve=>{
      const start=performance.now(); let frames=0;const seconds=Array(30).fill(0);
      function frame(){
        const ms=performance.now()-start;
        if(ms>=30000) return resolve({seconds,ms,frames,fps:frames*1000/ms});
        seconds[Math.floor(ms/1000)]++;spin(ms*.0002);frames++;requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    })""")
    assert p.locator('canvas').evaluate('c=>c.width')==480
    perf.update(browser=b.version,originalTriangles=original,triangles=current,stillSha256=new_hash)
    assert not errors,errors
    print(perf)
    (dest/'orbit.json').write_text(json.dumps(perf,indent=2))
    b.close()
