"""Library tab tests (signed in through tests/harness.py). Run: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/test_library.py"""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, SHOTS

def add(pg, name, type_="Drill", skills=(), new_skill=None, pmin=None, pmax=None, minutes=None, setup=""):
    btn = "#libAddFirst" if pg.is_visible("#libAddFirst") else "#libAdd"
    pg.click(btn)
    sh = pg.locator("dialog.drill-sheet")
    sh.get_by_label("Name").fill(name)
    sh.locator(f".chips[aria-label=Type] .chip[data-v='{type_}']").click()
    for s in list(skills) + ([new_skill] if new_skill else []):   # Your Tags: tap an existing one, or type a new one
        chip = sh.locator(f".chips[aria-label='Your Tags'] .chip[data-v='{s}']")
        if chip.count(): chip.click()
        else: sh.get_by_label("New tag").fill(s); sh.get_by_role("button", name="Add", exact=True).click()
    if pmin: sh.get_by_label("Fewest players").fill(str(pmin))
    if pmax: sh.get_by_label("Most players").fill(str(pmax))
    if minutes: sh.get_by_label("Minutes").fill(str(minutes))
    if setup: sh.get_by_label("Setup And How It Works").fill(setup)
    sh.locator("#drillSave").click()
    pg.wait_for_selector("dialog.drill-sheet", state="detached")
    # the first save in a fresh browser can take a moment to reach the list
    pg.wait_for_function("n=>TL.data.drills.some(d=>d.name===n)", arg=name, timeout=15000)   # the very first write into a fresh offline cache can be slow
    pg.wait_for_timeout(150)

def titles(pg):
    return pg.eval_on_selector_all("#libList .card-title", "els=>els.map(e=>e.textContent)")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "library", viewport={"width": 820, "height": 1180})

    check("starts empty: no drills added by the app", pg.evaluate("TL.data.drills.length") == 0)
    check("empty state offers Add Your First Drill", pg.is_visible("#libAddFirst"))
    check("header + Add hidden while empty", pg.is_hidden("#libAdd"))
    pg.screenshot(path=str(SHOTS / "lib-01-empty-ipad.png"))

    # Name is required.
    pg.click("#libAddFirst")
    pg.click("#drillSave")
    check("name required", "name" in pg.inner_text("dialog.drill-sheet .error").lower())
    pg.screenshot(path=str(SHOTS / "lib-02-editor-ipad.png"))
    pg.click("dialog.drill-sheet .sheet-x"); pg.wait_for_selector("dialog.drill-sheet", state="detached")
    check("nothing saved after closing", pg.evaluate("TL.data.drills.length") == 0)

    # Test items with made-up names (test data only; nothing ships with the app).
    add(pg, "Test Item A", "Game", ["Passing"], "Test Skill", 6, 10, 15, "setup words alpha")
    check("item appears in list", titles(pg) == ["Test Item A"])
    d = pg.evaluate("TL.data.drills[0]")
    check("saved fields", d["type"] == "Game" and d["playersMin"] == 6 and d["playersMax"] == 10 and d["minutes"] == 15
          and set(d["skills"]) == {"Passing", "Test Skill"} and d["setup"] == "setup words alpha")
    check("card shows meta", "15 min" in pg.inner_text("#libList") and "6–10 players" in pg.inner_text("#libList"))
    add(pg, "Test Item B", "Drill", ["Dribbling"], None, 10, 4, 5)   # players typed backwards get swapped
    d2 = pg.evaluate("TL.data.drills.find(d=>d.name==='Test Item B')")
    check("players range swapped when typed backwards", d2["playersMin"] == 4 and d2["playersMax"] == 10)
    check("sorted by name", titles(pg) == ["Test Item A", "Test Item B"])
    check("count", pg.inner_text("#libCount").strip().startswith("2 items"))

    # Search and filters.
    pg.fill("#libSearch", "alpha"); pg.wait_for_timeout(100)
    check("search finds setup text", titles(pg) == ["Test Item A"])
    check("search keeps focus", pg.evaluate("document.activeElement.id") == "libSearch")
    pg.fill("#libSearch", "zzz"); pg.wait_for_timeout(100)
    check("no match message", "Nothing matches" in pg.inner_text("#libList"))
    pg.click("#libClear"); pg.wait_for_timeout(100)
    check("clear filters", len(titles(pg)) == 2 and pg.input_value("#libSearch") == "")
    pg.click(".filters .chip[data-v=Drill]"); pg.wait_for_timeout(50)
    check("type filter", titles(pg) == ["Test Item B"])
    pg.click(".filters .chip[data-v='']")
    pg.select_option("#libSkill", "Test Skill"); check("skill filter (incl. own skill)", titles(pg) == ["Test Item A"])
    pg.select_option("#libSkill", "")
    pg.select_option("#libPlayers", "5"); check("players filter", titles(pg) == ["Test Item B"])
    pg.select_option("#libPlayers", "")
    pg.select_option("#libLength", "10"); check("length filter", titles(pg) == ["Test Item B"])
    pg.select_option("#libLength", "")

    # Edit.
    pg.click("#libList .card >> text=Test Item A")
    sh = pg.locator("dialog.drill-sheet")
    check("editor filled", sh.get_by_label("Name").input_value() == "Test Item A")
    sh.get_by_label("Name").fill("Test Item C"); sh.locator("#drillSave").click(); pg.wait_for_timeout(150)
    check("edit saved", titles(pg) == ["Test Item B", "Test Item C"] and pg.evaluate("TL.data.drills.length") == 2)

    # Kept on the device across a reload (offline cache), like closing and reopening the app.
    pg.reload(); wait_loaded(pg)
    check("still there after reopening", sorted(titles(pg)) == ["Test Item B", "Test Item C"])

    # Delete with Undo.
    pg.click("#libList .card >> text=Test Item B")
    pg.click("dialog.drill-sheet .danger"); pg.wait_for_timeout(150)
    check("deleted", titles(pg) == ["Test Item C"])
    pg.click(".toast-btn"); pg.wait_for_timeout(150)
    check("undo restores", titles(pg) == ["Test Item B", "Test Item C"])
    check("undo keeps fields", pg.evaluate("TL.data.drills.find(d=>d.name==='Test Item B').playersMax") == 10)
    pg.screenshot(path=str(SHOTS / "lib-03-list-ipad.png"))
    ctx.close()

    # Phone, dark mode.
    ctx, pg = open_app(b, errors, "library", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.screenshot(path=str(SHOTS / "lib-04-empty-phone-dark.png"))
    add(pg, "Test Item Long Name To Check Wrapping On A Narrow Phone Screen", "Game", ["Ball Mastery", "Movement"], None, 1, 12, 10)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    pg.screenshot(path=str(SHOTS / "lib-05-list-phone-dark.png"))
    pg.click("#libAdd")
    check("phone: editor fills the screen", pg.evaluate("document.querySelector('dialog.drill-sheet').getBoundingClientRect().width") >= 389)
    small = pg.evaluate("""[...document.querySelectorAll('dialog.drill-sheet button, dialog.drill-sheet input, dialog.drill-sheet select')]
        .filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,60))""")
    check("phone: touch targets at least 44 px" + (f" ({small[:3]})" if small else ""), not small)
    pg.screenshot(path=str(SHOTS / "lib-06-editor-phone-dark.png"))
    ctx.close()

    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)

sys.exit(finish())
