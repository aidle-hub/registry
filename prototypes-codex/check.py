"""Optional browser QA for the offline prototype. Requires Python Playwright and Chromium."""

from pathlib import Path
from playwright.sync_api import sync_playwright


def openmarket(w, h, touch):
    page = browser.new_page(
        viewport=dict(width=w, height=h), has_touch=touch, reduced_motion="reduce"
    )
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)
    page.goto((path / "index.html").as_uri())
    return page


def walkthrough(w):
    page = openmarket(w, 900, w < 700)
    tap = page.click
    assert page.locator("article").count() == 12
    tap(".intro .save")
    page.reload()
    assert page.locator(".intro .save").get_attribute("aria-pressed") == "true"
    tap('[data-step="1"]')
    assert page.inner_text(".intro h2") == "时间与轻清单"
    tap('[data-step="-1"]')
    tap("[data-filter=time]")
    assert page.locator("article").count() == 3
    tap("[data-filter=all]")
    for keyword in ["A股", "LOL", "GPU", "番茄钟"]:
        page.fill("input[type=search]", keyword)
        assert page.locator("article").count() == 1, keyword
    page.keyboard.press("Control+k")
    page.keyboard.type("com.aidle.rift-quickchat")
    assert page.locator("article").count() == 1
    page.keyboard.press("Enter")
    assert page.locator("dialog").is_visible()
    assert "lockfile" in page.inner_text("dialog")
    page.keyboard.press("Escape")
    page.fill("input[type=search]", "no-example")
    tap("[data-reset]")
    tap("[data-tab=community]")
    assert page.locator("article").count() == 3
    tap("article .open")
    assert "无法安装" in page.inner_text("dialog")
    assert not page.locator("dialog a").count()
    tap("[data-close]")
    tap("[data-tab=saved]")
    assert page.locator("article").count() == 1
    tap(".open")
    tap('[data-scene="2"]')
    assert page.locator(".stage.s2").count() == 1
    page.focus(".movable")
    before = page.locator(".movable").bounding_box()
    page.keyboard.press("ArrowLeft")
    assert page.locator(".movable").bounding_box()["x"] < before["x"]
    tap("[data-center]")
    assert abs(page.locator(".movable").bounding_box()["x"] - before["x"]) < 1
    page.mouse.move(before["x"] + 40, before["y"] + 40)
    page.mouse.down()
    page.mouse.move(60, 150)
    page.mouse.up()
    assert page.locator(".movable").bounding_box()["x"] < before["x"]
    page.set_input_files(
        "#file", dict(name="bad.png", mimeType="image/png", buffer=b"bad")
    )
    page.wait_for_selector(".file-status")
    page.set_input_files("#file", str(path / "assets/alpine.png"))
    page.wait_for_selector("#choose-file[aria-pressed=true]")
    page.keyboard.press("Escape")
    tap(".open")
    assert "blob:" in page.locator(".stage").get_attribute("style")
    tap('[data-scene="0"]')

    tap("dialog .save")
    tap("[data-close]")
    assert page.locator("article").count() == 0
    tap("[data-reset]")
    tap("#theme")
    assert page.locator("html.light").count() == 1
    page.select_option("select", index=3)
    assert page.inner_text("article:first-child h3") == "实时网速"
    print(w, "flow passed")
    page.close()


def layout(w):
    page = openmarket(w, 880, w < 700)
    for step in range(3):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        assert page.evaluate(
            """() => [...document.querySelectorAll('.cover, #feature')].every(parent => {
            const outer=parent.getBoundingClientRect();
            const inner=parent.querySelector('.sample, .showcase').getBoundingClientRect();
            return inner.left >= outer.left && inner.right <= outer.right &&
                   inner.top >= outer.top && inner.bottom <= outer.bottom;
        })"""
        ), (w, step)
        page.click('[data-step="1"]')
    page.click("#theme")
    page.click(".intro .primary")
    assert page.locator("dialog").evaluate("d=>d.scrollWidth <= d.clientWidth"), w
    page.close()


path = Path(__file__).resolve().parent
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [320, 390, 561, 768, 920, 1024, 1131, 1440]:
        layout(width)
    for width in [390, 1440]:
        walkthrough(width)
    browser.close()
assert not errors, errors
print("All layout and interaction checks passed.")
