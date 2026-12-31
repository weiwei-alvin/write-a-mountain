"""Compare pen rendering using identical timestamped pointer samples on P0 and P1."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
out=Path('evidence/P1')
comparison=Image.new('RGB',(1440,720))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROME'])
    for i,root in enumerate((Path(sys.argv[1]),Path.cwd())):
        p=b.new_page(viewport={'width':1200,'height':1000})
        def serve(route):
            f=root/(route.request.url.split('invalid/')[1] or 'index.html')
            route.fulfill(path=f,content_type='text/html' if f.suffix=='.html' else 'text/javascript')
        p.route('https://local.invalid/**',serve)
        p.goto('https://local.invalid/')
        p.evaluate("""async()=>{
          const c=document.querySelector('canvas'),box=c.getBoundingClientRect();
          const lines=[[[.47,.15],[.505,.172],[.508,.24],[.49,.701]],
                       [[.228,.34],[.244,.38],[.235,.67],[.224,.76],[.27,.742],[.55,.714],[.763,.718]],
                       [[.765,.33],[.78,.37],[.76,.64],[.752,.779],[.732,.741]]];
          let t=0;
          c.setPointerCapture=()=>{};
          for (const line of lines) for (let j=0;j<line.length;j++){
            const [x,y]=line[j];
            const e=new PointerEvent(j===0?'pointerdown':j===line.length-1?'pointerup':'pointermove',
              {clientX:box.left+x*box.width,clientY:box.top+y*box.height,pointerId:2,button:0,buttons:1});
            t+=j===0?100:55;
            Object.defineProperty(e,'timeStamp',{value:t});
            c.dispatchEvent(e);
          }
          if((await import('./ink.js')).strokes.length!==3)throw Error('missing strokes');
        }""")
        im=Image.open(BytesIO(p.locator('section').screenshot()))
        comparison.paste(im,(720*i,0))
        p.close()
    b.close()
comparison.save(out/'writing.jpg',quality=96)
