"""Check that blocking the scripted download still leaves a working manual PNG link."""
from pathlib import Path
import os, shutil
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME') or shutil.which('chromium'))
    page = browser.new_page()
    page.route('https://local.invalid/**', lambda route: route.fulfill(
        path=Path(route.request.url.split('invalid/')[1] or 'index.html'),
        content_type='text/html' if route.request.url.endswith('/') else 'text/javascript'))
    page.goto('https://local.invalid/')
    page.evaluate("""document.querySelector('#picture a').addEventListener('click', e => {
        if (!e.isTrusted) { e.preventDefault(); window.blocked = true; }
    })""")
    page.locator('#save').click()
    page.wait_for_function('window.blocked')
    assert page.locator('#picture img').is_visible()
    with page.expect_download() as download:
        page.locator('#picture a').click()
    data = download.value.path().read_bytes()
    with Image.open(BytesIO(data)) as png:
        assert png.format == 'PNG' and png.size == (1080, 1590)
        png.verify()
    page.keyboard.press('Escape')
    page.locator('#picture').wait_for(state='hidden')
    page.wait_for_function("!document.querySelector('#picture a').hasAttribute('href')")
    print(browser.version, download.value.suggested_filename, len(data))
    browser.close()
