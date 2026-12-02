"""Insights tab (round 2d)."""
import sys, re, datetime
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

D = lambda n: (datetime.date.today() - datetime.timedelta(days=n)).isoformat()
with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "insights", viewport={"width": 1180, "height": 900})
    check("fifth tab present", pg.locator(".tab[data-tab=insights]").count() == 1)
    check("empty state before any practice", "Nothing To Show Yet" in pg.inner_text("#insightsBody"))
    pg.screenshot(path=str(SHOTS / "r2d-01-empty.png"))
    # Test data only (made-up names). Season set explicitly so the frame is predictable.
    pg.evaluate(f"""TL.setSeason('fall-2026');
      TL.save('drills',{{id:'tdrillA00000000000001',name:'Test Drill A',cats:['Technical','Tactical'],skills:['Passing','Receiving'],minutes:20}});
      TL.save('drills',{{id:'tdrillB00000000000001',name:'Test Drill B',cats:['Physical'],skills:['Dribbling'],minutes:10}});
      const blk=(id,dr,m,c,s)=>({{id,drillId:dr,title:'x',minutes:m,cats:c,skills:s}});
      TL.save('practices',{{completedAt:1,date:'{D(2)}',season:'fall-2026',length:60,players:8,blocks:[blk('a','tdrillA00000000000001',20,['Technical','Tactical'],['Passing','Receiving']),blk('b','tdrillB00000000000001',10,['Physical'],['Dribbling']),{{id:'c',title:'Test water',minutes:10}}]}});
      TL.save('practices',{{completedAt:1,date:'{D(9)}',season:'fall-2026',length:60,players:10,blocks:[blk('a','tdrillA00000000000001',30,['Technical','Tactical'],['Passing','Receiving'])]}});
      TL.save('practices',{{completedAt:1,date:'{D(200)}',season:'spring-2026',length:60,blocks:[blk('a','tdrillB00000000000001',40,['Physical'],['Dribbling'])]}});
      TL.save('practices',{{date:'{(datetime.date.today()+datetime.timedelta(days=5)).isoformat()}',season:'fall-2026',length:60,blocks:[blk('a','tdrillB00000000000001',50,['Physical'],[])]}});""")
    pg.wait_for_timeout(400)
    pg.click("#insFilters .chip[data-v=season]"); pg.wait_for_timeout(100)
    check("season frame: only held practices of Fall 26", "2 practices in Fall 26" in pg.inner_text("#insScope"))
    tiles = pg.inner_text("#insTotals")
    check("totals", "70 min" in tiles.replace("1 h 10 min", "70 min") or "1 h 10 min" in tiles)
    check("average players", "9" in tiles)
    cats = pg.inner_text("#insCats")
    # Technical 10+15=25, Tactical 25, Physical 10, Not tagged 10 -> of 70
    check("category minutes shared evenly", "25 min · 36%" in cats and "10 min · 14%" in cats and "Not tagged" in cats)
    pg.click(".i-view [data-view=tags]"); pg.wait_for_timeout(100)
    sk = pg.inner_text("#insSkills")
    check("tags get full block minutes (Your Tags view)", "50 min · 71%" in sk and "Dribbling" in sk)
    pg.click(".i-view [data-view=big4]"); pg.wait_for_timeout(100)
    used = pg.inner_text("#insUsed")
    check("most used counts practices", re.search(r"Test Drill A\s*2 practices · 50 min", used) is not None)
    check("stacked chart drawn", pg.locator("#insTimeChart svg .i-stack path").count() >= 3)
    pg.locator("#insTimeChart").evaluate("e=>e.scrollIntoView({block:'center'})")
    box = pg.locator("#insTimeChart svg").bounding_box()
    pg.mouse.click(box["x"] + box["width"] - 20, box["y"] + box["height"] / 2)
    check("tap a bar shows its numbers", pg.is_visible("#insTimeChart .i-tip") and "Total" in pg.inner_text("#insTimeChart .i-tip"))
    pg.screenshot(path=str(SHOTS / "r2d-02-insights-ipad.png"), full_page=True)
    pg.mouse.click(10, 300)
    check("tap elsewhere hides it", pg.is_hidden("#insTimeChart .i-tip"))
    pg.click("#insCats summary")
    check("Show numbers table", pg.locator("#insCats tbody tr").count() == 5)

    pg.select_option("#insSeason", "spring-2026"); pg.wait_for_timeout(100)
    check("pick another season", "1 practice in Spring 26" in pg.inner_text("#insScope"))
    pg.click("#insFilters .chip[data-v=all]"); pg.wait_for_timeout(100)
    check("all time (future practice left out)", "3 practices in all time" in pg.inner_text("#insScope"))
    pg.click("#insFilters .chip[data-v='4w']"); pg.wait_for_timeout(100)
    check("last 4 weeks", "2 practices in the last 4 weeks" in pg.inner_text("#insScope"))
    pg.reload(); wait_loaded(pg)
    check("time frame remembered", pg.get_attribute("#insFilters .chip[data-v='4w']", "aria-pressed") == "true")
    ctx.close()

    ctx, pg = open_app(b, errors, "insights", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.evaluate(f"""TL.save('drills',{{id:'tdrillA00000000000001',name:'Test Drill With A Long Name For Phones',cats:['Mental'],skills:['Teamwork'],minutes:20}});
      TL.save('practices',{{completedAt:1,date:'{D(1)}',length:60,blocks:[{{id:'a',drillId:'tdrillA00000000000001',title:'x',minutes:25}}]}})""")
    pg.wait_for_timeout(300); pg.click("#insFilters .chip[data-v=all]"); pg.wait_for_timeout(150)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    check("phone: five tabs fit", pg.evaluate("[...document.querySelectorAll('.tab')].every(t=>t.getBoundingClientRect().right<=innerWidth)"))
    pg.screenshot(path=str(SHOTS / "r2d-03-insights-phone-dark.png"), full_page=True)
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
