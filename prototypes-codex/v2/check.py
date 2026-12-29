"""Run with Python Playwright and Chromium. All pages open directly from disk."""

from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
errors = []


def open_page(w, h=900, name="index.html"):
    p = browser.new_page(
        viewport={"width": w, "height": h}, has_touch=w <= 740, reduced_motion="reduce"
    )
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(3500)
    p.goto((root / name).resolve().as_uri())
    return p


def layout(p):
    p.evaluate("arrange()")
    assert p.evaluate(
        "document.documentElement.scrollWidth<=innerWidth"
    ), p.viewport_size
    assert p.evaluate(
        """()=> {
      const rect=desk.getBoundingClientRect();
      return [...document.querySelectorAll('.piece')].every(el=>{
        const r=el.getBoundingClientRect();
        return r.left>=rect.left-1&&r.top>=rect.top-1&&r.right<=rect.right+1&&r.bottom<=rect.bottom+1;
      })
    }"""
    ), p.viewport_size


def walkthrough(w):
    p = open_page(w)
    click = p.click
    assert p.locator(".row").count() == 12
    click("[data-open=monitor]")
    assert p.locator(".piece").count() == 1
    click("#details [data-toggle=monitor]")
    assert p.locator(".piece").count() == 4
    click("#catalog [data-toggle=monitor]")
    piece = p.locator("[data-piece=weather]")
    piece.focus()
    x = piece.bounding_box()["x"]
    p.keyboard.press("ArrowLeft")
    assert piece.bounding_box()["x"] < x
    p.keyboard.press("Home")
    assert abs(piece.bounding_box()["x"] - x) < 1
    piece.scroll_into_view_if_needed()
    box = piece.bounding_box()
    p.mouse.move(x + 25, box["y"] + 25)
    p.mouse.down()
    p.mouse.move(x - 30, box["y"] + 40, steps=4)
    p.mouse.up()
    moved = piece.bounding_box()["x"]
    assert moved < x - 40
    click("[data-solo]")
    assert p.locator(".piece").count() == 1
    click("#back")
    assert abs(piece.bounding_box()["x"] - moved) < 2
    click("#reset")
    assert abs(piece.bounding_box()["x"] - x) < 2
    click("#expand")
    layout(p)
    p.keyboard.press("Escape")
    assert not p.locator(".full").count()
    click("#walls")
    click("[data-wall=s2]")
    assert p.locator("#desk.s2").count()
    click("#walls")
    p.set_input_files(
        "#file", dict(name="bad.png", mimeType="image/png", buffer=b"bad")
    )
    p.wait_for_selector("#problem")
    p.set_input_files("#file", str(root / "coast.png"))
    p.wait_for_selector("#picker", state="hidden")
    assert "blob:" in p.get_attribute("#desk", "style")
    click("#walls")
    click("[data-wall=coast]")
    p.keyboard.press("Control+k")
    p.keyboard.type("LOL")
    assert p.locator(".row").count() == 1
    p.keyboard.press("Enter")
    assert "lockfile" in p.inner_text("#details")
    click("[data-save]")
    p.reload()
    click("[data-tab=saved]")
    assert "峡谷" in p.inner_text("#details")
    click("[data-save]")
    assert not p.is_visible("#workspace")
    click("[data-empty]")
    p.select_option("#category", "time")
    assert p.locator(".row").count() == 3
    p.select_option("#order", index=3)
    assert p.locator(".open").first.get_attribute("data-open") == "timer"
    click("[data-tab=community]")
    assert "未审核" in p.inner_text("#catalog")
    assert not p.locator('[data-toggle], [href^="aidle:"]').count()
    click("[data-save]")
    click("[data-tab=saved]")
    assert not p.locator("[data-toggle]").count()
    click("[data-tab=market]")
    assert p.locator(".piece").count() == 3
    click("#theme")
    assert p.locator("html.dark").count()
    p.close()


def compare(w):
    p = open_page(w, name="../compare.html")
    a, b = p.frames[1:]
    a.fill("input[type=search]", "LOL")
    b.click("[data-open=monitor]")
    for mode in ["first", "second", "both"]:
        p.click("[data-show=" + mode + "]")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert a.locator("article").count() == 1
    assert b.locator("[data-piece=monitor]").count() == 1
    p.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for w in [320, 390, 600, 740, 768, 980, 1024, 1280, 1440]:
        page = open_page(w)
        layout(page)
        page.evaluate(
            "state.placed=catalogue.filter(it=>!it.community).map(it=>it.key);render()"
        )
        layout(page)
        page.evaluate("find('weather').name='中文名称与LongName'.repeat(8);render()")
        layout(page)
        page.close()
    for w in [390, 1440]:
        walkthrough(w)
        compare(w)
    browser.close()
assert not errors, errors
print("Layout, studio and comparison checks passed.")
