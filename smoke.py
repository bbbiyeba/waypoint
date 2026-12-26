"""Run against the local server with Python Playwright and Chromium."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width in (390, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 850})
        page.set_default_timeout(3000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto('http://127.0.0.1:8000/')
        assert page.locator('article').count() == 3
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
        page.click('#configure')
        page.select_option('[name=timing]', 'Before move-in')
        page.click('text=Save changes')
        assert 'before move-in' in page.inner_text('#income')
        page.click('#add')
        for field, value in dict(name='Test', url='https://example.org', rent=400,
                                 utilities=0, fee=0, deposit=200, mode='Bus', minutes=15,
                                 delay=5, walk=20, transfers=0, fare=2).items():
            page.fill(f'[name={field}]', str(value))
        page.click('text=Save changes')
        assert page.is_visible('dialog')
        page.fill('[name=walk]', '5')
        page.click('text=Save changes')
        page.reload()
        assert page.locator('h3').first.inner_text() == 'Test'
        page.check('#filter')
        assert page.locator('article').count() == 3
        page.select_option('#sort','minutes')
        assert page.locator('h3').first.inner_text() == 'Juniper Lofts'
        page.locator('article button').first.click()
        page.fill('[name=name]', 'Updated')
        page.click('text=Save changes')
        assert page.locator('h3').first.inner_text() == 'Updated'
        page.on('dialog', lambda dialog: dialog.accept())
        page.locator('text=Remove').first.click()
        assert page.locator('article').count() == 2
        assert not errors, errors
        print(width, 'passed')
        page.close()
    browser.close()
