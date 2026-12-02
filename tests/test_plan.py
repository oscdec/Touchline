"""Plan tab tests (signed in through tests/harness.py). Run: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/test_plan.py"""
import sys, re
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

def saved(pg):
    pg.wait_for_timeout(700)
    return pg.evaluate("TL.data.practices.find(p=>location.hash.endsWith(p.id))")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 820})

    check("starts empty: no practices added by the app", pg.evaluate("TL.data.practices.length") == 0)
    check("empty state offers Plan A Practice", pg.is_visible("#planAddFirst"))
    pg.screenshot(path=str(SHOTS / "plan-01-empty-ipad.png"))

    pg.click("#planAddFirst")
    pg.wait_for_selector("#planBlocks")
    check("new practice opens in editor", re.match(r"#plan/\w{20}$", pg.evaluate("location.hash")) is not None)
    today = pg.evaluate("TL.today()")
    check("date defaults to today", pg.input_value("#pDate") == today)
    check("length defaults to 60", pg.input_value("[aria-label='Length in minutes']") == "60")
    check("totals start at 0 of 60", "0 of 60 min" in pg.inner_text("#planTotals"))

    pg.fill("#pStart", "17:30")
    pg.fill("[aria-label='Players expected']", "8")
    pg.fill("#pTheme", "test theme words")

    # Picker with an empty Library: add a new Library item from inside the picker.
    tap(pg, "#planPick")
    check("picker explains empty Library", "Library is empty" in pg.inner_text("#pickList"))
    pg.click("#pickNew")
    sh = pg.locator("dialog.drill-sheet")
    sh.get_by_label("Name").fill("Test Drill One"); sh.get_by_label("Minutes").fill("15"); sh.locator("#drillSave").click()
    pg.wait_for_selector("dialog.drill-sheet", state="detached"); pg.wait_for_timeout(200)
    check("item made in picker goes into the Library", pg.evaluate("TL.data.drills.length") == 1)
    check("and into the practice as a block", pg.locator("#planBlocks .block").count() == 1)
    # A second test item, made directly (test data only).
    pg.evaluate("TL.save('drills',{name:'Test Drill Two',type:'Game',minutes:20,playersMin:10,playersMax:12})")
    pg.wait_for_timeout(200)
    check("picker list updates live", pg.locator("#pickList .pick").count() == 2)
    check("picker flags items not for 8 players", "not for 8" in pg.inner_text("#pickList .pick >> nth=1"))
    pg.click("#pickList .pick >> nth=1")
    check("picker marks added", pg.locator("#pickList .pick.added").count() == 1)
    pg.screenshot(path=str(SHOTS / "plan-02-picker-ipad.png"))
    pg.click("dialog.pick-sheet .primary"); pg.wait_for_selector("dialog.pick-sheet", state="detached")

    check("two blocks", pg.locator("#planBlocks .block").count() == 2)
    check("totals add up: 35 of 60", "35 of 60 min" in pg.inner_text("#planTotals") and "25 min left" in pg.inner_text("#planTotals"))
    times = pg.eval_on_selector_all("#planBlocks .block-time", "e=>e.map(x=>x.textContent)")
    check("clock times from start", times[0].startswith("5:30") and times[1].startswith("5:45"))

    tap(pg, "#planOwn")
    check("own block focused", pg.evaluate("document.activeElement.classList.contains('block-title')"))
    pg.keyboard.type("Test own block")
    pg.click("#planBlocks .block >> nth=2 >> [aria-label=More]")  # 10 -> 15
    check("stepper adds 5", "50 of 60 min" in pg.inner_text("#planTotals"))
    pg.fill("[aria-label='Length in minutes']", "")
    check("no length: plain total, no stray text", "50 min planned" in pg.inner_text("#planTotals") and not re.search(r"\bnull\b|undefined", pg.inner_text("body")))
    pg.fill("[aria-label='Length in minutes']", "40")
    check("over length shown", "10 min over" in pg.inner_text("#planTotals"))

    pg.click("#planBlocks .block >> nth=0 >> [aria-label='Move down']")
    names = pg.eval_on_selector_all("#planBlocks .block-title", "e=>e.map(x=>x.value)")
    check("move down", names == ["Test Drill Two", "Test Drill One", "Test own block"])
    pg.click("#planBlocks .block >> nth=2 >> [aria-label='Remove block']")
    check("remove block", pg.locator("#planBlocks .block").count() == 2)
    pg.click(".toast-btn")
    check("undo remove", pg.locator("#planBlocks .block").count() == 3)
    pg.fill("#planBlocks .block >> nth=0 >> .block-notes", "test block note")

    s = saved(pg)
    check("saved to the database", s and s["start"] == "17:30" and s["players"] == 8 and s["theme"] == "test theme words"
          and s["length"] == 40 and [x["minutes"] for x in s["blocks"]] == [20, 15, 15]
          and s["blocks"][0]["notes"] == "test block note" and s["blocks"][0]["drillId"])
    pg.screenshot(path=str(SHOTS / "plan-03-editor-ipad.png"), full_page=True)

    # Library item link opens the item.
    pg.click("#planBlocks .block >> nth=0 >> .block-drill .link-btn")
    check("block opens its Library item", pg.locator("dialog.drill-sheet").get_by_label("Name").input_value() == "Test Drill Two")
    pg.click("dialog.drill-sheet .sheet-x"); pg.wait_for_selector("dialog.drill-sheet", state="detached")

    # Back to the list.
    pg.click("#planBack"); pg.wait_for_selector("#planUpcoming")
    check("list shows the practice under Coming Up with Today", "Today" in pg.inner_text("#planUpcoming"))
    check("list summary", "50 of 40 min" in pg.inner_text("#planUpcoming") and "8 players" in pg.inner_text("#planUpcoming"))
    check("+ New Practice shown", pg.is_visible("#planAdd"))

    # Reopen the app: still there.
    pg.reload(); wait_loaded(pg); pg.wait_for_selector("#planUpcoming")
    check("kept after reopening", pg.locator("#planUpcoming .card").count() == 1)

    # Copy.
    pg.click("#planUpcoming .card"); pg.wait_for_selector("#planBlocks .block")
    first = pg.evaluate("location.hash")
    pg.click("#planCopy"); pg.wait_for_timeout(200)
    check("copy opens a new practice", pg.evaluate("location.hash") != first and pg.locator("#planBlocks .block").count() == 3)
    pg.fill("#pDate", "2026-01-05"); pg.dispatch_event("#pDate", "change")
    saved(pg)
    check("two practices", pg.evaluate("TL.data.practices.length") == 2)

    # Delete with Undo.
    pg.click("#planDelete"); pg.wait_for_timeout(200)
    check("delete goes back to list", pg.evaluate("location.hash") == "#plan" and pg.evaluate("TL.data.practices.length") == 1)
    pg.click(".toast-btn"); pg.wait_for_timeout(200)
    check("undo brings it back (earlier, not completed)", pg.locator("#planMissed .card").count() == 1)
    pg.screenshot(path=str(SHOTS / "plan-04-list-ipad.png"))
    ctx.close()

    # Phone, dark.
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.click("#planAddFirst"); pg.wait_for_selector("#planBlocks")
    tap(pg, "#planOwn"); pg.keyboard.type("Test block")
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    pg.screenshot(path=str(SHOTS / "plan-05-editor-phone-dark.png"), full_page=True)
    small = pg.evaluate("""[...document.querySelectorAll('#planBody button, #planBody input, #planBody a')]
        .filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,70))""")
    check("phone: touch targets at least 44 px" + (f" ({small[:3]})" if small else ""), not small)
    # Leaving for another tab saves.
    pg.fill("#pTheme", "x"); go(pg, "library"); pg.wait_for_timeout(100)
    check("switching tabs saves at once", pg.evaluate("TL.data.practices[0].theme") == "x")
    ctx.close()

    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)

sys.exit(finish())
