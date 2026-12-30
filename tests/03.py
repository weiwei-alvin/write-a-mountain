"""Replay the fixed timed strokes through Raise and verify the real WebGL skyline."""
import csv
import json
import shutil
import sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

url, directory = sys.argv[1:]
out = Path(directory)
cases = json.loads(Path(__file__).with_suffix('.json').read_text())
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':1280,'height':1000},reduced_motion='reduce')
    page.on('pageerror',lambda exc: errors.append(str(exc)))
    page.goto(url)
    report = {'browser':browser.version,'url':url}
    for name, strokes in {'blank':[], **cases}.items():
        page.evaluate("""async paths=>{
          const {strokes}=await import('./ink.js');
          strokes.push(...paths.map(s=>s.map(([x,y,t])=>({x,y,t}))));
        }""",strokes)
        page.locator('#raise').click()
        model = page.locator('#model')
        model.wait_for(state='visible',timeout=10000)
        rect = model.bounding_box()
        assert rect['width']==720
        x,y = rect['x']+360,rect['y']+180
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x,y+320)  # 80 degrees down from the overhead view
        page.mouse.up()
        path = out/(name+'.png')
        model.screenshot(path=path)
        page.locator('#rewrite').click()
        image = Image.open(path).convert('RGB')
        skyline = [next(row for row in range(720) if image.getpixel((col,row))[2]<241)
                   for col in range(720)]
        if name=='blank':
            base = skyline
            continue
        with (out/(name+'.csv')).open() as file:
            profile = list(csv.DictReader(file))
        delta = []
        for i, sample in enumerate(profile):
            col = min(719,round(i*720/255))
            predicted = float(sample['height_above_base'])*720/2.6
            delta.append(abs(base[col]-skyline[col]-predicted))
        report[name] = dict(maxPixelError=max(delta),meanPixelError=sum(delta)/len(delta))
        print(name,report[name],flush=True)
        assert max(delta)<10
    assert not errors,errors
    (out/'browser.json').write_text(json.dumps(report,indent=2))
    browser.close()
