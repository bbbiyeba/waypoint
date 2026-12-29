"""Record the site scenes of the demo video from the real app.

    pip install playwright==1.56.0
    python demo/record.py            # every scene
    python demo/record.py 6 8        # only these storyboard scenes

Set CHROMIUM_PATH to use an existing Chromium. ffmpeg must be on PATH.
Clips are written to demo/out/site/. The app files are served as they are:
the cursor and click ring exist only in the recording browser.
"""
import base64
import functools
import http.server
import os
import re
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'demo/out/site'
FPS = 30
WIDTH, HEIGHT = 1920, 1080
# The page is laid out at 1440 x 810 and rendered at 4/3, giving 1080p frames
# with text large enough to read.
VIEW_W, VIEW_H = 1440, 810
TAIL = 0.5  # Spare time after each planned length, trimmed in the edit.

# Everything below is invented. Fields the storyboard types on camera are left
# at the app's sample values here and are entered during scene 3.
PLAN_OFF_CAMERA = {'percent': '78', 'cash': '2400', 'daily': '22'}
FIELDS = ['rent', 'utilities', 'fee', 'deposit', 'bath', 'mode', 'minutes', 'delay', 'walk', 'transfers', 'fare']
LISTINGS = {name: dict(zip(FIELDS, values)) for name, values in {
    'Maple Court Room': ['780', '60', '250', '1560', 'Shared', 'Bus', '48', '10', '8', '1', '5'],
    'Linden Street Flat': ['1060', '60', '60', '500', 'Private', 'Rail', '24', '6', '7', '0', '5'],
    'Harbor Row Studio': ['1420', '70', '100', '700', 'Private', 'Walk', '12', '3', '12', '0', '0'],
}.items()}

CURSOR = r"""
(() => {
  if (window.__demoCursor) return
  window.__demoCursor = true
  const layer = document.createElement('div')
  layer.popover = 'manual'
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;' +
    'margin:0;padding:0;border:0;background:none;overflow:hidden;pointer-events:none'
  layer.innerHTML = `
    <i style="position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
      border:2px solid #333;background:rgb(0 0 0 / .12);opacity:0"></i>
    <svg width="24" height="30" viewBox="0 0 24 30" style="position:absolute;left:0;top:0;overflow:visible">
      <path d="M2 2v21l5.2-4.9 3.6 8.4 3.9-1.7-3.6-8.2h7.2z" fill="#111" stroke="#fff"
        stroke-width="1.8" stroke-linejoin="round"/></svg>`
  const [ring, arrow] = layer.children
  const place = (x, y) => {
    arrow.style.transform = `translate(${x - 2}px,${y - 2}px)`
    ring.style.left = x + 'px'
    ring.style.top = y + 'px'
  }
  window.__demoPulse = () => ring.animate(
    [{opacity: 1, transform: 'scale(.55)'}, {opacity: 0, transform: 'scale(1.25)'}],
    {duration: 380, easing: 'ease-out'})
  // Modal dialogs join the top layer, so rejoin it after each one opens.
  const raise = () => {
    if (layer.matches(':popover-open')) layer.hidePopover()
    layer.showPopover()
  }
  const start = () => {
    document.documentElement.append(layer)
    const at = JSON.parse(sessionStorage.getItem('demo-cursor') || '[720,520]')
    place(...at)
    raise()
    new MutationObserver(records => {
      if (records.some(r => r.target.nodeName === 'DIALOG' && r.target.open)) raise()
    }).observe(document.documentElement, {subtree: true, attributeFilter: ['open']})
    addEventListener('mousemove', e => {
      place(e.clientX, e.clientY)
      sessionStorage.setItem('demo-cursor', JSON.stringify([e.clientX, e.clientY]))
    }, true)
    addEventListener('mousedown', () => window.__demoPulse(), true)
  }
  if (document.documentElement && document.body) start()
  else addEventListener('DOMContentLoaded', start)
})()
"""


# Encoding waits until filming ends so it cannot slow the recording.
FINISHED = []


class Take:
    """One clip: real-time browser frames, resampled to a constant 30 fps."""

    def __init__(self, page):
        self.page = page
        self.cdp = page.context.new_cdp_session(page)
        self.cdp.on('Page.screencastFrame', self._frame)
        self.frames, self.shots, self.began = [], [], None

    def _frame(self, event):
        self.frames.append((event['metadata']['timestamp'], base64.b64decode(event['data'])))
        self.cdp.send('Page.screencastFrameAck', {'sessionId': event['sessionId']})

    def roll(self):
        self.page.wait_for_timeout(420)  # Let any off-camera click ring fade.
        self.frames = []
        self.cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 96, 'everyNthFrame': 1})
        while not self.frames:
            self.page.wait_for_timeout(5)
        self.began = time.time()

    def cut(self):
        """Stop filming. Rolling again makes a plain cut inside the clip."""
        ended = time.time()
        self.page.wait_for_timeout(60)
        self.cdp.send('Page.stopScreencast')
        self.shots.append((self.began, ended, self.frames))
        self.began = None

    def clock(self):
        done = sum(end - start for start, end, _ in self.shots)
        return done + (time.time() - self.began if self.began else 0)

    def until(self, second):
        left = second - self.clock()
        if left < 0:
            print(f'    note: {-left:.2f}s behind the {second:.2f}s mark')
        else:
            self.page.wait_for_timeout(left * 1000)

    def save(self, name, planned):
        self.name, self.planned = name, planned
        FINISHED.append(self)

    def encode(self):
        name, planned = self.name, self.planned
        OUT.mkdir(parents=True, exist_ok=True)
        path = OUT / name
        encoder = subprocess.Popen(
            ['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS),
             '-i', '-', '-vf', f'crop={WIDTH}:{HEIGHT}:0:0,scale=in_range=pc:out_range=tv:'
             'in_color_matrix=bt601:out_color_matrix=bt709:flags=bicubic+accurate_rnd+full_chroma_int,'
             'format=yuv420p',
             '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-threads', '2', '-colorspace', 'bt709',
             '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', str(path)],
            stdin=subprocess.PIPE)
        count = unique = 0
        for start, end, frames in self.shots:
            at, last = 0, -1
            for n in range(round((end - start) * FPS)):
                while at + 1 < len(frames) and frames[at + 1][0] <= start + n / FPS:
                    at += 1
                encoder.stdin.write(frames[at][1])
                count += 1
                unique += at != last
                last = at
        encoder.stdin.close()
        if encoder.wait():
            raise SystemExit('ffmpeg failed for ' + name)
        length = count / FPS
        print(f'  {name}: {length:.2f}s (planned {planned:.2f}s), {unique} distinct frames')
        if length < planned:
            raise SystemExit(name + ' is shorter than its planned length')


class Hand:
    """Mouse and keyboard at a human pace."""

    def __init__(self, page):
        self.page = page
        self.x, self.y = 720, 520

    def pause(self, seconds):
        self.page.wait_for_timeout(seconds * 1000)

    def glide(self, x, y, seconds=0.35):
        x0, y0, start = self.x, self.y, time.time()
        while True:
            t = min(1, (time.time() - start) / seconds)
            ease = t * t * (3 - 2 * t)
            self.page.mouse.move(x0 + (x - x0) * ease, y0 + (y - y0) * ease)
            if t == 1:
                break
            self.page.wait_for_timeout(8)
        self.x, self.y = x, y

    def to(self, target, seconds=0.35, dx=0.5, dy=0.5):
        locator = self.page.locator(target) if isinstance(target, str) else target
        box = locator.bounding_box()
        self.glide(box['x'] + box['width'] * dx, box['y'] + box['height'] * dy, seconds)
        return locator

    def click(self, target, seconds=0.35, dx=0.5, dy=0.5):
        self.to(target, seconds, dx, dy)
        self.page.mouse.down()
        self.pause(0.05)
        self.page.mouse.up()

    def choose(self, target, option, seconds=0.35):
        # The native popup is drawn by the system and never reaches the page's
        # frames, so show the click ring and let the control change in place.
        locator = self.to(target, seconds)
        self.page.evaluate('window.__demoPulse()')
        self.pause(0.18)
        locator.select_option(option)

    def type(self, text, gap=0.075):
        for character in text:
            self.page.keyboard.type(character)
            self.pause(gap)

    def tab(self, times=1):
        for _ in range(times):
            self.page.keyboard.press('Tab')
        self.pause(0.08)

    def scroll(self, distance, seconds=0.35):
        start, done = time.time(), 0
        while done != distance:
            t = min(1, (time.time() - start) / seconds)
            goal = round(distance * t * t * (3 - 2 * t))
            if goal != done:
                self.page.mouse.wheel(0, goal - done)
                done = goal
            self.page.wait_for_timeout(8)


def check(page, selector, *expected):
    """Stop rather than film a number the storyboard does not describe."""
    text = re.sub(r'\s+', ' ', page.inner_text(selector))
    missing = [value for value in expected if value not in text]
    if missing:
        raise SystemExit(f'Expected {missing} in {selector}, found: {text}')


def row(page, name):
    return page.locator('article').filter(has=page.get_by_role('heading', name=name))


def prepare(page, url):
    """Off camera: empty the sample shortlist and preset the unfilmed plan fields."""
    page.goto(url + 'app.html')
    while page.locator('article').count():
        page.locator('article .actions button:last-child').first.click()
    page.click('#configure')
    for name, value in PLAN_OFF_CAMERA.items():
        page.fill(f'#fields [name={name}]', value)
    page.select_option('#fields [name=timing]', 'Before move-in')
    page.click('.form-actions button:last-child')


def open_form(page, name):
    """Off camera: open the app's manual form. Its import panel names real services."""
    page.click('#manual')
    page.fill('#fields [name=name]', name)


def fill_listing(page, name):
    """Off camera: the same entry as the filmed listing, up to pressing Enter."""
    page.click('#add')
    open_form(page, name)
    for key, value in LISTINGS[name].items():
        field = page.locator(f'#fields [name={key}]')
        field.select_option(value) if key == 'bath' else field.fill(value)
    page.focus('#fields [name=fare]')
    page.evaluate("document.querySelector('dialog').scrollTop = 0")


def frame_shortlist(page):
    """Off camera: bring the shortlist up, keeping the author credit out of frame."""
    page.evaluate("""() => {
        const top = selector => document.querySelector(selector).getBoundingClientRect().top + scrollY
        scrollTo(0, Math.min(top('.toolbar') - 16, top('.credits') - innerHeight))
    }""")


def scene3(page, hand, url):
    """Open Waypoint and enter the internship."""
    page.goto(url)
    hand.glide(800, 470, 0.1)
    take = Take(page)
    take.roll()
    hand.pause(0.25)
    hand.click('.hero .cta', 0.35)
    page.wait_for_url('**/app.html')
    page.wait_for_function("document.querySelector('#headline').textContent")
    hand.pause(0.25)
    hand.click('#configure', 0.4)
    hand.pause(0.15)
    hand.type('06142027', 0.06)
    hand.tab(2)  # Past the calendar button.
    hand.type('08272027', 0.06)
    hand.tab(2)
    hand.type('30')
    hand.tab()
    hand.type('35')
    hand.tab(2)  # Past take-home percentage.
    hand.type('1500')
    hand.pause(0.1)
    hand.click('.form-actions button:last-child', 0.3)
    check(page, '.overview', 'Jun 14, 2027 – Aug 27, 2027', '$11,550', '$9,009', '$1,500', '$10,509')
    hand.glide(1290, 330, 0.4)
    take.until(5.5 + TAIL)
    take.cut()
    take.save('03-internship.mp4', 5.5)


def scene4(page, hand, url):
    """Add three listings and see them side by side."""
    hand.glide(1190, 380, 0.1)
    take = Take(page)
    take.roll()
    hand.pause(0.1)
    hand.to('#add', 0.3)
    page.mouse.down()
    hand.pause(0.2)
    take.cut()
    page.mouse.up()
    open_form(page, 'Maple Court Room')
    hand.glide(1085, 640, 0.05)
    page.focus('#fields [name=url]')
    take.roll()
    hand.pause(0.2)
    for key, value in LISTINGS['Maple Court Room'].items():
        hand.tab()
        # One letter picks a bathroom option, as it does for anyone on a keyboard.
        hand.type(value[0] if key == 'bath' else value, 0.065)
    hand.pause(0.15)
    page.keyboard.press('Enter')
    check(page, '#cards', 'Maple Court Room', '$1,250', '$6,234')
    hand.pause(0.5)
    take.cut()
    for name in ('Linden Street Flat', 'Harbor Row Studio'):
        frame_shortlist(page)
        fill_listing(page, name)
        hand.glide(1085, 745, 0.05)
        take.roll()
        hand.pause(0.55)
        page.keyboard.press('Enter')
        if name != 'Harbor Row Studio':
            hand.pause(0.5)
            take.cut()
    hand.pause(0.3)
    hand.scroll(round(page.locator('.toolbar').bounding_box()['y']) - 16, 0.4)
    check(page, '#cards', '$1,250', '$2,220', '$1,610', '$6,234', '$5,724', '$5,034')
    take.until(7 + TAIL)
    take.cut()
    take.save('04-listings.mp4', 7)


def scene6(page, hand, url):
    """What if the stipend arrives with the first paycheck?"""
    timing, listing, result = 'dialog[open] [name=timing]', 'dialog[open] select >> nth=0', 'dialog[open] [role=status]'
    hand.glide(1000, 300, 0.1)
    take = Take(page)
    take.roll()
    hand.pause(0.2)
    hand.click('#scenario', 0.35)
    hand.pause(0.45)
    hand.choose(timing, 'First paycheck', 0.45)
    check(page, result, 'Move-in cash · $1,250 → -$250 (-$1,500) · Shortfall')
    hand.to(result, 0.4, dx=0.62, dy=0.42)
    take.until(3.3)
    hand.choose(listing, 'Linden Street Flat', 0.4)
    hand.pause(0.25)
    hand.choose(timing, 'First paycheck', 0.4)
    check(page, result, 'Move-in cash · $2,220 → $720 (-$1,500)')
    hand.to(result, 0.4, dx=0.62, dy=0.42)
    take.until(6.5 + TAIL)
    take.cut()
    take.save('06-what-if.mp4', 6.5)
    page.keyboard.press('Escape')


def scene8(page, hand, url):
    """Hold on the chosen listing, then the product name."""
    # Off camera: save the later stipend so the shortlist agrees with scene 6.
    page.click('#configure')
    page.select_option('#fields [name=timing]', 'First paycheck')
    page.click('.form-actions button:last-child')
    page.select_option('#sort', 'move')
    check(page, '#cards article:first-child', 'Linden Street Flat', '$720', '$5,724')
    check(page, '#cards', '-$250', 'Shortfall', '$110')
    frame_shortlist(page)
    hand.glide(900, 470, 0.1)
    take = Take(page)
    take.roll()
    target = row(page, 'Linden Street Flat').locator('.move')
    hand.to(target, 0.4, dx=0.45, dy=0.75)
    take.until(1.5)
    take.cut()
    page.goto(url)
    hand.glide(1180, 640, 0.05)
    take.roll()
    take.until(3 + TAIL)
    take.cut()
    take.save('08-final.mp4', 3)


SCENES = {3: scene3, 4: scene4, 6: scene6, 8: scene8}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    wanted = {int(value) for value in sys.argv[1:]} or set(SCENES)
    if wanted - set(SCENES):
        raise SystemExit('Site scenes are ' + ', '.join(map(str, SCENES)))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as api:
        # Extra window height covers the browser's own bars; frames are cropped to 1080p.
        browser = api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=[
            f'--force-device-scale-factor={4 / 3}', f'--window-size={VIEW_W},{VIEW_H + 90}', '--hide-scrollbars'])
        context = browser.new_context(no_viewport=True, color_scheme='light')
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept())
        prepare(page, url)
        page.add_init_script(CURSOR)
        width, height = page.evaluate('[innerWidth, innerHeight]')
        if width * 4 / 3 < WIDTH - 1 or height * 4 / 3 < HEIGHT - 1:
            raise SystemExit(f'Window is only {width} x {height}')
        hand = Hand(page)
        # Later scenes need the state left by earlier ones, so play them all.
        for number, scene in SCENES.items():
            if number > max(wanted):
                break
            print(f'Scene {number}')
            scene(page, hand, url)
        if errors:
            raise SystemExit('Page errors: ' + '; '.join(errors))
        browser.close()
    server.shutdown()
    with ThreadPoolExecutor() as pool:
        list(pool.map(Take.encode, FINISHED))


if __name__ == '__main__':
    main()
