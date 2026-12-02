"""Plan list never hides a practice you still need (bug 2026-12-01 4:11 PM): a half-planned practice from earlier
today was filed under Fall 26, the current season became Winter 26, and the list showed "No practices"."""
import sys, datetime
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 820})
    # Test data like Kyle's: today's half-planned practice saved as Fall 26 before the season change; no season picked.
    pg.evaluate("""TL.save('practices',{id:'testhalf0000000000001',date:TL.today(),season:'fall-2026',start:'17:00',length:60,theme:'test half planned',
        blocks:[{id:'a',title:'Test A',minutes:10}]});
      TL.save('practices',{id:'testolder000000000001',date:'2026-10-03',season:'fall-2026',length:60,theme:'test october',blocks:[]})""")
    pg.wait_for_timeout(300); pg.reload(); wait_loaded(pg); pg.wait_for_timeout(200)
    body = pg.inner_text("#planBody")
    check("current season is Winter 26 (nothing picked)", pg.evaluate("TL.currentSeason()") == "winter-2026")
    check("today's practice from Fall 26 is shown under Coming Up", "test half planned" in pg.inner_text("#planUpcoming") and "No practices" not in body)
    check("and tagged with its season", "Fall 26" in pg.inner_text("#planUpcoming"))
    check("older practices from other seasons are counted, not silently hidden", "1 practice from other seasons not shown" in pg.inner_text("#planMoreSeasons"))
    check("recently edited practice that's out of view gets a pick-up bar", "test october" in pg.inner_text("#resumeBanner"))
    pg.screenshot(path=str(SHOTS / "list-01-ipad.png"))
    pg.click("#planMoreSeasons .link-btn")
    check("Show All Seasons brings it into Not Completed", "test october" in pg.inner_text("#planMissed"))
    pg.click(".view-switch [data-view=calendar]"); pg.wait_for_selector("#planCalendar")
    today = pg.evaluate("TL.today()")
    check("calendar shows every season", pg.locator(f"#calGrid [data-date='{today}'] .cal-p").count() == 1)
    pg.click(".view-switch [data-view=list]")

    # Reopening the app on a practice that was being edited: it's there to tap.
    pg.click("#planUpcoming .practice-card"); pg.wait_for_selector("#planBlocks")
    pg.fill("#pTheme", "test half planned more"); pg.wait_for_timeout(700)
    pg.reload(); wait_loaded(pg); pg.evaluate("location.hash='plan'"); pg.wait_for_timeout(300)
    check("after reopening, the practice is in the list with the latest change", "test half planned more" in pg.inner_text("#planUpcoming"))

    # + New Practice left untouched isn't kept; one with a change is.
    n = pg.evaluate("TL.data.practices.length")
    tap(pg, "#planAdd"); pg.wait_for_selector("#planBlocks"); pg.click("#planBack"); pg.wait_for_timeout(400)
    check("an untouched new practice isn't kept", pg.evaluate("TL.data.practices.length") == n)
    tap(pg, "#planAdd"); pg.wait_for_selector("#planBlocks"); pg.fill("[aria-label='Length in minutes']", "45"); pg.wait_for_timeout(100)
    pg.click("#planBack"); pg.wait_for_timeout(400)
    check("a new practice with a change is kept", pg.evaluate("TL.data.practices.length") == n + 1)
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
