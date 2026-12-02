"""Big 4 "Mental" renamed "Psychological" (2026-12-02): old data shows the new name and is rewritten once."""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "library", viewport={"width": 390, "height": 844})
    pg.evaluate("""window.__puts=[];const put=Cloud.put;Cloud.put=(c,id,d)=>{__puts.push([c,id,JSON.stringify(d)]);return put(c,id,d)};
      TL.save('drills',{id:'trename00000000000001',name:'Old Tagged Drill',type:'Drill',minutes:15,cats:['Mental','Physical'],skills:['focus']});
      TL.save('practices',{id:'trename00000000000002',date:TL.today(),completedAt:1,length:60,theme:'Old practice',
        blocks:[{id:'x',title:'Talk',minutes:10,cats:['Mental']},{id:'y',title:'Run',minutes:10,cats:['Physical']}]});
      TL.save('templates',{id:'trename00000000000003',name:'Old saved',blocks:[{id:'z',title:'Talk',minutes:5,cats:['Mental','Mental']}]});""")
    pg.wait_for_timeout(600)
    st = pg.evaluate("""({d:TL.byId('drills','trename00000000000001').cats,p:TL.byId('practices','trename00000000000002').blocks.map(b=>b.cats),
        t:TL.byId('templates','trename00000000000003').blocks[0].cats,
        rewrites:__puts.filter(x=>x[2].includes('Psychological')).map(x=>x[0]),
        left:JSON.stringify([TL.data.drills,TL.data.practices,TL.data.templates]).includes('Mental')})""")
    check("old Library item now Psychological", st["d"] == ["Psychological", "Physical"])
    check("old practice block now Psychological", st["p"] == [["Psychological"], ["Physical"]])
    check("old saved practice now Psychological (no doubles)", st["t"] == ["Psychological"])
    check("each old item rewritten in the cloud", sorted(set(st["rewrites"])) == ["drills", "practices", "templates"])
    check("no Mental left anywhere", not st["left"])
    pg.wait_for_timeout(300)
    n = pg.evaluate("__puts.length"); pg.wait_for_timeout(500)
    check("rewritten only once", pg.evaluate("__puts.length") == n)
    check("Library card shows Psychological", "Psychological" in pg.inner_text("#view-library") if pg.locator("#view-library").count() else "Psychological" in pg.inner_text("main[data-tab=library]"))
    check("no Mental on screen", "Mental" not in pg.inner_text("main[data-tab=library]"))
    pg.screenshot(path=str(SHOTS / "rename-01-library.png"))
    pg.locator("main[data-tab=library] .card", has_text="Old Tagged Drill").first.click()
    pg.wait_for_selector("dialog.drill-sheet")
    check("editor offers Psychological", pg.locator(".chips[aria-label=Categories] .chip").all_inner_texts() == ["Physical", "Technical", "Tactical", "Psychological"])
    check("and it's picked", pg.locator(".chips[aria-label=Categories] .chip[aria-pressed=true]", has_text="Psychological").count() == 1)
    pg.screenshot(path=str(SHOTS / "rename-02-editor.png"))
    pg.keyboard.press("Escape")
    go(pg, "insights"); pg.wait_for_timeout(400)
    txt = pg.inner_text("main[data-tab=insights]")
    check("Insights says Psychological, not Mental", "Psychological" in txt and "Mental" not in txt)
    pg.screenshot(path=str(SHOTS / "rename-03-insights.png"), full_page=True)
    ctx.close(); b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
