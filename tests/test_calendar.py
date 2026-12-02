"""Calendar of practices in Plan and the What We Did view (round 2c)."""
import sys, re, datetime
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 900})
    today = pg.evaluate("TL.today()"); month = today[:7]
    y, m = int(today[:4]), int(today[5:7])
    past_day = month + "-01" if today[8:] != "01" else month + "-01"
    # Test data only (made-up names).
    pg.evaluate(f"""TL.save('drills',{{id:'testdrillcal000000001',name:'Test Cal Drill',minutes:20,cats:['Technical','Physical'],skills:['Passing']}});
      TL.save('practices',{{id:'testcalpast0000000001',completedAt:1,date:'{month}-01',season:TL.currentSeason(),start:'17:00',length:60,theme:'test cal theme',players:9,
        blocks:[{{id:'b1',title:'Test Cal Drill',drillId:'testdrillcal000000001',minutes:20,cats:['Technical','Physical'],skills:['Passing'],notes:'test block note'}},
                {{id:'b2',title:'Test own',minutes:10}}]}});
      TL.save('notes',{{text:'test cal note',practiceId:'testcalpast0000000001'}})""")
    pg.wait_for_timeout(250)
    # the old practice-linked note moves into the practice's notes once the data settles
    pg.wait_for_function("(TL.byId('practices','testcalpast0000000001')?.notes||'').includes('test cal note')", timeout=5000)
    pg.click(".view-switch [data-view=calendar]"); pg.wait_for_selector("#planCalendar")
    check("calendar shows this month", pg.inner_text("#calTitle") == datetime.date(y, m, 1).strftime("%B %Y"))
    check("practice shown on its day", pg.locator(f"#calGrid [data-date='{month}-01'] .cal-p").count() == 1)
    check("today marked", pg.locator(f"#calGrid [data-date='{today}'].today").count() == 1)
    pg.screenshot(path=str(SHOTS / "r2c-01-calendar-ipad.png"))

    pg.click(f"#calGrid [data-date='{month}-01'] .cal-day")
    sh = pg.locator("dialog.practice-sum")
    txt = sh.inner_text()
    check("What We Did: blocks, minutes, times, Practice Notes", "Test Cal Drill" in txt and "20 min" in txt and "5:00" in txt and "test block note" in txt and "test cal note" in txt)
    check("category mix: shared minutes", "Technical 10 min" in txt and "Physical 10 min" in txt and "Not tagged 10 min" in txt)
    pg.screenshot(path=str(SHOTS / "r2c-02-summary-ipad.png"))
    # Save To Library from here (if the practice date has come).
    if today >= month + "-01":
        pg.click("#sumSave"); pg.click("#saveConfirm"); pg.wait_for_timeout(300)
        check("Save To Library from the calendar", pg.evaluate("TL.data.templates.length") == 1
              and pg.evaluate("TL.byId('practices','testcalpast0000000001').savedAs") == pg.evaluate("TL.data.templates[0].id"))
    # Load Into Plan from here.
    pg.click(f"#calGrid [data-date='{month}-01'] .cal-day"); pg.click("#sumLoad")
    nxt = (datetime.date.today() + datetime.timedelta(days=3)).isoformat()
    pg.fill("#loadDate", nxt); pg.click("#loadNew"); pg.wait_for_selector("#planBlocks .block")
    check("past practice loaded into a new practice", pg.input_value("#pDate") == nxt and pg.locator("#planBlocks .block").count() == 2)
    pg.wait_for_timeout(700)
    # Back to the calendar: tap an empty day to plan one.
    pg.click("#planBack"); pg.wait_for_selector("#planCalendar")
    check("calendar remembered as the view", pg.get_attribute(".view-switch [data-view=calendar]", "aria-pressed") == "true")
    empty_day = next(f"{month}-{d:02d}" for d in range(2, 29) if f"{month}-{d:02d}" not in (nxt,))
    pg.click(f"#calGrid [data-date='{empty_day}'] .cal-day"); pg.click("#planOnGo")
    pg.wait_for_selector("#pDate")
    check("tap an empty day to plan on it", pg.input_value("#pDate") == empty_day)
    pg.click("#planBack"); pg.wait_for_selector("#planCalendar")
    pg.click("#calNext"); check("next month", pg.locator("#calToday").count() == 1)
    pg.click("#calToday"); check("back to this month", pg.inner_text("#calTitle") == datetime.date(y, m, 1).strftime("%B %Y"))
    check("month list below the grid", pg.locator("#calList .card").count() >= 2)
    ctx.close()

    ctx, pg = open_app(b, errors, "plan", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.evaluate(f"TL.save('practices',{{completedAt:1,date:'{month}-01',length:60,theme:'test phone',blocks:[{{id:'x',title:'x',minutes:30}}]}})"); pg.wait_for_timeout(200)
    pg.click(".view-switch [data-view=calendar]"); pg.wait_for_selector("#planCalendar")
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('#planBody button, #planBody a')]
        .filter(e=>e.offsetParent).filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5}).map(e=>e.outerHTML.slice(0,70))""")
    check("phone: touch targets at least 44 px tall" + (f" ({small[:3]})" if small else ""), not small)
    pg.screenshot(path=str(SHOTS / "r2c-03-calendar-phone-dark.png"), full_page=True)
    pg.click(f"#calGrid [data-date='{month}-01'] .cal-day")
    check("phone: summary opens", pg.is_visible("dialog.practice-sum"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
