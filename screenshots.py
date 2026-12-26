"""Capture the six product views in both schemes. Run with the README server up."""
import os
from playwright.sync_api import sync_playwright

URL = os.getenv("WAYPOINT_URL", "http://127.0.0.1:8000/").rstrip("/") + "/app.html"


def capture(browser, theme):
    page = browser.new_page(color_scheme=theme, viewport={"width": 1380, "height": 1120},
                            device_scale_factor=1.5, reduced_motion="reduce")
    page.goto(URL)
    page.locator("article").first.wait_for()

    def shot(name, selector):
        page.mouse.move(0, 0)
        page.locator(selector).first.screenshot(path=f"{name}-{theme}.png", animations="disabled")

    shot("overview", ".shortlist")
    page.click("#configure")
    page.locator("#title").click()
    shot("plan", "dialog")
    page.keyboard.press("Escape")
    page.set_viewport_size({"width": 808, "height": 1250})
    page.check("#filter")
    shot("shortlist", ".shortlist")
    page.click("#add")
    page.fill("#description", "Maple House\n$1,250/month\n2 bedrooms, 1.5 baths\nAmenities: Wi-Fi, dishwasher")
    page.click("#extract")
    shot("importer", "#importer")
    page.keyboard.press("Escape")
    page.uncheck("#filter")
    page.select_option("#sort", "minutes")
    shot("cash", "article")
    page.select_option("#sort", "cost")
    page.locator("summary").first.click()
    shot("commute", "article")
    page.set_viewport_size({"width": 390, "height": 1100})
    page.reload()
    page.locator("article").first.wait_for()
    shot("compact", "article")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for mode in ("light", "dark"):
            capture(browser, mode)
        browser.close()
