"""Categories on Library items and seasons on practices (round 2a). Run: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/test_seasons.py"""
import sys, re
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "library", viewport={"width": 1180, "height": 820})

    # Categories in the Library editor.
    pg.click("#libAddFirst")
    sh = pg.locator("dialog.drill-sheet")
    cats = sh.locator(".chips[aria-label=Categories] .chip").all_inner_texts()
    check("four categories offered", cats == ["Physical", "Technical", "Tactical", "Psychological"])
    sh.get_by_label("Name").fill("Test Cat Item")
    sh.locator(".chips[aria-label=Categories] .chip[data-v=Tactical]").click()
    sh.locator(".chips[aria-label=Categories] .chip[data-v=Technical]").click()
    sh.get_by_label("New tag").fill("Passing"); sh.get_by_role("button", name="Add", exact=True).click()
    sh.get_by_label("Minutes").fill("12")
    sh.locator("#drillSave").click(); pg.wait_for_timeout(200)
    d = pg.evaluate("TL.data.drills[0]")
    check("several categories saved, in fixed order", d["cats"] == ["Technical", "Tactical"])
    check("card shows category tags", pg.locator("#libList .tag.cat").count() == 2)
    pg.evaluate("TL.save('drills',{name:'Test Other',type:'Drill',cats:['Physical']})"); pg.wait_for_timeout(150)
    pg.select_option("#libCat", "Tactical")
    check("category filter", pg.eval_on_selector_all("#libList .card-title", "e=>e.map(x=>x.textContent)") == ["Test Cat Item"])
    pg.select_option("#libCat", "")
    pg.fill("#libSearch", "physical"); pg.wait_for_timeout(80)
    check("search finds categories", pg.eval_on_selector_all("#libList .card-title", "e=>e.map(x=>x.textContent)") == ["Test Other"])
    pg.fill("#libSearch", "")
    pg.screenshot(path=str(SHOTS / "r2a-01-library-cats.png"))

    # Season picker at the top of Plan.
    go(pg, "plan")
    check("season picker shown at the top", pg.is_visible("#seasonPick"))
    guess = pg.evaluate("TL.seasonFromDate(TL.today())")
    check("defaults to the season for today's date", pg.input_value("#seasonPick") == guess)
    labels = pg.eval_on_selector_all("#seasonPick option", "e=>e.map(x=>x.textContent)")
    check("choices start at Winter 26 (nothing older offered)", labels[0] == "Winter 26" and "Fall 26" not in labels and "Summer 26" not in labels)
    check("winter carries the fall's year: Fall 27, Winter 27, Spring 28", labels[labels.index("Fall 27"):labels.index("Fall 27")+3] == ["Fall 27", "Winter 27", "Spring 28"])
    check("later years offered, like Winter 29", "Winter 29" in labels)
    check("date guesses: Dec 26 and Feb 27 are Winter 26; Oct is fall; Jul is summer",
          pg.evaluate("""[TL.seasonFromDate('2026-12-05'),TL.seasonFromDate('2027-02-10'),TL.seasonFromDate('2026-10-03'),TL.seasonFromDate('2027-07-01'),TL.seasonLabel('summer-2027')].join()""")
          == "winter-2026,winter-2026,fall-2026,summer-2027,Summer 27")
    check("order: Fall 26 < Winter 26 < Spring 27", pg.evaluate("TL.seasonOrder('fall-2026')<TL.seasonOrder('winter-2026')&&TL.seasonOrder('winter-2026')<TL.seasonOrder('spring-2027')"))
    pg.select_option("#seasonPick", "winter-2026"); pg.wait_for_timeout(200)
    check("current season saved (synced setting)", pg.evaluate("TL.byId('settings','main').season") == "winter-2026")

    pg.click("#planAddFirst"); pg.wait_for_selector("#planBlocks")
    check("new practice gets the current season", pg.input_value("#pSeason") == "winter-2026")
    tap(pg, "#planPick"); pg.click("#pickList .pick:has-text('Test Cat Item')"); pg.click("dialog.pick-sheet .primary")
    pg.wait_for_timeout(700)
    s = pg.evaluate("TL.data.practices[0]")
    check("practice saved with season", s["season"] == "winter-2026")
    check("block keeps a copy of the item's tags", s["blocks"][0]["cats"] == ["Technical", "Tactical"] and s["blocks"][0]["skills"] == ["Passing"])
    pg.select_option("#pSeason", "spring-2027"); pg.wait_for_timeout(700)
    check("practice season can be changed", pg.evaluate("TL.data.practices[0].season") == "spring-2027")
    pg.screenshot(path=str(SHOTS / "r2a-02-plan-season.png"))

    # The list shows the current season; All Seasons shows everything.
    pg.click("#planBack"); pg.wait_for_timeout(150)
    check("a coming-up practice from another season still shows, tagged with its season",
          pg.locator("#planUpcoming .practice-card").count() == 1 and "Spring 27" in pg.inner_text("#planUpcoming"))
    pg.click(".list-tools .chip[data-v=all]")
    check("All Seasons shows it, with its season", pg.locator("#planBody .practice-card").count() == 1 and "Spring 27" in pg.inner_text("#planBody"))
    pg.select_option("#seasonPick", "spring-2027"); pg.wait_for_timeout(200)
    pg.click(".list-tools .chip[data-v=season]")
    check("switching the current season shows its practices", pg.locator("#planBody .practice-card").count() == 1)
    pg.reload(); wait_loaded(pg)
    check("current season kept after reopening", pg.input_value("#seasonPick") == "spring-2027")

    # An older practice with no season is placed by its date.
    pg.evaluate("TL.save('practices',{date:'2026-10-03',length:60,blocks:[]})"); pg.wait_for_timeout(150)
    check("old practice without a season guessed from date", pg.evaluate("TL.practiceSeason(TL.data.practices.find(p=>p.date==='2026-10-03'))") == "fall-2026")
    ctx.close()

    ctx, pg = open_app(b, errors, "plan", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    pg.screenshot(path=str(SHOTS / "r2a-03-phone-dark.png"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
