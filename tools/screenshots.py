from playwright.sync_api import sync_playwright
from qcw_shot import FONT_CHECK, OUT, open_page, serve

URL = serve()


def open_at(b, path, **ctx):
    probe = 'Design of Experiments' if path.startswith('en/') else '実験計画法'
    pg = open_page(b, URL + path, probe, '0.12', **ctx)
    pg.on('dialog', lambda d: d.accept())
    pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_load_state('networkidle')
    ok = pg.evaluate(FONT_CHECK, [probe, '0.12'])
    assert all(ok), f'フォント未読込: {ok}'
    return pg


def shoot(page, selector, path, height):
    page.add_style_tag(content='header.top{position:static!important}.wrap,.top-in{max-width:1280px!important}')
    page.mouse.move(0, 0)
    page.evaluate('document.fonts.ready')
    y = page.locator(selector).bounding_box()['y'] + page.evaluate('scrollY')
    page.screenshot(path=str(path), full_page=True, clip={'x': 0, 'y': y - 10, 'width': 1280, 'height': height})

with sync_playwright() as p:
    b = p.chromium.launch()
    OUT.mkdir(parents=True, exist_ok=True)
    for path, prefix in [('index.html', ''), ('en/index.html', 'en-')]:
        pg = open_at(b, path)
        pg.click('nav.tabs button[data-tab=analysis]')
        pg.click('#sampleTaguchi'); pg.wait_for_timeout(1200)
        pg.click('#themeBtn'); pg.click('#themeBtn'); pg.click('#themeBtn')
        pg.evaluate("document.querySelector('#toast').hidden = true")
        shoot(pg, '#out', OUT / f'{prefix}result.png', 1150)
        pg.click('nav.tabs button[data-tab=plan]'); pg.wait_for_timeout(500)
        shoot(pg, '#facSec', OUT / f'{prefix}plan.png', 900)
    b.close()
print('docs/screenshots/ に保存しました（英語版は en-*.png）')
