"""Shell tests: splash, sign-in gate, tabs, settings, offline. See tests/README.md."""
import os, sys, time, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get("TL_URL", "http://localhost:8766/")
SDK = Path(os.environ.get("FIREBASE_SDK_DIR", "/home/claude/work/fb/package"))
SHOTS = Path(__file__).parent
fails = []
def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)
    if not ok: fails.append(name)

def route_sdk(ctx):
    def handle(route):
        f = SDK / route.request.url.rsplit("/", 1)[1]
        route.fulfill(path=str(f), content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}) if f.exists() else route.abort()
    ctx.route("https://www.gstatic.com/firebasejs/**", handle)

with sync_playwright() as p:
    b = p.chromium.launch()
    errors = []

    def new(**kw):
        ctx = b.new_context(**kw); route_sdk(ctx)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        return ctx, pg

    # 1. First ever open: crest splash, then the sign-in gate (nobody signed in).
    ctx, pg = new(viewport={"width": 820, "height": 1180})
    pg.goto(BASE)
    check("splash shows on first open", pg.evaluate("document.documentElement.classList.contains('splash-on')"))
    pg.wait_for_timeout(300); pg.screenshot(path=str(SHOTS / "01-splash-ipad.png"))
    pg.wait_for_timeout(2300)
    check("splash gone after ~2 s", not pg.evaluate("document.documentElement.classList.contains('splash-on')"))
    pg.wait_for_selector("#gate:not([hidden])", timeout=8000)
    check("sign-in gate shown when signed out", pg.is_visible("#signIn"))
    check("gate message", "Sign in" in pg.inner_text("#gateMsg"))
    pg.screenshot(path=str(SHOTS / "02-gate-ipad.png"))
    check("Cloud exposed", pg.evaluate("!!window.Cloud && typeof Cloud.col==='function'"))
    check("opens on Plan the first time", pg.evaluate("location.hash") == "#plan")

    # 2. Tabs (gate hidden by hand; real data needs the owner's sign-in).
    pg.evaluate("document.getElementById('gate').hidden=true")
    for t in ["library", "board", "notes", "plan"]:
        pg.click(f".tab[data-tab={t}]")
        pg.wait_for_function(f"location.hash==='#{t}'"); pg.wait_for_timeout(50)
        vis = pg.evaluate("[...document.querySelectorAll('.view')].filter(v=>!v.hidden).map(v=>v.dataset.tab)")
        check(f"tab {t} shows only its view", vis == [t])
    pg.click(".tab[data-tab=library]")
    pg.screenshot(path=str(SHOTS / "03-library-ipad.png"))

    # 3. Settings sheet and splash setting.
    pg.click("#acctBtn")
    check("settings opens", pg.is_visible("#acct"))
    check("no install row on a desktop test browser", pg.is_hidden("#installRow"))
    pg.select_option("#splashHours", "6")
    check("splash hours saved", pg.evaluate("JSON.parse(localStorage.getItem('tl.settings')).splashHours") == 6)
    pg.screenshot(path=str(SHOTS / "04-settings-ipad.png"))
    pg.click("#acct button[value=close]")
    pg.evaluate("localStorage.setItem('tl.settings','{}')")

    # Leaving the page (pagehide) records "last active", like closing the app does, so a test that
    # pretends the app was closed earlier sets the time in a script that runs as the page opens.
    seq = [0]
    def reopen(last):
        seq[0] += 1; k = f"tlt{seq[0]}"
        pg.add_init_script(f"if(!sessionStorage.getItem('{k}')){{sessionStorage.setItem('{k}','1');localStorage.setItem('tl.lastActive','{last}')}}")
        pg.reload()

    # 4. Reopen 10 minutes later the same day: no splash, last tab (Library).
    now = int(time.time() * 1000)
    # (just after midnight, "10 minutes ago" is yesterday, which rightly shows the crest; stay within today)
    midnight = int(datetime.datetime.combine(datetime.date.today(), datetime.time()).timestamp() * 1000)
    reopen(max(now - 10*60000, midnight + 1000))
    check("no splash after 10 min away", not pg.evaluate("document.documentElement.classList.contains('splash-on')"))
    check("reopens on last tab used", pg.evaluate("location.hash") == "#library")

    # 5. Away 4 hours (same day): splash again. Yesterday: splash again.
    reopen(now - 4*3600000)
    check("splash after 4 h away", pg.evaluate("document.documentElement.classList.contains('splash-on')"))
    reopen(now - 24*3600000 + 60000)
    check("splash on first open of a new day", pg.evaluate("document.documentElement.classList.contains('splash-on')"))
    pg.click("#splash"); pg.wait_for_timeout(600)
    check("tap skips the splash", not pg.evaluate("document.documentElement.classList.contains('splash-on')"))

    # 6. Coming back to the app after 4 h (no reload): splash shows on resume.
    pg.evaluate(f"localStorage.setItem('tl.lastActive','{now - 4*3600000}')")
    pg.evaluate("""Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});
                   document.dispatchEvent(new Event('visibilitychange'))""")
    check("splash on resume after being away", pg.evaluate("document.documentElement.classList.contains('splash-on')"))
    pg.wait_for_timeout(2400)

    # 7. Offline: after one visit, the shell loads with no connection.
    pg.wait_for_function("navigator.serviceWorker.controller!==null", timeout=10000)
    ctx.set_offline(True)
    pg.reload()
    check("loads offline", pg.inner_text(".brand-name") == "Touchline Football")
    pg.wait_for_selector("#gate:not([hidden])", timeout=8000)
    check("sign-in still offered offline (SDK from cache)", pg.is_visible("#signIn") and pg.evaluate("!!window.Cloud"))
    ctx.close()

    # 8. Phone, dark mode, signed-out gate and a tab.
    ctx, pg = new(viewport={"width": 412, "height": 915}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.goto(BASE); pg.wait_for_timeout(2400)
    pg.screenshot(path=str(SHOTS / "05-gate-phone-dark.png"))
    pg.evaluate("document.getElementById('gate').hidden=true")
    pg.click(".tab[data-tab=board]"); pg.wait_for_function("location.hash==='#board'"); pg.wait_for_timeout(100)
    pg.screenshot(path=str(SHOTS / "06-board-phone-dark.png"))
    ctx.close()

    # 9. Wrong account message (simulated through the same hook cloud.js uses).
    ctx, pg = new(viewport={"width": 412, "height": 915})
    pg.goto(BASE); pg.wait_for_timeout(2400)
    pg.evaluate("TL.showGate('Touchline is private. someone@example.com can\\'t open it.',{wrongAccount:true})")
    check("wrong account: only Use A Different Account", pg.is_hidden("#signIn") and pg.is_visible("#signOutGate"))
    ctx.close()

    # 10. Manifest.
    ctx, pg = new()
    m = pg.goto(BASE + "manifest-v4.webmanifest").json()
    check("manifest names", m["short_name"] == "Touchline" and m["name"] == "Touchline Football")
    check("manifest has maskable icon", any(i.get("purpose") == "maskable" for i in m["icons"]))
    ctx.close()

    b.close()
    real = [e for e in errors if "Failed to fetch" not in e and "network" not in e.lower()]
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)

print("ALL PASS" if not fails else f"{len(fails)} FAILED")
sys.exit(1 if fails else 0)
