"""A new Library item can get a board straight away (bug 2026-12-01 9:37 PM: the board option only
appeared after saving and reopening the item). Covers the Plan tab's New Library Item and the Library tab."""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 820})
    nxt = pg.evaluate("(()=>{const d=new Date();d.setDate(d.getDate()+2);return d.toISOString().slice(0,10)})()")
    pg.evaluate(f"TL.save('practices',{{id:'testdrillboard0000001',date:'{nxt}',length:60,theme:'Board bug',blocks:[]}})")
    pg.wait_for_timeout(250)
    pg.evaluate("location.hash='plan/testdrillboard0000001'"); pg.wait_for_selector("#planPick")
    pg.click("#planPick"); pg.wait_for_selector("#pickNew"); pg.click("#pickNew")
    pg.wait_for_selector("dialog.drill-sheet #drillBoard")
    check("new item offers a board before saving", pg.inner_text("#drillBoard").strip() == "Save And Draw A Board")
    pg.screenshot(path=str(SHOTS / "drillboard-01-new-item.png"))
    pg.click("#drillBoard"); pg.wait_for_timeout(200)
    check("still needs a name first", pg.is_visible("dialog.drill-sheet") and "name" in pg.inner_text("dialog.drill-sheet .error"))
    pg.fill("dialog.drill-sheet input[type=text]", "Test Rondo")
    pg.click("#drillBoard"); pg.wait_for_selector("#boardSvg"); pg.wait_for_timeout(400)
    st = pg.evaluate("""(()=>{const id=location.hash.split('/')[1],bd=TL.byId('boards',id),d=TL.data.drills.find(x=>x.name==='Test Rondo');
        return {bd:!!bd,name:bd&&bd.name,goes:bd&&d&&bd.drillId===d.id,open:document.querySelectorAll('dialog[open]').length,
          block:(TL.byId('practices','testdrillboard0000001').blocks||[]).some(x=>x.title==='Test Rondo'||x.drillId===(d&&d.id))}})()""")
    check("item saved and a board opened for it", st["bd"] and st["goes"] and st["name"] == "Test Rondo")
    check("item also went into the practice", st["block"])
    check("no sheets left open over the board", st["open"] == 0)
    check("back button returns to the practice", pg.inner_text("#boardBack").strip() == "Back To Practice")
    pg.screenshot(path=str(SHOTS / "drillboard-02-board.png"))
    pg.click("#boardBack"); pg.wait_for_selector("#planPick")
    check("back in the practice", pg.evaluate("location.hash") == "#plan/testdrillboard0000001")
    # an existing item opened from the practice: its board list and New Board For This
    pg.click("#planBlocks .link-btn"); pg.wait_for_selector("dialog.drill-sheet #drillBoard")
    check("saved item lists its board", "Test Rondo" in pg.inner_text("dialog.drill-sheet .mini-list"))
    check("saved item still has New Board For This", pg.inner_text("#drillBoard").strip() == "New Board For This")
    pg.click("dialog.drill-sheet .mini-list button"); pg.wait_for_selector("#boardSvg")
    check("opening its board also comes back to the practice", pg.inner_text("#boardBack").strip() == "Back To Practice")
    # from the Library tab
    go(pg, "library"); pg.click("#libAdd"); pg.wait_for_selector("dialog.drill-sheet #drillBoard")
    pg.fill("dialog.drill-sheet input[type=text]", "Test Library Game")
    pg.click("#drillBoard"); pg.wait_for_selector("#boardSvg"); pg.wait_for_timeout(300)
    check("Library: item saved and board opened", pg.evaluate("TL.data.drills.some(d=>d.name==='Test Library Game')") and
          pg.evaluate("TL.byId('boards',location.hash.split('/')[1]).name") == "Test Library Game")
    check("Library: back button returns to the Library", pg.inner_text("#boardBack").strip() == "Back To Library")
    pg.click("#boardBack"); pg.wait_for_selector("#libAdd")
    check("back in the Library", pg.evaluate("location.hash") == "#library")
    # the Board tab's own list still says All Boards
    go(pg, "board"); pg.click(".board-card"); pg.wait_for_selector("#boardSvg")
    check("from the Board tab it's All Boards", pg.inner_text("#boardBack").strip() == "All Boards")
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
