"""Shared setup for the tab tests: a page that acts as if the owner is signed in.

Google sign-in can't run here, so js/cloud.js is served with one change: instead of waiting for
Firebase Auth, it runs its normal "owner signed in" code with a stand-in user. Everything after that is
the real app: real Firestore SDK, real offline cache (IndexedDB). The Firestore server is blocked, so
writes stay on the device exactly as they do at the field without signal; that is enough to test the tabs.
"""
import os
from pathlib import Path

BASE = os.environ.get("TL_URL", "http://localhost:8766/")
SDK = Path(os.environ.get("FIREBASE_SDK_DIR", "/home/claude/work/fb/package"))
ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(__file__).parent
OWNER = "kyleoday@gmail.com"

fails = []
def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name, flush=True)
    if not ok: fails.append(name)

def finish():
    print("ALL PASS" if not fails else f"{len(fails)} FAILED: " + "; ".join(fails))
    return 1 if fails else 0

HOOK = "onAuthStateChanged(auth, async user => {"

def patched_cloud():
    src = (ROOT / "js/cloud.js").read_text()
    assert HOOK in src, "cloud.js changed: update tests/harness.py"
    src = src.replace(HOOK, "const __signedIn = (async user => {")
    return src + f'\n__signedIn({{ uid: "test-owner", email: "{OWNER}", emailVerified: true }});\n'

def route(ctx):
    def sdk(r):
        f = SDK / r.request.url.rsplit("/", 1)[1]
        r.fulfill(path=str(f), content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}) if f.exists() else r.abort()
    ctx.route("https://www.gstatic.com/firebasejs/**", sdk)
    ctx.route("**/js/cloud.js", lambda r: r.fulfill(body=patched_cloud(), content_type="text/javascript"))
    ctx.route("https://firestore.googleapis.com/**", lambda r: r.abort())

def open_app(browser, errors, tab="plan", **kw):
    """New context and page, signed in, on the given tab, with data loaded."""
    ctx = browser.new_context(**kw)
    route(ctx)
    # Skip the crest splash: pretend the app was used a minute ago.
    ctx.add_init_script("localStorage.setItem('tl.lastActive', String(Date.now()-60000))")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(BASE + "#" + tab)
    wait_loaded(pg)
    return ctx, pg

def wait_loaded(pg):
    pg.wait_for_function("window.TL && TL.data && ['drills','practices','notes','boards','templates','settings'].every(c=>TL.data.loaded[c])", timeout=30000)
    pg.wait_for_timeout(100)

def go(pg, tab):
    pg.click(f".tab[data-tab={tab}]")
    pg.wait_for_function(f"location.hash.startsWith('#{tab}')")
    pg.wait_for_timeout(80)

def real_errors(errors):
    return [e for e in errors if "Failed to fetch" not in e and "network" not in e.lower()]

def tap(pg, sel):
    """Click after scrolling the element to the middle of the screen (the fixed tab bar covers the bottom edge)."""
    pg.locator(sel).first.evaluate("e=>e.scrollIntoView({block:'center'})")
    pg.click(sel)
