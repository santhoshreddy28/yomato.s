"""Smoke test: runs the app in demo mode and checks the main student, delivery and admin flows.
Usage:  npx vite --port 5173 &   then   python3 tests/smoke.py
Needs: pip install playwright && playwright install chromium   (set CHROME=/path/to/chrome to use a system browser)"""
import os, sys, json
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:5173')
fails, errs = [], []
def check(name, ok):
    print(('PASS ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

with sync_playwright() as p:
    kw = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}
    b = p.chromium.launch(args=['--no-sandbox'], **kw)
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '/?demo'); pg.wait_for_timeout(900)
    pg.fill('input[name=name]', 'Test Student'); pg.fill('input[name=phone]', '9999999999'); pg.fill('input[name=room]', '101')
    pg.click('button[type=submit]'); pg.wait_for_timeout(1800)
    if pg.locator('#xm-ad').count() == 0: pg.wait_for_timeout(1200)   # the Christmas offers card appears just after loading
    if pg.locator('#xm-ad').count(): pg.click('#xm-ad .xa-skip'); pg.wait_for_timeout(500)
    check('student sees menu after welcome form', pg.locator('.student-page').count() == 1)
    check('basket bar is shown for the live meal', pg.locator('#order-box').count() == 1)
    pg.click('.tabbar button >> nth=1'); pg.wait_for_timeout(500)
    check('My orders page opens', 'orders' in pg.inner_text('body').lower())
    st = b.new_page(viewport={'width': 390, 'height': 844}); st.on('pageerror', lambda e: errs.append(str(e)))
    st.goto(BASE + '/?staff&demo'); st.wait_for_timeout(900)
    st.fill('#s-user', 'delivery'); st.fill('#s-pass', 'delivery123'); st.click('button[type=submit]'); st.wait_for_timeout(1500)
    check('delivery portal opens', st.locator('.tabbar').count() == 1)
    ad = b.new_page(viewport={'width': 1280, 'height': 800}); ad.on('pageerror', lambda e: errs.append(str(e)))
    ad.goto(BASE + '/?staff&demo'); ad.wait_for_timeout(900)
    ad.fill('#s-user', 'admin'); ad.fill('#s-pass', 'admin123'); ad.click('button[type=submit]'); ad.wait_for_timeout(1500)
    check('admin dashboard opens', 'order pipeline' in ad.inner_text('body').lower())
    check('admin report button present', ad.locator('[data-action=export-report]').count() == 1)
    ad.click('[data-action=export-report]'); ad.wait_for_timeout(400)
    check('report button responds (toast)', ad.locator('.toast').count() == 1)
    check('no page errors', not errs)
    b.close()
print('\n'.join(errs))
sys.exit(1 if fails else 0)
