"""Library: items tagged "To Be Completed" first, then a line, then the rest; each part A to Z (2026-12-10)."""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "library", viewport={"width": 1180, "height": 820})
    pg.evaluate("""[['Apple Drill',[]],['Zebra Game',['To Be Completed']],['Mango Drill',['passing']],['Banana Drill',['to be completed','passing']],['Cherry Game',['To-Be Completed']]]
      .forEach(([n,s],i)=>TL.save('drills',{id:'testtodo0000000000'+(100+i),name:n,type:'Drill',skills:s}))""")
    pg.wait_for_timeout(500)
    names = lambda: pg.evaluate("[...document.querySelectorAll('#libList > li')].map(li=>li.id==='libDivider'?'---':li.querySelector('.card-title')?.textContent.trim())")
    got = names()
    check("To Be Completed first, A to Z, then a line, then the rest A to Z", got == ["Banana Drill", "Cherry Game", "Zebra Game", "---", "Apple Drill", "Mango Drill"])
    pg.screenshot(path=str(SHOTS / "libtodo-01-ipad.png"))
    pg.fill("#libSearch", "passing"); pg.wait_for_timeout(300)
    check("works with search too", names() == ["Banana Drill", "---", "Mango Drill"])
    pg.fill("#libSearch", "mango"); pg.wait_for_timeout(300)
    check("no line when only one part shows", names() == ["Mango Drill"])
    pg.fill("#libSearch", ""); pg.wait_for_timeout(300)
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
    box = pg.locator("#libDivider").bounding_box()
    check("the line spans the list on a phone", box and box["width"] > 300)
    pg.screenshot(path=str(SHOTS / "libtodo-02-phone.png"), full_page=True)
    ctx.close(); b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
