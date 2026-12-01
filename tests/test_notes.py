"""Notes tab tests (signed in through tests/harness.py). Run: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/test_notes.py"""
import sys, re
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

def note_texts(pg, scope="#notesList"):
    return pg.eval_on_selector_all(f"{scope} .note-text", "e=>e.map(x=>x.textContent)")
def groups(pg):
    return pg.eval_on_selector_all("#notesList .section-title", "e=>e.map(x=>x.textContent)")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "notes", viewport={"width": 1180, "height": 820})

    check("starts empty: no notes added by the app", pg.evaluate("TL.data.notes.length") == 0)
    check("empty state shown", "No Notes Yet" in pg.inner_text("#notesBody"))
    check("Save Note disabled until there's text", pg.is_disabled("#noteAdd"))
    check("no practices: defaults to No practice", pg.input_value("#notePractice") == "")
    pg.screenshot(path=str(SHOTS / "notes-01-empty-ipad.png"))

    pg.fill("#noteText", "test note one")
    pg.click("#noteAdd"); pg.wait_for_timeout(200)
    check("note saved and listed", note_texts(pg) == ["test note one"] and groups(pg) == ["No practice"])
    check("composer cleared", pg.input_value("#noteText") == "")

    # Test practices (test data only): one earlier, one today.
    pg.evaluate("""TL.save('practices',{date:'2026-11-20',length:60,theme:'test past',blocks:[]});
                   TL.save('practices',{date:TL.today(),length:60,theme:'test today',blocks:[]})""")
    pg.wait_for_timeout(250)
    today_id = pg.evaluate("TL.data.practices.find(p=>p.theme==='test today').id")
    past_id = pg.evaluate("TL.data.practices.find(p=>p.theme==='test past').id")
    check("new note defaults to today's practice", pg.input_value("#notePractice") == today_id)
    pg.fill("#noteText", "test note two"); pg.click("#noteAdd"); pg.wait_for_timeout(200)
    pg.select_option("#notePractice", past_id); pg.fill("#noteText", "test note past"); pg.click("#noteAdd"); pg.wait_for_timeout(200)
    g = groups(pg)
    check("grouped by practice, latest first, then no practice", len(g) == 3 and "test today" in g[0] and "test past" in g[1] and g[2] == "No practice")

    # Pin.
    pg.click("#notesList .note:has-text('test note one') .pin-btn"); pg.wait_for_timeout(200)
    check("pinned group on top", groups(pg)[0] == "Pinned" and note_texts(pg)[0] == "test note one")

    # Filter and search.
    pg.select_option("#notesFilter", past_id); pg.wait_for_timeout(50)
    check("filter by practice", note_texts(pg) == ["test note past"])
    pg.select_option("#notesFilter", "pinned"); check("filter pinned", note_texts(pg) == ["test note one"])
    pg.select_option("#notesFilter", "")
    pg.fill("#notesSearch", "two"); pg.wait_for_timeout(50)
    check("search", note_texts(pg) == ["test note two"])
    pg.fill("#notesSearch", "")

    # Edit: text and practice.
    pg.click("#notesList .note-body:has-text('test note two')")
    sh = pg.locator("dialog.note-sheet")
    sh.locator("textarea").fill("test note two edited")
    sh.locator("select").select_option("")
    sh.locator("#noteSave").click(); pg.wait_for_timeout(200)
    n = pg.evaluate("TL.data.notes.find(n=>n.text.startsWith('test note two'))")
    check("edit saved", n["text"] == "test note two edited" and n["practiceId"] is None)

    # Delete with Undo.
    pg.click("#notesList .note-body:has-text('test note past')")
    pg.click("dialog.note-sheet .danger"); pg.wait_for_timeout(200)
    check("deleted", "test note past" not in note_texts(pg))
    pg.click(".toast-btn"); pg.wait_for_timeout(200)
    check("undo restores", "test note past" in note_texts(pg))
    pg.screenshot(path=str(SHOTS / "notes-02-list-ipad.png"), full_page=True)

    # Beside the planner: build the next practice (tomorrow).
    go(pg, "plan")
    tap(pg, "#planAdd"); pg.wait_for_selector("#planSide .side-head")
    pg.evaluate("""(()=>{const d=new Date();d.setDate(d.getDate()+1);const s=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
                  const i=document.getElementById('pDate');i.value=s;i.dispatchEvent(new Event('change'))})()""")
    pg.wait_for_timeout(800)
    side = pg.inner_text("#planSide")
    # Today's practice now has no notes (note two moved off it), so "last practice" with notes is the past one.
    check("planner shows notes from the last practice that has notes", "test past" in side and "test note past" in side)
    check("planner shows pinned notes", "Pinned" in side and "test note one" in side)
    pg.fill("#planNoteText", "test note for next"); pg.click("#planNoteAdd"); pg.wait_for_timeout(300)
    check("add a note from the planner", "test note for next" in pg.inner_text("#sideMine"))
    new_id = pg.evaluate("location.hash.split('/')[1]")
    check("note tied to this practice", pg.evaluate(f"TL.data.notes.find(n=>n.text==='test note for next').practiceId") == new_id)
    check("no stray 'null' text", not re.search(r"\bnull\b|undefined", pg.inner_text("body")))
    pg.screenshot(path=str(SHOTS / "notes-03-planner-side-ipad.png"))
    check("side panel beside the plan on iPad landscape",
          pg.evaluate("document.getElementById('planSide').getBoundingClientRect().left > document.getElementById('planBlocks').getBoundingClientRect().right"))
    go(pg, "notes")
    check("planner note appears in Notes tab", "test note for next" in note_texts(pg))
    pg.reload(); wait_loaded(pg)
    check("kept after reopening", len(note_texts(pg)) == 4)
    ctx.close()

    # Phone, dark.
    ctx, pg = open_app(b, errors, "notes", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.fill("#noteText", "test phone note that is long enough to wrap onto a second line on a narrow screen")
    pg.click("#noteAdd"); pg.wait_for_timeout(200)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('#notesBody button, #notesBody input, #notesBody select, #notesBody textarea')]
        .filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,70))""")
    check("phone: touch targets at least 44 px" + (f" ({small[:3]})" if small else ""), not small)
    pg.screenshot(path=str(SHOTS / "notes-04-phone-dark.png"))
    go(pg, "plan"); tap(pg, "#planAddFirst"); pg.wait_for_selector("#planSide .side-head")
    check("phone: notes panel below the plan", pg.evaluate("document.getElementById('planSide').getBoundingClientRect().top > document.getElementById('planBlocks').getBoundingClientRect().bottom"))
    check("phone: pinned/last empty hint", "show here while you plan" in pg.inner_text("#planSide"))
    ctx.close()

    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)

sys.exit(finish())
