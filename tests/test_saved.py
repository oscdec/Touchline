"""Saved practices in the Library, Save To Library, and loading saved or past practices into Plan (round 2b)."""
import sys, re
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

def wait_save(pg): pg.wait_for_timeout(700)
def ids(pg, sel="#planBlocks .block-title"): return pg.eval_on_selector_all(sel, "e=>e.map(x=>x.value)")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "library", viewport={"width": 1180, "height": 820})
    # Test data only (made-up names).
    pg.evaluate("""TL.save('drills',{name:'Test Drill A',type:'Drill',minutes:15,cats:['Technical']});
                   TL.save('drills',{name:'Test Drill B',type:'Game',minutes:20,cats:['Tactical','Mental']})""")
    pg.wait_for_timeout(200)
    check("Library has the two-part switch", pg.locator(".lib-switch a").count() == 2)
    pg.click(".lib-switch a[data-sub=saved]"); pg.wait_for_selector("#savedAddFirst")
    check("saved practices start empty", pg.evaluate("TL.data.templates.length") == 0 and pg.is_visible("#savedAddFirst"))
    check("drills list hidden in saved section", pg.is_hidden("#libBody") and pg.is_hidden("#libAdd"))
    pg.screenshot(path=str(SHOTS / "r2b-01-saved-empty.png"))

    # A blank one you leave isn't kept.
    pg.click("#savedAddFirst"); pg.wait_for_selector("#tName"); pg.click("#planBack"); pg.wait_for_timeout(300)
    check("blank saved practice dropped", pg.evaluate("TL.data.templates.length") == 0)

    # Build one in the Library.
    pg.click("#savedAddFirst"); pg.wait_for_selector("#tName")
    check("saved-practice editor has no date or season", pg.locator("#pDate").count() == 0 and pg.locator("#pSeason").count() == 0)
    pg.fill("#tName", "Test Saved One"); pg.fill("#tNotes", "test saved note")
    tap(pg, "#planPick"); pg.click("#pickList .pick:has-text('Test Drill A')"); pg.click("#pickList .pick:has-text('Test Drill B')"); pg.click("dialog.pick-sheet .primary")
    pg.fill("[aria-label='Length in minutes']", "45")
    check("totals in saved practice", "35 of 45 min" in pg.inner_text("#planTotals"))
    pg.screenshot(path=str(SHOTS / "r2b-02-saved-editor.png"))
    wait_save(pg)
    t = pg.evaluate("TL.data.templates[0]")
    check("saved practice stored", t and t["name"] == "Test Saved One" and len(t["blocks"]) == 2 and t["length"] == 45)
    pg.click("#planBack"); pg.wait_for_selector("#savedList")
    check("saved practice keeps its notes", pg.evaluate("TL.data.templates[0].notes") == "test saved note")
    check("listed with tags", "Test Saved One" in pg.inner_text("#savedList") and pg.locator("#savedList .tag.cat").count() == 3)
    pg.screenshot(path=str(SHOTS / "r2b-03-saved-list.png"))

    # Load Into Plan as a new practice on a chosen date.
    pg.click("#savedList .load-btn")
    soon = pg.evaluate("(()=>{const d=new Date();d.setDate(d.getDate()+3);return d.toISOString().slice(0,10)})()")   # always upcoming
    pg.fill("#loadDate", soon); pg.click("#loadNew")
    pg.wait_for_function("location.hash.startsWith('#plan/')"); pg.wait_for_selector("#planBlocks .block")
    check("new practice made from it", ids(pg) == ["Test Drill A", "Test Drill B"] and pg.input_value("#pDate") == soon
          and pg.input_value("[aria-label='Length in minutes']") == "45" and pg.input_value("#pTheme") == "Test Saved One")
    wait_save(pg)
    p1 = pg.evaluate(f"TL.data.practices.find(p=>p.date==='{soon}')")
    check("practice remembers where it came from; blocks are copies", p1["from"]["kind"] == "template"
          and p1["blocks"][0]["id"] != t["blocks"][0]["id"] and p1["season"])
    # Tweak the practice: the saved one is unchanged.
    pg.click("#planBlocks .block >> nth=1 >> [aria-label='Remove block']"); wait_save(pg)
    check("changing the practice leaves the saved one alone", len(pg.evaluate("TL.data.templates[0].blocks")) == 2)

    # Modify the saved one, then load it into an upcoming practice that already has blocks.
    go(pg, "library"); pg.click(".lib-switch a[data-sub=saved]"); pg.click("#savedList .card-main")
    pg.wait_for_selector("#tName"); pg.click("#planOwn"); pg.keyboard.type("Test own block"); wait_save(pg)
    pg.click("#tLoad")
    check("load sheet offers upcoming practices", pg.locator("#loadUpcoming .load-row").count() == 1)
    pg.click("#loadUpcoming [data-mode=append]")
    pg.wait_for_selector("#planBlocks .block")
    check("Add To End keeps what was there", ids(pg) == ["Test Drill A", "Test Drill A", "Test Drill B", "Test own block"])
    wait_save(pg)
    check("still one practice (filled the existing one)", pg.evaluate("TL.data.practices.length") == 1)

    # A past practice (test data), then Save To Library after it.
    pg.evaluate("""TL.save('practices',{id:'testpast0000000000001',completedAt:1,date:'2026-11-20',season:'fall-2026',length:50,theme:'test past theme',
        blocks:[{id:'b1',title:'Test Past Block',minutes:25,drillId:null},{id:'b2',title:'Test Past Two',minutes:20,drillId:null}]})""")
    pg.wait_for_timeout(200)
    pg.evaluate("location.hash='plan/testpast0000000000001'"); pg.wait_for_selector("#planBlocks .block")
    check("finished practice offers Save To Library", pg.is_visible("#saveBanner"))
    pg.click("#saveBanner .primary")
    check("name defaults to the title", pg.input_value("#saveName") == "test past theme")
    pg.click("#saveConfirm"); wait_save(pg)
    tp = pg.evaluate("TL.data.templates.find(t=>t.fromPractice==='testpast0000000000001')")
    check("saved whole practice to the Library", tp and len(tp["blocks"]) == 2 and tp["length"] == 50)
    check("practice knows it's saved; banner replaced", pg.evaluate("TL.byId('practices','testpast0000000000001').savedAs") == tp["id"]
          and pg.is_hidden("#saveBanner") and "In your Library" in pg.inner_text("#savedSlot"))
    pg.click("#planSave")
    check("saving again offers Update or Save As New", pg.is_visible("#saveAsNew"))
    pg.click("#saveAsNew"); pg.wait_for_timeout(300)
    check("Save As New makes another", pg.evaluate("TL.data.templates.length") == 3)

    # In a new practice: load a past practice, then a saved one (Replace).
    pg.evaluate("location.hash='plan'"); pg.wait_for_timeout(100)
    tap(pg, "#planAdd"); pg.wait_for_selector("#planBlocks")
    tap(pg, "#planLoad")
    pg.click("dialog.loadfrom-sheet .chip[data-v=practice]")
    check("past practices listed", "test past theme" in pg.inner_text("#loadList"))
    pg.click("#loadList .pick:has-text('test past theme')"); pg.wait_for_timeout(150)
    check("past practice loaded into empty practice", ids(pg) == ["Test Past Block", "Test Past Two"] and pg.input_value("#pTheme") == "test past theme")
    tap(pg, "#planLoad")
    pg.click("#loadList .pick:has-text('Test Saved One')")
    check("asks Replace or Add To End when there are blocks", pg.is_visible("#loadReplace"))
    pg.click("#loadReplace"); pg.wait_for_timeout(150)
    check("Replace swaps the blocks", ids(pg) == ["Test Drill A", "Test Drill B", "Test own block"])
    pg.screenshot(path=str(SHOTS / "r2b-04-loaded.png"))

    # Delete a saved practice with Undo.
    go(pg, "library"); pg.click(".lib-switch a[data-sub=saved]"); pg.wait_for_selector("#savedList")
    pg.click("#savedList .card-main >> nth=0"); pg.wait_for_selector("#tName")
    pg.click("#planDelete"); pg.wait_for_timeout(200)
    check("deleted", pg.evaluate("TL.data.templates.length") == 2)
    pg.click(".toast-btn"); pg.wait_for_timeout(200)
    check("undo", pg.evaluate("TL.data.templates.length") == 3)
    pg.reload(); wait_loaded(pg)
    check("kept after reopening", pg.locator("#savedList .card").count() == 3)
    ctx.close()

    ctx, pg = open_app(b, errors, "library/saved", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.click("#savedAddFirst"); pg.wait_for_selector("#tName"); pg.fill("#tName", "Test phone")
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('#savedBody button, #savedBody input, #savedBody a')]
        .filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,70))""")
    check("phone: touch targets at least 44 px" + (f" ({small[:3]})" if small else ""), not small)
    pg.screenshot(path=str(SHOTS / "r2b-05-phone-dark.png"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
