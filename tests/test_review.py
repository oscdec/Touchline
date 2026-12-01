"""Title as the practice's name, and the review step when saving a practice to the Library (round 8)."""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 900})
    # A finished, timed practice (test data only).
    pg.evaluate("""TL.save('practices',{id:'testreview00000000001',date:'2026-11-28',season:'fall-2026',length:45,theme:'Test Saturday Session',players:9,
        run:{status:'done',i:2,startedAt:Date.now()-3e6,finishedAt:Date.now()-1e6},
        blocks:[{id:'a',title:'Test Warm Up',minutes:10,notes:'old note',actualSec:720},
                {id:'b',title:'Test Rondo',minutes:15,actualSec:1080,extraSec:180},
                {id:'c',title:'Test Scrimmage',minutes:20}]})""")
    pg.wait_for_timeout(300); pg.evaluate("location.hash='plan'"); pg.wait_for_timeout(200)
    pg.click(".list-tools .chip[data-v=all]")
    check("title is the practice's main name in the list", pg.inner_text("#planPast .card-title") == "Test Saturday Session")
    check("date shown under it", "November 28" in pg.inner_text("#planPast .card-date"))
    pg.click("#planPast .practice-card"); pg.wait_for_selector("#planBlocks")
    check("title heads the practice", pg.inner_text("#planHeading") == "Test Saturday Session")
    order = pg.evaluate("[...document.querySelectorAll('.plan-main .panel.form .label')].map(l=>l.textContent)")
    check("Title is the first field, no Theme", order[0] == "Title" and "Theme" not in order)
    pg.fill("#pTheme", "Test Saturday Session Two"); pg.wait_for_timeout(100)
    check("heading follows the title as you type", pg.inner_text("#planHeading") == "Test Saturday Session Two")
    pg.wait_for_timeout(600)

    # Save To Library: review the blocks first.
    pg.click("#saveBanner .primary"); pg.wait_for_selector("#saveBlocks")
    check("name starts as the title", pg.input_value("#saveName") == "Test Saturday Session Two")
    mins = pg.eval_on_selector_all("#saveBlocks .num", "e=>e.map(x=>x.value)")
    check("timed practice starts from real times (skipped = 0)", mins == ["12", "18", "0"])
    check("shows real vs planned", "ran 18 · planned 15" in pg.inner_text("#saveBlocks") and "skipped · planned 20" in pg.inner_text("#saveBlocks"))
    pg.click("dialog.save-sheet .chip[data-v=planned]")
    check("switch to planned times", pg.eval_on_selector_all("#saveBlocks .num", "e=>e.map(x=>x.value)") == ["10", "15", "20"])
    pg.click("dialog.save-sheet .chip[data-v=real]")
    pg.fill("#saveBlocks .save-block >> nth=0 >> .num", "15")
    pg.fill("#saveBlocks .save-block >> nth=1 >> textarea", "test new rondo note")
    pg.click("#saveBlocks .save-block >> nth=2 >> .icon-btn")
    check("leave a block out", pg.locator("#saveBlocks .save-block").count() == 2 and "33 min" in pg.inner_text("#saveTotal"))
    pg.fill("#saveNote", "test went well")
    pg.screenshot(path=str(SHOTS / "review-01-save.png"))
    pg.click("#saveConfirm"); pg.wait_for_timeout(500)
    t = pg.evaluate("TL.data.templates[0]")
    check("saved copy has the reviewed minutes, notes and blocks", t["name"] == "Test Saturday Session Two" and [x["minutes"] for x in t["blocks"]] == [15, 18]
          and t["blocks"][1]["notes"] == "test new rondo note" and t["blocks"][0]["notes"] == "old note" and t["notes"] == "test went well")
    check("saved copy has no timer times", all("actualSec" not in x and "extraSec" not in x for x in t["blocks"]))
    pr = pg.evaluate("TL.byId('practices','testreview00000000001')")
    check("the practice itself is unchanged", [x["minutes"] for x in pr["blocks"]] == [10, 15, 20] and len(pr["blocks"]) == 3 and pr["savedAs"] == t["id"])

    # In the Library: name and notes; loading it names the new practice.
    go(pg, "library"); pg.click(".lib-switch a[data-sub=saved]"); pg.wait_for_selector("#savedList")
    check("Library shows the title as its name", "Test Saturday Session Two" in pg.inner_text("#savedList"))
    pg.click("#savedList .card-main"); pg.wait_for_selector("#tNotes")
    check("notes on the saved practice", pg.input_value("#tNotes") == "test went well")
    pg.click("#tLoad"); pg.click("#loadNew"); pg.wait_for_selector("#planHeading")
    check("loaded practice takes the saved name as its title", pg.input_value("#pTheme") == "Test Saturday Session Two")
    ctx.close()

    ctx, pg = open_app(b, errors, "plan", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg.evaluate("""TL.save('practices',{id:'testreview00000000001',date:'2026-11-28',length:45,theme:'Test',blocks:[{id:'a',title:'Test A',minutes:10},{id:'b',title:'Test B',minutes:15}]})""")
    pg.wait_for_timeout(200); pg.evaluate("location.hash='plan/testreview00000000001'"); pg.wait_for_selector("#planSave")
    pg.click("#planSave"); pg.wait_for_selector("#saveBlocks")
    check("phone: review fits (no sideways scroll)", pg.evaluate("document.querySelector('dialog.save-sheet').scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('dialog.save-sheet button, dialog.save-sheet input')].filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).length""")
    check("phone: review controls at least 44 px", small == 0)
    pg.screenshot(path=str(SHOTS / "review-02-phone.png"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
