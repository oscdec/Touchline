"""Notes tab as a running notepad, and Practice Notes kept with each practice (round 9)."""
import sys, re
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

def texts(pg): return pg.eval_on_selector_all("#notesList .note-text", "e=>e.map(x=>x.textContent)")

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "notes", viewport={"width": 1180, "height": 820})
    check("starts empty: no notes added by the app", pg.evaluate("TL.data.notes.length") == 0)
    check("empty state explains the notepad", "Your Notepad" in pg.inner_text("#notesBody"))
    check("no practice picker on the notepad", pg.locator("#notePractice").count() == 0)
    check("Save Note disabled until there's text", pg.is_disabled("#noteAdd"))
    pg.fill("#noteText", "test thought one"); pg.click("#noteAdd"); pg.wait_for_timeout(150)
    pg.fill("#noteText", "test thought two\nsecond line"); pg.click("#noteAdd"); pg.wait_for_timeout(150)
    check("newest first", texts(pg) == ["test thought two\nsecond line", "test thought one"])
    n = pg.evaluate("TL.data.notes.find(n=>n.text==='test thought one')")
    check("a note is just text (no practice)", "practiceId" not in n)
    pg.click("#notesList .note:has-text('test thought one') .pin-btn"); pg.wait_for_timeout(150)
    check("pinned goes to the top", texts(pg)[0] == "test thought one")
    pg.fill("#notesSearch", "second"); pg.wait_for_timeout(80)
    check("search", texts(pg) == ["test thought two\nsecond line"])
    pg.fill("#notesSearch", "")
    pg.click("#notesList .note-body:has-text('test thought two')")
    pg.locator("dialog.note-sheet textarea").fill("test thought two edited"); pg.click("#noteSave"); pg.wait_for_timeout(150)
    check("edit", "test thought two edited" in texts(pg))
    pg.click("#notesList .note-body:has-text('test thought two edited')"); pg.click("dialog.note-sheet .danger"); pg.wait_for_timeout(150)
    check("delete", len(texts(pg)) == 1)
    pg.click(".toast-btn"); pg.wait_for_timeout(150)
    check("undo", len(texts(pg)) == 2)
    pg.screenshot(path=str(SHOTS / "notes-01-notepad.png"))

    # Older notes tied to a practice move into that practice's notes, once (test data only).
    pg.evaluate("""TL.save('practices',{id:'testnotespast00000001',date:'2026-11-20',length:60,theme:'Test Past',notes:'already here',blocks:[]});
      TL.save('notes',{id:'oldnote00000000000001',text:'test old practice note A',practiceId:'testnotespast00000001',createdAt:1000});
      TL.save('notes',{id:'oldnote00000000000002',text:'test old practice note B',practiceId:'testnotespast00000001',createdAt:2000})""")
    pg.wait_for_timeout(800)
    pn = pg.evaluate("TL.byId('practices','testnotespast00000001').notes")
    check("old practice notes moved into the practice, oldest first", pn == "already here\n\ntest old practice note A\n\ntest old practice note B")
    check("and left the notepad", "test old practice note A" not in pg.inner_text("#notesBody") and pg.evaluate("TL.data.notes.length") == 2)

    # Practice Notes beside the plan; the last practice's notes show when building the next one.
    go(pg, "plan"); tap(pg, "#planAdd"); pg.wait_for_selector("#practiceNotes")
    check("Practice Notes box beside the plan", pg.is_visible("#practiceNotes") and "Practice Notes" in pg.inner_text("#planSide"))
    check("notes from the last practice shown", "test old practice note B" in pg.inner_text("#sideLast") and "Test Past" in pg.inner_text("#sideLast"))
    pg.fill("#practiceNotes", "test this practice note"); pg.wait_for_timeout(700)
    pid = pg.evaluate("location.hash.split('/')[1]")
    check("practice notes saved with the practice", pg.evaluate(f"TL.byId('practices','{pid}').notes") == "test this practice note")
    check("practice notes don't go in the notepad", pg.evaluate("TL.data.notes.length") == 2)
    pg.click("#planLock"); pg.wait_for_timeout(200)
    check("practice notes still editable when locked", pg.is_enabled("#practiceNotes"))
    pg.click("#planLock"); pg.wait_for_timeout(200)
    pg.click("#planCopy"); pg.wait_for_selector("#practiceNotes"); pg.wait_for_timeout(300)
    check("a copy starts with empty notes", pg.input_value("#practiceNotes") == "")
    pg.screenshot(path=str(SHOTS / "notes-02-practice-notes.png"))
    pg.reload(); wait_loaded(pg)
    check("notepad kept after reopening", pg.evaluate("TL.data.notes.length") == 2)
    ctx.close()

    ctx, pg = open_app(b, errors, "notes", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.fill("#noteText", "test phone thought long enough to wrap onto a second line on a narrow phone screen"); pg.click("#noteAdd"); pg.wait_for_timeout(150)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('#notesBody button, #notesBody input, #notesBody textarea')]
        .filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,70))""")
    check("phone: touch targets at least 44 px" + (f" ({small[:3]})" if small else ""), not small)
    pg.screenshot(path=str(SHOTS / "notes-03-phone-dark.png"))
    ctx.close()
    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)
sys.exit(finish())
