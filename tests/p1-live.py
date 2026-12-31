from playwright.sync_api import sync_playwright
from pathlib import Path
import os
out=Path(os.environ.get('OUT_P1','evidence/P1'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':790},reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
 r=p.goto('http://127.0.0.1:8015/')
 paper=p.locator('section > canvas').first
 def stroke(*points):
  box=paper.bounding_box()
  for i,(x,y) in enumerate(points):
   p.mouse.move(box['x']+x*box['width'],box['y']+y*box['height'])
   if not i:p.mouse.down()
  p.mouse.up()
 stroke((.5,.12),(.5,.78))
 p.locator('section').screenshot(path=out/'writing.png')
 stroke((.23,.35),(.23,.78),(.77,.78))
 stroke((.77,.35),(.77,.81))
 p.locator('#continue').click(timeout=20000)
 p.locator('section.overlay').wait_for()
 stroke((.5,.13),(.5,.8),(.45,.75))
 stroke((.2,.4),(.4,.4),(.2,.7))
 stroke((.78,.28),(.55,.5))
 stroke((.56,.4),(.78,.72))
 p.wait_for_function("document.querySelector('h1').textContent.includes('water')",timeout=45000)
 p.locator('#continue').click(timeout=60000)
 p.wait_for_function("document.querySelector('h1').textContent.includes('木')")
 stroke((.19,.37),(.81,.37))
 stroke((.5,.13),(.5,.86))
 stroke((.5,.37),(.18,.76))
 stroke((.5,.37),(.82,.76))
 p.locator('section').screenshot(path=out/'live.png')
 p.get_by_text('View forest',exact=True).click()
 p.locator('section').screenshot(path=out/'orbit.png')
 assert paper.is_hidden()
 model=p.locator('#model')
 box=model.bounding_box()
 p.mouse.move(box['x']+200,box['y']+200)
 p.mouse.down()
 p.mouse.move(box['x']+235,box['y']+225)
 p.wait_for_function("document.querySelector('#model').width===480")
 p.locator('section').screenshot(path=out/'dragging.png')
 p.mouse.up()
 p.wait_for_function("document.querySelector('#model').width===960")
 p.locator('section').screenshot(path=out/'restored.png')
 p.get_by_text('Write more',exact=True).click()
 paper.wait_for()
 stroke((.31,.4),(.42,.55))
 p.get_by_text('View forest',exact=True).click()
 with p.expect_download() as download:
  p.locator('#save').click()
 download.value.save_as('/tmp/p1save.png')
 p.locator('#picture img').wait_for()
 p.locator('#picture button').click()
 p.locator('#rewrite').click()
 assert '山' in p.locator('h1').inner_text()
 assert paper.evaluate("c=>!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean)")
 # A drop at the lower edge leaves this upper patch dry.
 stroke((.5,.12),(.5,.78))
 p.locator('#raise').click()
 p.locator('#continue').click()
 p.locator('section.overlay').wait_for()
 stroke((.95,.99),(.96,.99))
 p.wait_for_function("document.querySelector('h1').textContent.includes('water')",timeout=60000)
 p.locator('#continue').click(timeout=60000)
 p.wait_for_function("document.querySelector('h1').textContent.includes('木')")
 stroke((.1,.12),(.3,.12))
 assert paper.evaluate("""c=>{
   const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let ink=0;
   for(let i=0;i<pixels.length;i+=4) if(pixels[i+3]>200){
     if(pixels[i]!==pixels[i+1] || pixels[i+1]!==pixels[i+2])return false;
     ink++;
   }
   return ink>1000;
 }""")
 p.locator('section').screenshot(path=out/'dry.png')
 assert p.locator('#continue').is_hidden()
 assert not errors,errors
 print(b.version,r.status,errors)
 b.close()
