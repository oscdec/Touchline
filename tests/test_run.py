"""Practice timer (js/run.js) and Drill/Game types (round 6)."""
import sys, re, datetime
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

def secs(txt):
    m = re.match(r"(\+?)(\d+):(\d\d)", txt.strip()); s = int(m.group(2))*60 + int(m.group(3))
    return -s if m.group(1) else s
def stored(pg): return pg.evaluate("TL.byId('practices','testrun00000000000001')")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 820})
    pg.clock.install()
    today = pg.evaluate("TL.today()")
    # Test data only (made-up names).
    pg.evaluate(f"""TL.save('drills',{{id:'testrundrill000000001',name:'Test Run Drill',type:'Drill',minutes:2,setup:'test setup words',points:'test point words'}});
      TL.save('drills',{{id:'testoldexercise000001',name:'Test Old Exercise',type:'Exercise',minutes:5}});
      TL.save('practices',{{id:'testrun00000000000001',date:'{today}',start:'17:00',length:4,theme:'test run theme',blocks:[
        {{id:'a',drillId:'testrundrill000000001',title:'Test Block A',minutes:2,notes:'test block note'}},
        {{id:'b',title:'Test Block B',minutes:1}},{{id:'c',title:'Test Block C',minutes:1}}]}})""")
    pg.wait_for_timeout(300)
    pg.evaluate("location.hash='plan/testrun00000000000001'"); pg.wait_for_selector("#planStart")
    check("Start Practice in the practice", "Start Practice" in pg.inner_text("#planStart"))
    pg.click("#planStart"); pg.wait_for_selector("#runView:not([hidden])")
    check("timer opens full screen", pg.evaluate("location.hash").endswith("/run") and pg.is_visible("#runClock"))
    check("first block counting down from 2:00", 118 <= secs(pg.inner_text("#runClock")) <= 120 and "Block 1 of 3" in pg.text_content(".run-of"))
    info = pg.inner_text("#runInfo")
    check("shows the block's notes and the drill's setup and coaching points", "test block note" in info and "test setup words" in info and "test point words" in info)
    check("up next with clock times", "Test Block B" in pg.inner_text("#runList") and ":" in pg.inner_text("#runList"))
    pg.screenshot(path=str(SHOTS / "run-01-ipad.png"))

    pg.clock.fast_forward(30000); pg.wait_for_timeout(400)
    check("counts down", 88 <= secs(pg.inner_text("#runClock")) <= 91)
    pg.wait_for_timeout(300)
    check("running total updates", "0 min in" in pg.inner_text("#runTotal"))
    pg.clock.fast_forward(40000); pg.wait_for_timeout(500)
    check("running total counts the minutes", "1 min in" in pg.inner_text("#runTotal"))
    pg.click("#runPlus1"); pg.wait_for_timeout(300)
    check("+1 Min extends the block", 108 <= secs(pg.inner_text("#runClock")) <= 111 and "planned 2" in pg.inner_text("#runState"))
    pg.click("#runPause"); pg.clock.fast_forward(60000); pg.wait_for_timeout(400)
    check("pause stops the clock", 108 <= secs(pg.inner_text("#runClock")) <= 111 and pg.inner_text("#runPause") == "Resume")
    pg.click("#runPause"); pg.clock.fast_forward(180000); pg.wait_for_timeout(500)
    check("runs over: counts up past zero, flagged", secs(pg.inner_text("#runClock")) < 0 and pg.evaluate("document.getElementById('runView').classList.contains('is-over')"))
    pg.screenshot(path=str(SHOTS / "run-02-over-ipad.png"))
    pg.click("#runNext"); pg.wait_for_timeout(300)
    s = stored(pg)
    check("Next records the real time (pause left out)", 245 <= s["blocks"][0]["actualSec"] <= 256 and s["blocks"][0]["extraSec"] == 60 and s["run"]["i"] == 1)
    pg.clock.fast_forward(5000); pg.click("#runNext"); pg.wait_for_timeout(300)
    check("end a block early", stored(pg)["blocks"][1]["actualSec"] <= 7 and "Block 3 of 3" in pg.text_content(".run-of"))
    check("last block: Next says Finish Practice", "Finish Practice" in pg.inner_text("#runNext"))
    pg.click("#runBack"); pg.wait_for_timeout(300)
    check("Back returns to the block before", "Block 2 of 3" in pg.text_content(".run-of") and "actualSec" not in stored(pg)["blocks"][1])

    # Close the timer: it keeps running; the practice and the list say so; survives reopening the app.
    pg.click("#runClose"); pg.wait_for_selector("#planBlocks")
    check("practice shows the timer is running", "Timer Running" in pg.inner_text("#planStart"))
    check("block shows its real time", "Ran 4 min (planned 2)" in pg.inner_text("#planBlocks"))
    pg.click("#planBack"); pg.wait_for_selector("#liveBanner")
    check("Plan list shows a running practice", "Practice running" in pg.inner_text("#liveBanner"))
    pg.reload(); wait_loaded(pg); pg.wait_for_selector("#liveBanner")
    pg.click("#liveBanner .primary"); pg.wait_for_selector("#runView:not([hidden])")
    check("reopening keeps its place", "Block 2 of 3" in pg.text_content(".run-of"))

    pg.click("#runEnd"); pg.click("#runEndYes"); pg.wait_for_selector(".run-done")
    summ = pg.inner_text("#runSummary")
    check("summary: real vs planned, skipped blocks", "planned 2" in summ and "skipped" in summ)
    pg.fill("#runNote", "test run note"); pg.wait_for_timeout(700)
    check("Practice Notes after the timer save with the practice", pg.evaluate("TL.byId('practices','testrun00000000000001').notes") == "test run note"
          and pg.evaluate("TL.data.notes.length") == 0)
    pg.screenshot(path=str(SHOTS / "run-03-summary-ipad.png"))
    pg.click("#runDone"); pg.wait_for_selector("#runRow")
    check("practice shows the run", "Completed with the timer on" in pg.inner_text("#runRow"))
    pm = pg.evaluate("TL.practiceMinutes(TL.byId('practices','testrun00000000000001'))")
    check("Insights/calendar count real minutes (skipped = 0)", 4.0 < pm < 4.7)
    pg.click("#planStart"); pg.click("#planRestart"); pg.wait_for_selector("#runView:not([hidden])")
    s = stored(pg)
    check("Start Again clears the old times", all("actualSec" not in x and "extraSec" not in x for x in s["blocks"]) and s["run"]["i"] == 0)
    pg.click("#runClose"); pg.wait_for_selector("#planBlocks")

    # Drill and Game only; an old Exercise counts as a Drill.
    go(pg, "library")
    check("Library switch says Drills And Games", "Drills And Games" in pg.inner_text(".lib-switch"))
    check("type filter: All, Drill, Game", pg.locator(".filters .chips .chip").all_inner_texts() == ["All", "Drill", "Game"])
    pg.click(".filters .chip[data-v=Drill]"); pg.wait_for_timeout(80)
    check("old Exercise shows and filters as a Drill", "Test Old Exercise" in pg.inner_text("#libList") and pg.locator("#libList .pill", has_text="Exercise").count() == 0)
    top = pg.inner_text("#big4Top")
    check("Big 4 reminder at the top of the Library", "Technical" in top and "How do I do it?" in top and "Tactical" in top and "What should I do and why?" in top)
    pg.click("#libList .card >> text=Test Old Exercise")
    check("and beside the Big 4 in the editor", "What should I do and why?" in pg.inner_text("#big4Edit"))
    pg.screenshot(path=str(SHOTS / "run-05-big4-reminder.png"))
    check("editor offers Drill and Game only, Drill picked", pg.locator("dialog.drill-sheet .chips[aria-label=Type] .chip").all_inner_texts() == ["Drill", "Game"]
          and pg.get_attribute("dialog.drill-sheet .chip[data-v=Drill]", "aria-pressed") == "true")
    pg.click("#drillSave"); pg.wait_for_timeout(200)
    check("saved as Drill", pg.evaluate("TL.byId('drills','testoldexercise000001').type") == "Drill")
    ctx.close()

    ctx, pg = open_app(b, errors, "plan", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    today = pg.evaluate("TL.today()")
    pg.evaluate(f"""TL.save('practices',{{id:'testrun00000000000001',date:'{today}',length:30,blocks:[{{id:'a',title:'Test A Long Block Name For The Phone',minutes:10}},{{id:'b',title:'Test B',minutes:20}}]}})""")
    pg.wait_for_timeout(200); pg.evaluate("location.hash='plan/testrun00000000000001'"); pg.wait_for_selector("#planStart")
    pg.click("#planStart"); pg.wait_for_selector("#runView:not([hidden])")
    check("phone: no sideways scroll", pg.evaluate("document.getElementById('runView').scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('#runView button')].filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.id||e.textContent)""")
    check("phone: timer buttons at least 44 px" + (f" ({small})" if small else ""), not small)
    check("phone: clock and Next visible without scrolling", pg.evaluate("document.getElementById('runNext').getBoundingClientRect().bottom<=innerHeight"))
    pg.screenshot(path=str(SHOTS / "run-04-phone.png"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
