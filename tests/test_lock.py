"""Lock a practice so the plan can't be changed by accident (round 7)."""
import sys
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "plan", viewport={"width": 1180, "height": 820})
    nxt = pg.evaluate("(()=>{const d=new Date();d.setDate(d.getDate()+3);return d.toISOString().slice(0,10)})()")
    pg.evaluate(f"""TL.save('practices',{{id:'testlock0000000000001',date:'{nxt}',length:60,theme:'test lock theme',blocks:[
        {{id:'a',title:'Test Lock A',minutes:20,actualSec:900,extraSec:60}},{{id:'b',title:'Test Lock B',minutes:10}}]}});
      TL.save('templates',{{id:'testlocktemplate00001',name:'Test Saved',length:30,blocks:[{{id:'x',title:'Test X',minutes:30}}]}})""")
    pg.wait_for_timeout(250)
    pg.evaluate("location.hash='plan/testlock0000000000001'"); pg.wait_for_selector("#planLock")
    check("Lock button on the practice", pg.inner_text("#planLock").strip() == "Lock")
    pg.click("#planLock"); pg.wait_for_timeout(300)
    check("locking saves at once", pg.evaluate("TL.byId('practices','testlock0000000000001').locked") is True)
    check("banner says it's locked", pg.is_visible("#lockBanner"))
    dis = pg.evaluate("""['pDate','pStart','pSeason','pTheme'].map(id=>document.getElementById(id).disabled)
        .concat([...document.querySelectorAll('#planBlocks input,#planBlocks textarea,#planBlocks [aria-label="Remove block"],#planBlocks [aria-label="Move down"]')].map(e=>e.disabled))""")
    check("every planning control is off", all(dis) and len(dis) > 8)
    check("no adding blocks or Delete while locked", pg.is_hidden("#planPick") and pg.locator("#planDelete").count() == 0)
    check("timer, Copy and Save To Library still work", pg.is_enabled("#planStart") and pg.is_enabled("#planCopy") and pg.is_enabled("#planSave"))
    pg.screenshot(path=str(SHOTS / "lock-01-locked-ipad.png"))
    # stays locked after leaving and reopening the app
    pg.click("#planBack"); pg.wait_for_timeout(200)
    check("list shows it's locked", "Locked" in pg.inner_text("#planBody .practice-card"))
    pg.reload(); wait_loaded(pg)
    pg.evaluate("location.hash='plan/testlock0000000000001'"); pg.wait_for_selector("#planLock")
    check("still locked after reopening", pg.is_disabled("#pTheme") and pg.inner_text("#planLock").strip() == "Unlock")
    # loading a saved practice can't overwrite a locked one
    go(pg, "library"); pg.click(".lib-switch a[data-sub=saved]"); pg.wait_for_selector("#savedList")
    pg.click("#savedList .load-btn")
    check("locked practice can't be filled from the Library", "Locked" in pg.inner_text("#loadUpcoming") and pg.locator("#loadUpcoming [data-mode]").count() == 0)
    pg.click("dialog.load-sheet .ghost")
    # copy of a locked (and timed) practice is unlocked and has no old times
    pg.evaluate("location.hash='plan/testlock0000000000001'"); pg.wait_for_selector("#planCopy")
    pg.click("#planCopy"); pg.wait_for_timeout(700)
    c = pg.evaluate("TL.data.practices.find(p=>p.id!=='testlock0000000000001')")
    check("Copy is unlocked, without the old run times", c and not c.get("locked") and all("actualSec" not in x and "extraSec" not in x for x in c["blocks"]))
    check("copy can be edited", pg.is_enabled("#pTheme"))
    # unlock
    pg.evaluate("location.hash='plan/testlock0000000000001'"); pg.wait_for_selector("#planLock")
    pg.click("#planLock"); pg.wait_for_timeout(300)
    check("unlock makes it editable again", pg.is_enabled("#pTheme") and pg.is_visible("#planPick") and pg.is_visible("#planDelete")
          and not pg.evaluate("TL.byId('practices','testlock0000000000001').locked"))
    ctx.close()

    ctx, pg = open_app(b, errors, "plan", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.evaluate("TL.save('practices',{id:'testlock0000000000001',date:TL.today(),length:60,locked:true,blocks:[{id:'a',title:'Test',minutes:20}]})")
    pg.wait_for_timeout(200); pg.evaluate("location.hash='plan/testlock0000000000001'"); pg.wait_for_selector("#planLock")
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    check("phone: lock button big enough", pg.evaluate("document.getElementById('planLock').getBoundingClientRect().height>=44"))
    pg.screenshot(path=str(SHOTS / "lock-02-phone-dark.png"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
