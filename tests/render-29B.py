"""Build the idle sequence from the real 3D renderer in a separate browser."""
import os,json, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path.cwd()
def serve(route):
    path=(root/(route.request.url.split('invalid/')[1] or 'index.html')).resolve()
    assert path.is_relative_to(root)
    route.fulfill(path=path,content_type='text/html' if path.suffix=='.html' else 'text/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    import base64
    p=browser.new_page(reduced_motion='no-preference')
    p.route('https://local.invalid/**',serve)
    p.route('https://local.invalid/blank',lambda r:r.fulfill(body='<canvas></canvas>',content_type='text/html'))
    p.goto('https://local.invalid/blank')
    p.evaluate("""async()=>{
      const {example}=await import('./example.mjs');
      const {createView}=await import('./view.js');
      const canvas=document.querySelector('canvas');
      const view=createView(canvas);
      const atlas=document.createElement('canvas');
      const side=448;
      atlas.width=atlas.height=side*6;
      const ctx=atlas.getContext('2d');
      let now=0, next;
      performance.now=()=>now;
      window.requestAnimationFrame=fn=>{next=fn;return 1};
      view.show(example().raise(),()=>{});
      window.record=i=>{
        now=3000*i/35;
        if(i)next();
        ctx.drawImage(canvas,(i%6)*side,Math.floor(i/6)*side,side,side);
      };
      record(0);window.exportFrames=()=>[atlas,canvas].map(c=>c.toDataURL('image/webp',.84).split(',')[1]);
    }""")
    for i in range(1,36):
        p.evaluate('i=>{record(i);if(i===35)window.finished=exportFrames()}',i)
    for name,data in zip(['demo-frames.webp','demo-peaks.webp'],p.evaluate('finished')):
        (root/name).write_bytes(base64.b64decode(data))
    browser.close()
