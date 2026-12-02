"""Practice timer: the block's boards and link (2026-12-02 1:56 PM); Discard Run for a practice started by accident,
optionally left out of Insights."""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, SHOTS

PID = "testdiscard0000000001"
def stored(pg): return pg.evaluate(f"TL.byId('practices','{PID}')")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 820})
    today = pg.evaluate("TL.today()")
    pg.evaluate(f"""TL.save('drills',{{id:'testdiscdrill00000001',name:'Test Gates Drill',type:'Drill',minutes:2,setup:'test setup',link:'https://www.example.com/video'}});
      TL.save('boards',{{id:'testdiscboard00000001',name:'Test Gates Board',pitch:'full',drillId:'testdiscdrill00000001',
        items:[{{id:'p1',k:'a',x:30,y:30,n:1}},{{id:'t1',k:'text',x:50,y:20,t:'test words'}}],marks:[{{id:'m1',k:'pass',pts:[30,30,60,40]}}]}});
      TL.save('boards',{{id:'testdiscboard00000002',name:'Test Half Board',pitch:'half',drillId:'testdiscdrill00000001',items:[],marks:[]}});
      TL.save('practices',{{id:'{PID}',date:'{today}',length:4,theme:'test discard',blocks:[
        {{id:'a',drillId:'testdiscdrill00000001',title:'Test Gates Drill',minutes:2,cats:['Technical']}},{{id:'b',title:'Test Own Block',minutes:2,cats:['Physical']}}]}})""")
    pg.wait_for_timeout(400)
    pg.evaluate(f"location.hash='plan/{PID}'"); pg.wait_for_selector("#planStart")
    pg.click("#planStart"); pg.wait_for_selector("#runView:not([hidden]) #runClock")
    check("timer shows the block's boards", pg.locator("#runBoards .run-board").count() == 2)
    check("timer shows the board pictures", pg.locator("#runBoards .run-board svg.thumb").count() == 2 and "Test Gates Board" in pg.inner_text("#runBoards"))
    check("timer shows the link", pg.get_attribute("#runLink", "href") == "https://www.example.com/video" and "example.com" in pg.inner_text("#runLink"))
    pg.screenshot(path=str(SHOTS / "discard-01-timer-boards.png"))
    pg.locator("#runBoards .run-board").first.click(); pg.wait_for_selector("dialog.run-board-sheet")
    check("tapping a board shows it big over the timer", pg.locator("dialog.run-board-sheet svg.thumb").count() == 1 and pg.evaluate("location.hash").endswith("/run"))
    check("big picture includes the text box", "test words" in pg.inner_text("dialog.run-board-sheet"))
    pg.screenshot(path=str(SHOTS / "discard-02-board-big.png"))
    pg.click("#runBoardEdit"); pg.wait_for_selector("#boardSvg")
    check("Open On The Board opens it, with a way back", pg.inner_text("#boardBack").strip() == "Back To Practice")
    pg.click("#boardBack"); pg.wait_for_selector("#runView:not([hidden]) #runClock")
    check("back lands on the timer, still running", pg.evaluate("location.hash") == f"#plan/{PID}/run" and stored(pg)["run"]["status"] == "running")
    pg.click("#runNext"); pg.wait_for_timeout(200)
    check("a block without a Library item shows no boards", pg.locator("#runBoards").count() == 0)

    # Started by accident: End Practice → Discard Run
    pg.click("#runEnd"); pg.wait_for_selector("#runEndDiscard"); pg.click("#runEndDiscard"); pg.wait_for_selector("#runDiscardYes")
    check("asks before discarding", "Discard This Run?" in pg.inner_text("dialog.discard-run"))
    pg.screenshot(path=str(SHOTS / "discard-03-ask.png"))
    pg.click("#runDiscardYes"); pg.wait_for_selector("#planStart"); pg.wait_for_timeout(300)
    s = stored(pg)
    check("back in the practice, timer closed", pg.evaluate("location.hash") == f"#plan/{PID}" and pg.is_hidden("#runView"))
    check("run thrown away: just the plan again", "run" not in s and all("actualSec" not in x for x in s["blocks"]) and "Start Practice" in pg.inner_text("#planStart"))
    pg.wait_for_timeout(800)
    check("timer didn't start itself again", "run" not in stored(pg))

    # A real run, then an accidental Start Again: Discard brings the real run back.
    pg.click("#planStart"); pg.wait_for_selector("#runClock"); pg.wait_for_timeout(1200)
    pg.click("#runNext"); pg.wait_for_timeout(1200); pg.click("#runNext"); pg.wait_for_selector("#runSummary"); pg.wait_for_timeout(400)
    real = stored(pg); check("real run finished", real["run"]["status"] == "done")
    check("summary offers Discard", pg.is_visible("#runDiscard"))
    pg.click("#runDone"); pg.wait_for_selector("#planStart")
    pg.click("#planStart"); pg.click("#planRestart"); pg.wait_for_selector("#runClock"); pg.wait_for_timeout(400)
    check("Start Again keeps the earlier run aside", stored(pg).get("prevRun", {}).get("run", {}).get("startedAt") == real["run"]["startedAt"])
    pg.click("#runEnd"); pg.click("#runEndDiscard"); pg.wait_for_selector("#runDiscardYes")
    check("says the earlier run comes back", "comes back" in pg.inner_text("dialog.discard-run"))
    pg.click("#runDiscardYes"); pg.wait_for_selector("#planStart"); pg.wait_for_timeout(300)
    s = stored(pg)
    check("earlier run restored", s["run"] == real["run"] and [x.get("actualSec") for x in s["blocks"]] == [x.get("actualSec") for x in real["blocks"]] and "prevRun" not in s)

    # Discard Run from the practice page while the timer runs (no leave-out box any more)
    pg.evaluate(f"location.hash='plan/{PID}'"); pg.wait_for_selector("#planStart")
    pg.click("#planStart"); pg.click("#planRestart"); pg.wait_for_selector("#runClock")
    pg.click("#runClose"); pg.wait_for_selector("#planDiscard")
    check("Discard Run beside a running timer", pg.is_visible("#planDiscard") and "Timer Running" in pg.inner_text("#planStart"))
    pg.click("#planDiscard"); pg.wait_for_selector("#runDiscardYes")
    check("no leave-out-of-Insights box", pg.locator("#discardLeaveOut").count() == 0)
    pg.click("#runDiscardYes"); pg.wait_for_timeout(300)
    check("earlier run back again", stored(pg)["run"]["status"] == "done" and "Completed with the timer" in pg.inner_text("#runRow"))
    go(pg, "insights"); pg.wait_for_timeout(300)
    check("a timer-completed practice counts", "1 practice" in pg.inner_text("#insScope"))

    # Complete As Planned (2026-12-02 6:44 PM): a practice run without the timer
    pg.evaluate(f"""TL.save('practices',{{id:'testdiscnotimer000001',date:'{today}',length:30,theme:'test no timer',blocks:[{{id:'q',title:'Test Q',minutes:30,cats:['Physical']}}]}});
      TL.save('practices',{{id:'testdiscmissed0000001',date:'2026-12-01',length:30,theme:'test missed',blocks:[{{id:'q',title:'Test Q',minutes:30}}]}})""")
    pg.wait_for_timeout(300)
    go(pg, "insights"); pg.wait_for_timeout(300)
    check("not-completed practices don't count", "1 practice" in pg.inner_text("#insScope"))
    go(pg, "plan"); pg.wait_for_selector(".practice-card")
    check("today's practice is Coming Up", pg.locator("#planUpcoming .practice-card[data-id=testdiscnotimer000001]").count() == 1)
    check("an earlier practice never completed is under Not Completed", pg.locator("#planMissed .practice-card[data-id=testdiscmissed0000001]").count() == 1)
    check("the timer-completed one is under Completed", pg.locator(f"#planPast .practice-card[data-id={PID}]").count() == 1)
    pg.screenshot(path=str(SHOTS / "discard-06-list.png"), full_page=True)
    pg.evaluate("location.hash='plan/testdiscnotimer000001'"); pg.wait_for_selector("#planComplete")
    check("Complete As Planned beside Start Practice", "Complete As Planned" in pg.inner_text("#planComplete") and pg.is_visible("#planStart"))
    pg.screenshot(path=str(SHOTS / "discard-07-complete-button.png"))
    pg.click("#planComplete"); pg.wait_for_timeout(300)
    s = pg.evaluate("TL.byId('practices','testdiscnotimer000001')")
    check("marked completed", bool(s.get("completedAt")) and "run" not in s)
    check("page says completed as planned", "Completed as planned" in pg.inner_text("#runRow") and pg.is_visible("#planNotDone"))
    pg.screenshot(path=str(SHOTS / "discard-08-completed.png"))
    go(pg, "plan"); pg.wait_for_selector(".practice-card")
    check("moves to Completed", pg.locator("#planPast .practice-card[data-id=testdiscnotimer000001]").count() == 1 and pg.locator("#planUpcoming .practice-card[data-id=testdiscnotimer000001]").count() == 0)
    go(pg, "insights"); pg.wait_for_timeout(300)
    check("its planned times count in Insights", "2 practices" in pg.inner_text("#insScope"))
    # Undo from the message, and Mark Not Done
    pg.evaluate("location.hash='plan/testdiscmissed0000001'"); pg.wait_for_selector("#planComplete"); pg.click("#planComplete"); pg.wait_for_timeout(200)
    pg.click(".toast-btn"); pg.wait_for_timeout(300)
    check("Undo on the message un-completes it", not pg.evaluate("TL.byId('practices','testdiscmissed0000001').completedAt") and pg.is_visible("#planComplete"))
    pg.evaluate("location.hash='plan/testdiscnotimer000001'"); pg.wait_for_selector("#planNotDone"); pg.click("#planNotDone"); pg.wait_for_timeout(300)
    check("Mark Not Done takes it back out", not pg.evaluate("TL.byId('practices','testdiscnotimer000001').completedAt") and pg.is_visible("#planComplete"))
    pg.click("#planComplete"); pg.wait_for_timeout(200)
    # Starting the timer on a practice completed as planned, then Discard Run, goes back to completed as planned
    pg.click("#planStart"); pg.wait_for_selector("#planRestart"); pg.click("#planRestart"); pg.wait_for_selector("#runClock")
    check("timer run replaces the completion while running", not pg.evaluate("TL.byId('practices','testdiscnotimer000001').completedAt"))
    pg.click("#runEnd"); pg.click("#runEndDiscard"); pg.wait_for_selector("#runDiscardYes")
    check("says it goes back to Completed As Planned", "Completed As Planned" in pg.inner_text("dialog.discard-run"))
    pg.click("#runDiscardYes"); pg.wait_for_timeout(400)
    s = pg.evaluate("TL.byId('practices','testdiscnotimer000001')")
    check("Discard Run restores Completed As Planned", bool(s.get("completedAt")) and "run" not in s)
    # works when locked; disabled with no blocks
    pg.evaluate("location.hash='plan/testdiscmissed0000001'"); pg.wait_for_selector("#planComplete")
    pg.click("#planLock"); pg.wait_for_timeout(200)
    check("Complete As Planned works when locked", pg.is_enabled("#planComplete"))
    pg.click("#planLock")
    pg.evaluate(f"TL.save('practices',{{id:'testdiscempty00000001',date:'{today}',length:30,theme:'test empty',blocks:[]}})"); pg.wait_for_timeout(200)
    pg.evaluate("location.hash='plan/testdiscempty00000001'"); pg.wait_for_selector("#planComplete")
    check("needs blocks first", pg.is_disabled("#planComplete"))
    pg.evaluate("TL.showPractice({id:'testdiscmissed0000001'})"); pg.wait_for_selector("#sumOut")
    check("What We Did says an earlier practice wasn't completed", "Not completed" in pg.inner_text("#sumOut"))
    pg.keyboard.press("Escape")

    # phone: timer with boards
    pg.set_viewport_size({"width": 390, "height": 844})
    pg.evaluate(f"location.hash='plan/{PID}'"); pg.wait_for_selector("#planStart"); pg.click("#planStart"); pg.click("#planRestart"); pg.wait_for_selector("#runClock")
    pg.locator("#runBoards").scroll_into_view_if_needed()
    pg.screenshot(path=str(SHOTS / "discard-05-phone-timer.png"), full_page=True)
    ctx.close(); b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
