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
        page.goto('http://127.0.0.1:8000/app.html')
        assert page.locator('article').count() == 3
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
        page.click('#configure')
        page.select_option('[name=timing]', 'Before move-in')
        page.click('text=Save changes')
        assert 'before move-in' in page.inner_text('#income')
        page.click('#add')
        page.click('#manual')
        page.select_option('[name=bath]', 'Private')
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
    for width, scheme in [(360,'dark'), (1280,'light')]:
        page = browser.new_page(viewport={'width':width,'height':800},color_scheme=scheme)
        page.set_default_timeout(4000)
        page.goto('http://127.0.0.1:8000/app.html')
        page.click('#matches')
        page.fill('[name=value]', '20')
        assert 'Parkside' in page.locator('dialog[open] li').first.inner_text()
        page.fill('dialog[open] [name=rent]', '0')
        assert 'No matches' in page.inner_text('dialog[open] [role=status]')
        page.click('dialog[open] button:text("Reset")')
        assert 'Cedar' in page.locator('dialog[open] li').first.inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth)")
        page.close()
        print('matches passed', width)

    page = browser.new_page(viewport={'width': 360, 'height': 740})
    page.set_default_timeout(4000)
    page.goto('http://127.0.0.1:8000/app.html')
    page.evaluate("""async () => {
        const {demo} = await import('./state.js')
        const homes = Array.from({length: 501}, (_,i) => ({
            ...demo.homes[0], name:'Room '+i, rent:900+i, bath:i%2?'Shared':'Private',
            minutes:i===500?10:42
        }))
        localStorage.setItem('waypoint-v1', JSON.stringify({...demo, homes}))
    }""")
    # Time synchronous event handling through layout, excluding automation latency.
    # Warm up once and use medians to tolerate occasional CI scheduling pauses.
    for width in (360, 1440):
        page.set_viewport_size({'width':width, 'height':740})
        page.reload()
        metrics = page.evaluate("""() => {
            const sort = document.querySelector('#sort')
            const samples = {save:[], sort:[]}
            // Count detached cards too. A slice after constructing every row would
            // pass the DOM size check while doing work for all 501 homes.
            let created = 0
            const create = document.createElement.bind(document)
            document.createElement = (tag, ...args) => {
                if (tag === 'article') created++
                return create(tag, ...args)
            }
            const measure = (key, action) => {
                created = 0
                const start = performance.now()
                action()
                document.body.offsetHeight
                samples[key].push(performance.now() - start)
                const cards = document.querySelector('#cards')
                if (created > 25 || cards.children.length !== 25 || cards.querySelectorAll('*').length > 850)
                    throw Error('Shortlist exceeded the page DOM budget')
            }
            for (let i = 0; i < 6; i++) {
                document.querySelector('#configure').click()
                document.querySelector('[name=rate]').value = 25 + i
                measure('save', () => document.querySelector('dialog form').requestSubmit())
                if (document.querySelector('dialog').open) throw Error('Plan did not save')
                sort.value = i % 2 ? 'cost' : 'minutes'
                measure('sort', () => sort.dispatchEvent(new Event('change')))
                if (document.querySelector('article h3').textContent !== (i % 2 ? 'Room 0' : 'Room 500'))
                    throw Error('Incorrect sort order')
            }
            delete document.createElement
            return samples
        }""")
        for action, samples in metrics.items():
            median = sorted(samples[1:])[2]
            print(f'{width}px {action} median {median:.1f} ms')

        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size({'width':360, 'height':740})
    page.reload()
    assert page.locator('article').count() == 25
    assert page.locator('details p').count() == 0
    page.locator('article summary').first.click()
    page.wait_for_selector('article details p')
    page.locator('article summary').first.click()
    page.locator('article summary').first.click()
    assert page.locator('article details p').count() == 1
    page.click('#next')
    assert page.locator('article h3').first.inner_text() == 'Room 25'
    page.locator('article button').first.press('Enter')
    page.fill('[name=rent]', '10000')
    page.get_by_text('Save changes').press('Enter')
    assert page.inner_text('#range') == '501–501 of 501'
    assert page.evaluate("document.activeElement.getAttribute('aria-label')") == 'Edit for Room 25'
    page.select_option('#sort', 'minutes')
    assert page.locator('article h3').first.inner_text() == 'Room 500'
    page.check('#filter')
    assert page.inner_text('#range') == '1–25 of 251'
    for _ in range(10):
        page.click('#next')
    assert page.locator('article').count() == 1 and page.is_disabled('#next')
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('article button').last.click()
    assert page.inner_text('#range') == '226–250 of 250'
    page.click('#previous')
    assert page.inner_text('#range') == '201–225 of 250'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.close()
    print('Large shortlist passed')
    page = browser.new_page()
    page.set_default_timeout(5000)
    page.goto('http://127.0.0.1:8000/app.html')
    page.click('#configure')
    page.fill('[name=rate]', '37')
    page.click('text=Save changes')
    original = page.evaluate("localStorage.getItem('waypoint-v1')")
    with page.expect_download() as download:
        page.click('#exportData')
    backup = download.value.path()
    messages = []
    def handle_dialog(dialog):
        messages.append(dialog.message)
        dialog.accept()
    page.on('dialog', handle_dialog)
    page.locator('#backup').set_input_files({'name':'bad.json', 'mimeType':'application/json', 'buffer':b'{}'})
    page.wait_for_function("document.querySelector('#backup').value === ''")
    page.click('#configure')
    assert messages and 'Invalid' in messages[-1]
    assert page.evaluate("localStorage.getItem('waypoint-v1')") == original
    page.fill('[name=rate]', '41')
    page.click('text=Save changes')
    page.locator('#backup').set_input_files(str(backup))
    page.wait_for_function("saved => localStorage.getItem('waypoint-v1') === saved", arg=original)
    page.reload()
    page.click('#configure')
    assert page.input_value('[name=rate]') == '37'
    page.close()
    print('Backup rejection and recovery passed')
    for width, scheme in [(360,'dark'), (1280,'light')]:
        page = browser.new_page(viewport={'width':width,'height':800},color_scheme=scheme)
        page.set_default_timeout(4000)
        page.goto('http://127.0.0.1:8000/app.html')
        before = page.evaluate('localStorage.getItem("waypoint-v1")')
        page.click('#scenario')
        page.fill('dialog[open] [name=rent]', '800')
        assert '+$410' in page.inner_text('dialog[open] [role=status]')
        page.fill('dialog[open] [name=hours]', '169')
        assert 'valid' in page.inner_text('dialog[open] [role=status]')
        page.click('.restore')
        assert page.input_value('dialog[open] [name=rent]') == '950'
        assert before == page.evaluate('localStorage.getItem("waypoint-v1")')
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth)")
        page.close()
        print('scenario passed', width)

    for width in (320, 390, 768, 1440):
        page = browser.new_page(viewport={'width':width, 'height':700}, has_touch=True,
                                color_scheme='dark' if width in (320,768) else 'light')
        page.set_default_timeout(4000)
        page.goto('http://127.0.0.1:8000/')
        page.get_by_role('link', name='Open Waypoint').first.tap()
        page.wait_for_selector("#tools #compare")
        assert page.locator('#tools button').count() == 3
        assert page.locator('.toolbar button').count() == 1
        for section in ('backups','overview','tools','housing'):
            page.locator('.sections a[href="#'+section+'"]').tap()
            assert page.url.endswith('#'+section)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        edit = page.locator('article .actions button').first
        bounds = edit.bounding_box()
        assert min(bounds['width'], bounds['height']) >= 44
        edit.press('Enter')
        page.keyboard.press('Escape')
        assert edit.evaluate('el => el === document.activeElement')
        edit.tap()
        assert page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth')
        if width <= 680:
            assert page.locator('.form-actions').evaluate('el => el.getBoundingClientRect().bottom <= innerHeight')
        page.fill('[name=rent]', '2200')
        page.get_by_text('Save changes').press('Enter')
        assert page.evaluate("document.activeElement.getAttribute('aria-label')") == 'Edit for Cedar House'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.close()
        print('Touch and focus passed', width)
    for width,scheme in ((360,'dark'),(1280,'light')):
        page = browser.new_page(viewport={'width':width,'height':760},color_scheme=scheme)
        page.set_default_timeout(5000)
        page.goto('http://127.0.0.1:8000/app.html')
        sent = []
        page.on('request',lambda r: sent.append(r.url) if r.url.startswith('http') else None)
        edit = page.locator('article button').first
        edit.press('Enter')
        picker = page.locator('#photos input')
        picker.set_input_files({'name':'broken.png','mimeType':'image/png','buffer':b'broken'})
        page.wait_for_selector('#photos :text("Photo not saved")')
        image = page.locator('#title').screenshot()
        fixture = {'name':'sample.png','mimeType':'image/png','buffer':image}
        picker.set_input_files(fixture)
        page.wait_for_selector('#photos img')
        assert page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth')
        page.get_by_text('Save changes').click()
        assert not sent, sent
        assert 'data:image' not in page.evaluate("localStorage.getItem('waypoint-v1')")
        page.reload()
        edit.click()
        page.wait_for_function('document.querySelector("#photos img")?.naturalWidth > 0')
        page.once('dialog',lambda d:d.accept())
        page.locator('#photos button').press('Enter')
        page.wait_for_selector('#photos img',state='detached')
        page.reload()
        edit.click()
        page.wait_for_selector('#photos :text("0 of 4 photos")')
        page.evaluate("Object.defineProperty(window,'indexedDB',{value:null})")
        picker.set_input_files(fixture)
        page.wait_for_selector('#photos :text("Photo not saved")')
        page.keyboard.press('Escape')
        page.close()
        print('Local photos passed',width)
    for width, scheme in [(360,'dark'), (1280,'light')]:
        page = browser.new_page(viewport={'width':width,'height':800},color_scheme=scheme)
        page.set_default_timeout(4000)
        page.goto('http://127.0.0.1:8000/app.html')
        page.click('article:first-child button:text("Edit")')
        page.select_option('[name=rating]', '4')
        page.fill('[name=review]', '<b>Quiet</b>')
        page.click('text=Save changes')
        page.reload()
        assert '4/5 · <b>Quiet</b>' in page.inner_text('article:first-child')
        page.click('article:first-child button:text("Edit")')
        assert page.input_value('[name=rating]') == '4'
        page.select_option('[name=rating]', 'Unrated')
        page.fill('[name=review]', '')
        page.click('text=Save changes')
        assert 'My rating' not in page.inner_text('article:first-child')
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth)")
        page.close()
        print('ratings passed', width)

    # Generate a synthetic screenshot without a fixture download or personal data.
    sample = browser.new_page(viewport={'width':850,'height':380})
    sample.set_content('<body style="font:42px/1.45 Arial;padding:24px">Maple Court<br>$1450/month<br>2 bedrooms<br>Private bathroom<br>Deposit: $500</body>')
    capture = {'name':'listing.png','mimeType':'image/png','buffer':sample.screenshot()}
    sample.close()
    for width,scheme in ((360,'dark'),(1280,'light')):
        page = browser.new_page(viewport={'width':width,'height':760},color_scheme=scheme)
        page.set_default_timeout(6000)
        requests = []
        page.context.on('request',lambda r: requests.append((r.method,r.url)))
        page.goto('http://127.0.0.1:8000/app.html')
        page.click('#add')
        assert not any('worker.min.js' in url or 'traineddata' in url for _,url in requests)
        scan = page.locator('#screenshot')
        scan.set_input_files({'name':'bad.jpg','mimeType':'image/jpeg','buffer':b'broken'})
        page.wait_for_selector('#notice:text("Could not read screenshot")')
        scan.set_input_files(capture)
        page.locator('#stopReading').press('Enter')
        assert 'cancelled' in page.inner_text('#notice')
        scan.set_input_files(capture)
        page.wait_for_selector('#notice:text("Unverified")',timeout=49000)
        assert page.input_value('[name=rent]') == '1450'
        assert page.input_value('[name=minutes]') == ''
        assert page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth')
        assert page.locator('article').count() == 3
        assert all(method == 'GET' and url.startswith('http://127.0.0.1:8000/') for method,url in requests), requests
        assert any(url.endswith('eng.traineddata') for _,url in requests)
        page.fill('[name=rent]', '1475')
        page.fill('#description','Maple Court\n$1450/month\nDeposit: $550')
        page.click('#extract')
        assert page.input_value('[name=rent]') == '1475'
        assert page.input_value('[name=deposit]') == '550'
        page.get_by_text('Save changes').click()
        page.reload()
        assert '1,475' in page.locator('article').last.inner_text()
        assert page.input_value('#description') == ''
        page.route('**/worker.min.js',lambda route:route.abort())
        page.click('#add')
        scan.set_input_files(capture)
        page.wait_for_selector('#notice:text("Could not read screenshot")')
        page.click('#manual')
        assert page.locator('[name=name]').is_editable()
        page.close()
        print('Local screenshot recognition passed',width)
    for width, scheme in [(360,'dark'), (1280,'light')]:
        page = browser.new_page(viewport={'width':width,'height':800},color_scheme=scheme)
        page.set_default_timeout(4000)
        page.goto('http://127.0.0.1:8000/app.html')
        page.click('#compare')
        slots = page.locator('.slots select')
        assert '$5,951' in page.inner_text('[role=table]')
        slots.nth(2).select_option('2')
        assert '$5,519' in page.inner_text('[role=table]')
        slots.nth(1).select_option('0')
        assert 'different' in page.inner_text('dialog[open] [role=status]')
        slots.nth(1).select_option('1')
        assert page.locator('[role=columnheader]').count() == 3
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth)")
        page.close()
        print('compare passed', width)

    for width,scheme in ((320,'light'),(390,'dark'),(1440,'light')):
        page = browser.new_page(viewport={'width':width,'height':760},color_scheme=scheme,has_touch=True)
        page.set_default_timeout(4000)
        page.goto('http://127.0.0.1:8000/')
        page.get_by_role('link',name='Open Waypoint').first.tap()
        page.wait_for_selector('article')
        requests = []
        page.on('request',lambda request: requests.append(request.url))
        opener = page.get_by_role('button',name='Cash flow for Juniper Lofts')
        opener.press('Enter')
        assert 'Shortfall before stipend' in page.inner_text('#warning')
        assert page.locator('.cash').evaluate('el=>el.scrollWidth<=el.clientWidth')
        page.click('#editor summary')
        page.select_option('#kind','deposit')
        page.locator('#entries input[type=number]').fill('400')
        assert page.is_disabled('#apply')
        page.click('#more')
        page.locator('#entries input[type=number]').last.fill('700')
        assert page.locator('.cash').evaluate('el=>el.scrollWidth<=el.clientWidth')
        page.click('#apply')
        assert 'date unknown' in page.inner_text('#warning')
        page.locator('#done').press('Enter')
        assert opener.evaluate('el=>el===document.activeElement')
        assert not requests, requests
        page.reload()
        opener.click()
        page.click('#editor summary')
        page.select_option('#kind','deposit')
        assert page.locator('#entries input[type=number]').count()==2
        page.locator('#entries input[type=date]').last.fill('2027-05-01')
        page.click('#apply')
        assert 'Partial' not in page.inner_text('#warning')
        assert 'May 1, 2027' in page.inner_text('#ledger')
        page.click('#editor summary')
        page.click('#reset')
        assert 'May 1, 2027' not in page.inner_text('#ledger')
        page.keyboard.press('Escape')
        page.close()
        print('Cash flow passed',width,scheme)
    browser.close()

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width in (390, 1280):
        for theme in ('light','dark'):
            page = browser.new_page(color_scheme=theme, viewport={'width':width,'height':850})
            page.set_default_timeout(2500)
            errors, external = [], []
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.on('request',lambda req:external.append(req.url) if req.url.startswith('https:') else None)
            page.goto('http://127.0.0.1:8000/app.html')
            page.click('#add')
            assert page.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth")
            page.fill('#pasteLink','javascript:alert(1)')
            page.click('#lookup')
            assert 'Could not' in page.inner_text('#notice')
            page.fill('#pasteLink','https://www.airbnb.com/rooms/123')
            page.click('#lookup')
            assert 'No direct feed' in page.inner_text('#notice')
            page.fill('#description','Birch House\n$1,200/month\n2 bedrooms 1 bath\nAmenities: Dishwasher\nAvailable July 2')
            page.click('#extract')
            assert page.input_value('[name=rent]')=='1200'
            assert page.input_value('[name=minutes]')==''
            assert page.locator('article').count()==3
            page.fill('[name=name]','Edited Birch')
            page.click('text=Save changes')
            page.reload()
            listing=page.locator('article').last
            assert 'Edited Birch' in listing.inner_text()
            assert 'Dishwasher' in listing.inner_text()
            assert 'Unknown' in listing.inner_text() and 'NaN' not in listing.inner_text()
            assert not external
            page.click('#add')
            page.route('https://data.cityofnewyork.us/**',lambda route:route.abort())
            page.fill('#pasteLink','https://housingconnect.nyc.gov/PublicWeb/details/3249')
            page.click('#lookup')
            page.get_by_text('Could not read',exact=False).wait_for()
            page.click('#cancel')
            assert not errors, errors
            print(theme,width,'import passed')
            page.close()
    browser.close()

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width, scheme in [(360, 'light'), (1440, 'dark')]:
        page = browser.new_page(color_scheme=scheme, viewport={'width': width, 'height': 850})
        page.goto('http://127.0.0.1:8000/')
        for path in ('index.html', 'app.html'):
            if path == 'app.html':
                page.get_by_role('link', name='Open Waypoint').first.click()
                page.wait_for_selector('article')
            assert 'Built by Bryce Biyeba' in page.inner_text('footer')
            assert page.get_by_role('link', name='@bbbiyeba').get_attribute('href') == 'https://github.com/bbbiyeba'
            license_link = page.get_by_role('link', name='MIT License')
            assert license_link.get_attribute('href') == 'LICENSE'
            license_link.press('Enter')
            page.wait_for_selector('#licenseText', timeout=4000)
            with open('LICENSE', encoding='utf8') as license_file:
                assert page.text_content('#licenseText') == license_file.read()
            assert page.evaluate('document.body.scrollWidth <= innerWidth')
            license_link.press('Enter')
            assert page.is_hidden('#licenseText')
        page.close()
        print('Footer passed', width, scheme)
    browser.close()

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width in (360, 390, 768, 1440):
        page = browser.new_page(color_scheme='dark', viewport={'width': width, 'height': 850})
        page.set_default_timeout(5000)
        page.goto('http://127.0.0.1:8000/')
        theme = page.get_by_role('combobox', name='Theme')

        def check_theme(choice, expected):
            assert theme.input_value() == choice
            color = 'rgb(23, 33, 42)' if expected == 'dark' else 'rgb(238, 241, 243)'
            page.wait_for_function('c => getComputedStyle(document.body).backgroundColor === c', arg=color)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if page.locator('picture').count():
                page.wait_for_function('suffix => document.querySelector("picture img").currentSrc.endsWith(suffix)',
                                       arg='-' + expected + '.png')

        check_theme('system', 'dark')
        page.wait_for_selector('#tradeoff')
        assert 'Cedar House' in page.inner_text('#winner')
        page.press('#hourValue','End')
        assert 'Parkside Flats' in page.inner_text('#winner')
        assert page.evaluate("localStorage.getItem('waypoint-v1')") is None
        theme.focus()
        theme.press('ArrowDown')
        assert theme.evaluate('el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"')
        check_theme('light', 'light')
        page.reload()
        check_theme('light', 'light')
        page.get_by_role('link', name='Open Waypoint').first.click()
        page.wait_for_selector('article')
        check_theme('light', 'light')
        page.emulate_media(color_scheme='light')
        theme.select_option('dark')
        page.reload()
        check_theme('dark', 'dark')
        page.locator('header .brand').click()
        check_theme('dark', 'dark')
        theme.select_option('system')
        check_theme('system', 'light')
        page.emulate_media(color_scheme='dark')
        check_theme('system', 'dark')
        page.reload()
        check_theme('system', 'dark')
        page.emulate_media(color_scheme='light')
        check_theme('system', 'light')
        page.close()
        print('Theme passed', width)
    browser.close()

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width, scheme in [(320,'dark'),(1280,'light')]:
        page = browser.new_page(viewport={'width':width,'height':800}, color_scheme=scheme)
        page.set_default_timeout(5000)
        page.goto('http://127.0.0.1:8000/app.html')
        page.click('#explore')
        page.click('#startPlan')
        page.keyboard.press('Escape')
        assert not page.evaluate("localStorage.getItem('waypoint-v1')")
        page.click('#startPlan')
        def fill(key,value):
            page.fill('.setup [name='+key+']',value)
        fill('city','Portland')
        fill('start','2027-06-07')
        fill('end','2027-05-07')
        page.click('text=Continue')
        assert not page.locator('.setup [name=end]').evaluate('el=>el.validity.valid')
        fill('end','2027-08-27')
        page.click('text=Continue')
        for key,value in dict(rate='25',hours='40',percent='78').items():
            fill(key,value)
        page.click('text=Continue')
        for key,value in dict(stipend='1800',cash='2400',daily='24').items():
            fill(key,value)
        page.select_option('.setup [name=timing]','First paycheck')
        page.click('text=Continue')
        page.select_option('.setup [name=priority]','minutes')
        page.click('text=Create plan')
        page.reload()
        page.wait_for_selector('#startPlan')
        assert page.input_value('#sort') == 'minutes'
        assert 'Portland' in page.inner_text('.welcome')
        assert '$11,160' in page.inner_text('#income')
        assert not page.locator('article').count()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.click('#add')
        page.click('#manual')
        page.fill('[name=name]','Synthetic home')
        page.click('text=Save changes')
        page.click('#startPlan')
        for _ in range(3):
            page.click('text=Continue')
        page.click('text=Update plan')
        page.reload()
        assert 'Synthetic home' in page.inner_text('article')
        print('Setup passed',width)
        page.close()
    browser.close()
