"""17A/17B actual browser soak. Run against a pinned checkout, no production edits.
CHROME=/path/to/chrome python tests/17.py --repo /path/to/pinned --out /path/to/evidence
The route injects observations only, never changes simulation/render scheduling.
"""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from statistics import median
import argparse, json, os, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--repo',required=True);p.add_argument('--out',required=True);p.add_argument('--wood',action='store_true');p.add_argument('--headed',action='store_true');args=p.parse_args()
root=Path(args.repo).resolve();out=Path(args.out).resolve();out.mkdir(parents=True,exist_ok=True)
report={'sha':subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip(),'wood':args.wood,'durationSeconds':300,'viewport':[1482,687],'errors':[],'samples':[]}
standard=json.loads((root/'tests/03.json').read_text())['standard']
water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]]
wood=[[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]]
INIT='''()=>{window.soak={begin:null,bins:[],resources:null,visibility:[],all:0,contextLost:0};document.addEventListener('visibilitychange',()=>soak.visibility.push({t:performance.now(),state:document.visibilityState}));document.addEventListener('webglcontextlost',()=>soak.contextLost++,true);window.soakFrame=(info)=>{const t=performance.now();soak.all++;if(soak.begin!==null){const sec=Math.floor((t-soak.begin)/1000);if(sec>=0&&sec<330)soak.bins[sec]=(soak.bins[sec]||0)+1;}soak.resources={geometries:info.memory.geometries,textures:info.memory.textures,calls:info.render.calls,triangles:info.render.triangles,points:info.render.points};};}'''
SAMPLE='''()=>{const w=window.soakWorld,f=w.flow;let maxDepth=0,wet=0,invalid=0;for(const d of f.depth){maxDepth=Math.max(d,maxDepth);wet+=d>=.002;invalid+=(!Number.isFinite(d)||d<0);}const budget=f.budget();return {atMs:performance.now(),tick:f.tick,budget,maxDepth,wetCells:wet,invalid,plants:w.seedlings?.length??0,resources:soak.resources,all:soak.all,visibility:document.visibilityState,heap:performance.memory?.usedJSHeapSize,contextLost:soak.contextLost};}'''
def serve(route):
    path=(root/(urlsplit(route.request.url).path.lstrip('/') or 'index.html')).resolve();assert path.is_relative_to(root)
    if path.name in ('ink.js','view.js'):
        code=path.read_text()
        old='const world = new WritingWorld();' if path.name=='ink.js' else 'renderer.render(scene,camera);'
        new=old+('window.soakWorld=world;window.soakProject=(x,y)=>view.project(x,y);' if path.name=='ink.js' else 'window.soakFrame(renderer.info);')
        assert code.count(old)==1,(path,code.count(old))
        return route.fulfill(body=code.replace(old,new),content_type='text/javascript')
    ctype={'css':'text/css','html':'text/html','js':'text/javascript','mjs':'text/javascript','webp':'image/webp','png':'image/png','json':'application/json'}.get(path.suffix[1:],'application/octet-stream')
    if not path.is_file():return route.fulfill(status=404,body='not found')
    route.fulfill(path=path,content_type=ctype)
def save_report(): (out/'results.json').write_text(json.dumps(report,indent=2))
entry='?genesis' if os.getenv('GENESIS') else ''
def pick_up(page):
 if entry:
  page.locator('#pick').click()
  page.wait_for_selector('[data-phase=WRITING]')
with sync_playwright() as pw:
    # Headed mode preserves normal background scheduling; shell-headless evidence used Playwright defaults.
    background_defaults=['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'] if args.headed else None
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],headless=not args.headed,args=['--enable-unsafe-swiftshader'],ignore_default_args=background_defaults)
    report['browser']=b.version
    c=b.new_context(viewport={'width':1482,'height':687},reduced_motion='reduce',accept_downloads=True);page=c.new_page()
    page.add_init_script('('+INIT+')()');page.on('pageerror',lambda e:report['errors'].append(str(e)));page.on('response',lambda r:report['errors'].append(f'{r.status} {r.url}') if r.status>=400 else None);page.on('crash',lambda _:report['errors'].append('page crashed'))
    page.route('https://local.invalid/**',serve);page.goto('https://local.invalid/'+entry);pick_up(page);page.wait_for_function('!!window.soakWorld')
    paper=page.locator('section > canvas').first
    def draw(strokes):
        for line in strokes:
            if entry and strokes is standard:
                points=page.evaluate('line=>line.map(([x,y])=>soakProject(x,y))',line)
            else:
                box=paper.bounding_box();assert box
                points=[(box['x']+x*box['width'],box['y']+y*box['height']) for x,y,*_ in line]
            for i,point in enumerate(points):
                page.mouse.move(*point)
                if not i:page.mouse.down()
            page.mouse.up()
    draw(standard);page.locator('#raise').click();page.locator('#continue').click(timeout=60000);page.locator('section.overlay').wait_for();draw(water)
    page.wait_for_function("window.soakWorld.rain?.done && document.querySelector('h1').textContent.includes('water')",timeout=90000)
    if args.wood:
        page.locator('#continue').click(timeout=60000);page.wait_for_function("document.querySelector('h1').textContent.includes('木')",timeout=60000);draw(wood);page.get_by_text('View forest',exact=True).click();page.wait_for_timeout(3000)
    page.wait_for_function('document.querySelector("#model").width===960')
    report['renderer']=page.evaluate('''()=>{const gl=document.querySelector('#model').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}''')
    # The actual world and draw route over the five minutes. No fake timing.
    page.screenshot(path=out/'start.png');start=page.evaluate('()=>{soak.begin=performance.now();soak.bins=[];return soak.begin;}');report['startMs']=start
    wall=time.monotonic()
    def wait_until(s):
        rem=s-(time.monotonic()-wall)
        if rem>0:time.sleep(rem)
    def record(label):
        a=page.evaluate(SAMPLE);a['label']=label;report['samples'].append(a);save_report();print(label,a,flush=True)
    def drag_window():
        # Mature wood renders only while orbiting: compare identical 30-second gestures.
        box=page.locator('#model').bounding_box();x=box['x']+box['width']*.5;y=box['y']+box['height']*.5
        page.mouse.move(x,y);page.mouse.down();t=time.monotonic()
        while time.monotonic()-t<30:
            import math
            d=time.monotonic()-t;page.mouse.move(x+math.sin(d*.4)*box['width']*.18,y+math.sin(d*.2)*box['height']*.07);time.sleep(.012)
        page.mouse.up()
    record('start')
    if args.wood:drag_window()
    for sec in [30,150,270]:
        wait_until(sec);record(str(sec))
    if args.wood:drag_window()
    wait_until(300);record('end');report['wallElapsed']=time.monotonic()-wall
    bins=page.evaluate('soak.bins');bins=[0 if x is None else x for x in bins];bins=(bins+[0]*300)[:300]
    first,last=bins[:30],bins[270:300];m1,m2=median(first),median(last)
    report.update(bins=bins,firstMedian=m1,lastMedian=m2,dropPct=(m1-m2)/m1*100 if m1 else None,first30=first,last30=last)
    page.screenshot(path=out/'end.png');save_report();print('SOAK',m1,m2,report['dropPct'],report['wallElapsed'],flush=True)
    # Real tab switch; in shell headless both documents stay visible. Also freeze/resume
    # via Chromium lifecycle, explicitly separate from a native tab visibility test.
    before=page.evaluate(SAMPLE);q=c.new_page();q.bring_to_front();hidden=page.evaluate('document.visibilityState');time.sleep(15);page.bring_to_front()
    report['tabSwitch']={'observed':hidden,'after':page.evaluate('document.visibilityState'),'seconds':15};
    if hidden!='hidden':
        session=c.new_cdp_session(page);session.send('Page.setWebLifecycleState',{'state':'frozen'});time.sleep(15);session.send('Page.setWebLifecycleState',{'state':'active'});report['freezeFallbackSeconds']=15
    page.wait_for_function('document.visibilityState==="visible"');
    if not args.wood:page.wait_for_function(f'soakWorld.flow.tick>{before["tick"]}',timeout=90000)
    # Real pointer gesture and record if canvas can still render.
    old=page.evaluate('soak.all');m=page.locator('#model').bounding_box();page.mouse.move(m['x']+m['width']*.45,m['y']+m['height']*.45);page.mouse.down();page.mouse.move(m['x']+m['width']*.50,m['y']+m['height']*.49,steps=4);page.mouse.up();page.wait_for_function(f'soak.all>{old}',timeout=30000);report['afterResume']=page.evaluate(SAMPLE);report['visibilityEvents']=page.evaluate('soak.visibility');page.screenshot(path=out/'resumed.png')
    with page.expect_download(timeout=60000) as dl:page.locator('#save').click()
    dl.value.save_as(out/'saved.png');from PIL import Image
    with Image.open(out/'saved.png') as im:report['savedSize']=im.size;im.verify()
    page.locator('#picture button').click();page.locator('#rewrite').click();page.wait_for_function('soakWorld.flow===null && soakWorld.mountain.length===0 && soakWorld.water.length===0');after=page.evaluate('soak.all');page.wait_for_timeout(1000)
    report['rewrite']={'worldCleared':page.evaluate('soakWorld.flow===null && soakWorld.rain===null && (!soakWorld.seedlings || !soakWorld.seedlings.length)'), 'noFurtherFrames':page.evaluate('soak.all')==after,'inkCleared':paper.evaluate("c=>!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean)")};report['contextLost']=page.evaluate('soak.contextLost');page.screenshot(path=out/'rewritten.png')
    samples=report['samples'];budget_error=max(abs(x['budget']['rain']-sum(x['budget'][k] for k in ('remaining','outflow','absorbed'))) for x in samples)
    report['gates']={'duration':report['wallElapsed']>=300,'relativeFps':report['dropPct'] is not None and report['dropPct']<=10,'budgetError':budget_error,'waterFinite':all(x['invalid']==0 for x in samples),'woodStable':all(x['plants']==samples[0]['plants'] and x['tick']==samples[0]['tick'] and x['budget']==samples[0]['budget'] for x in samples) if args.wood else None,'nativeTabHiddenObserved':hidden=='hidden','resumeDraw':True,'rewrite':all(report['rewrite'].values()),'noErrors':not report['errors'] and report['contextLost']==0}
    save_report();print('FINAL',report['gates'],flush=True);b.close()
    g=report['gates'];assert g['duration'] and g['relativeFps'] and g['budgetError']<1e-10 and g['waterFinite'] and g['woodStable'] is not False and g['rewrite'] and g['noErrors'],g
