"""Two classes of tags: Big 4 and Your Tags; Manage Tags; Insights views (round 3b)."""
import sys, re, datetime
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

D = lambda n: (datetime.date.today() - datetime.timedelta(days=n)).isoformat()
with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "library", viewport={"width": 1180, "height": 900})
    pg.click("#libAddFirst")
    sh = pg.locator("dialog.drill-sheet")
    check("Big 4 offered", sh.locator(".chips[aria-label=Categories] .chip").all_inner_texts() == ["Physical", "Technical", "Tactical", "Psychological"])
    check("Your Tags start empty (no preset tags)", sh.locator(".chips[aria-label='Your Tags'] .chip").count() == 0 and "None yet" in sh.inner_text())
    sh.get_by_label("Name").fill("Test Tag Item")
    sh.locator(".chips[aria-label=Categories] .chip[data-v=Technical]").click()
    for tg in ["test first touch", "test 1v1"]:
        sh.get_by_label("New tag").fill(tg); sh.get_by_role("button", name="Add", exact=True).click()
    sh.get_by_label("New tag").fill("TEST 1V1"); sh.get_by_role("button", name="Add", exact=True).click()   # same tag, different case
    sh.get_by_label("Minutes").fill("20")
    pg.screenshot(path=str(SHOTS / "r3b-01-editor.png"))
    sh.locator("#drillSave").click(); pg.wait_for_timeout(200)
    check("own tags saved, no duplicate by case", sorted(pg.evaluate("TL.data.drills[0].skills")) == ["test 1v1", "test first touch"])
    pg.click("#libAdd"); sh = pg.locator("dialog.drill-sheet")
    check("a new item offers the tags you've made", sh.locator(".chips[aria-label='Your Tags'] .chip").count() == 2)
    sh.get_by_label("Name").fill("Test Tag Item Two"); sh.locator(".chips[aria-label='Your Tags'] .chip[data-v='test 1v1']").click()
    sh.get_by_label("Minutes").fill("10"); sh.locator("#drillSave").click(); pg.wait_for_timeout(200)

    # Manage Tags: rename, merge, delete; changes reach practices' copies too.
    pg.evaluate(f"""TL.save('practices',{{id:'tagpractice0000000001',completedAt:1,date:'{D(1)}',length:60,blocks:[
        {{id:'a',drillId:TL.data.drills.find(d=>d.name==='Test Tag Item').id,title:'x',minutes:20,cats:['Technical'],skills:['test first touch','test 1v1']}},
        {{id:'b',drillId:'gone00000000000000001',title:'Deleted item',minutes:15,cats:['Mental'],skills:['test 1v1']}}]}})""")
    pg.wait_for_timeout(200)
    pg.click("#libTags")
    rows = pg.locator("#tagList .tag-row")
    check("Manage Tags lists tags with counts", rows.count() == 2 and "2 items" in pg.inner_text("#tagList"))
    rows.nth(0).locator("input").fill("test one v one"); rows.nth(0).locator("[data-act=rename]").click(); pg.wait_for_timeout(400)
    check("rename on every item", all("test one v one" in d["skills"] for d in pg.evaluate("TL.data.drills")))
    check("rename reaches practice copies", pg.evaluate("TL.byId('practices','tagpractice0000000001').blocks[1].skills") == ["test one v one"])
    pg.locator("#tagList .tag-row").nth(1).locator("input").fill("Test First Touch"); pg.locator("#tagList .tag-row").nth(1).locator("[data-act=rename]").click(); pg.wait_for_timeout(400)
    check("renaming to an existing tag merges", pg.evaluate("TL.data.drills.find(d=>d.name==='Test Tag Item').skills") == ["test first touch"])
    pg.screenshot(path=str(SHOTS / "r3b-02-manage-tags.png"))
    pg.click("dialog.tags-sheet .primary")

    # Insights: two views.
    go(pg, "insights")
    pg.click("#insFilters .chip[data-v=all]"); pg.wait_for_timeout(150)
    check("Insights opens on Big 4", pg.get_attribute(".i-view [data-view=big4]", "aria-pressed") == "true" and pg.is_visible("#insCats") and pg.is_hidden("#insSkills"))
    pg.click(".i-view [data-view=tags]"); pg.wait_for_timeout(150)
    check("Your Tags view: its own charts", pg.is_visible("#insSkills") and pg.is_visible("#insTagTime") and pg.locator("#insCats").count() == 0)
    txt = pg.inner_text("#insSkills")
    check("time by tag uses full block minutes", "test first touch" in txt and "35 min" in txt)
    check("tag over time chart drawn", pg.locator("#insTagChart svg .i-stack path").count() >= 1)
    pg.screenshot(path=str(SHOTS / "r3b-03-insights-tags.png"), full_page=True)
    pg.reload(); wait_loaded(pg)
    check("view remembered", pg.get_attribute(".i-view [data-view=tags]", "aria-pressed") == "true")
    # Delete a tag: it disappears everywhere.
    go(pg, "library"); pg.click("#libTags")
    pg.locator("#tagList .tag-row [data-act=delete]").first.click(); pg.wait_for_timeout(400)
    check("delete removes the tag everywhere", pg.evaluate("TL.data.drills.every(d=>!(d.skills||[]).length)")
          and pg.evaluate("TL.byId('practices','tagpractice0000000001').blocks.every(b=>!(b.skills||[]).length)"))
    ctx.close()

    ctx, pg = open_app(b, errors, "insights", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.evaluate(f"""TL.save('drills',{{id:'tdx000000000000000001',name:'Test',cats:['Mental'],skills:['test tag'],minutes:20}});
      TL.save('practices',{{completedAt:1,date:'{D(1)}',length:60,blocks:[{{id:'a',drillId:'tdx000000000000000001',title:'x',minutes:25}}]}})""")
    pg.wait_for_timeout(300); pg.click(".i-view [data-view=tags]"); pg.click("#insFilters .chip[data-v=all]"); pg.wait_for_timeout(150)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    pg.screenshot(path=str(SHOTS / "r3b-04-insights-tags-phone.png"), full_page=True)
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
