"""Board tab tests (signed in through tests/harness.py). Run: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/test_board.py"""
import sys, re
from playwright.sync_api import sync_playwright
from harness import open_app, go, check, finish, real_errors, wait_loaded, tap, SHOTS

def at(pg, x, y):
    """Screen position of pitch point (x, y)."""
    return pg.evaluate(f"""(()=>{{const g=document.querySelector('#boardSvg > g');const m=g.getScreenCTM();
        return [m.a*{x}+m.c*{y}+m.e, m.b*{x}+m.d*{y}+m.f]}})()""")
def tool(pg, k): pg.click(f".tool[data-tool={k}]")
def click_at(pg, x, y):
    sx, sy = at(pg, x, y); pg.mouse.click(sx, sy); pg.wait_for_timeout(30)
def drag(pg, pts):
    sx, sy = at(pg, *pts[0]); pg.mouse.move(sx, sy); pg.mouse.down()
    for p in pts[1:]:
        x, y = at(pg, *p); pg.mouse.move(x, y, steps=4)
    pg.mouse.up(); pg.wait_for_timeout(30)
def cur(pg):
    pg.wait_for_timeout(700)
    return pg.evaluate("TL.data.boards.find(b=>location.hash.endsWith(b.id))")
def n_items(pg, k=None):
    return pg.evaluate(f"document.querySelectorAll('#boardSvg .item').length") if not k else None

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx, pg = open_app(b, errors, "board", viewport={"width": 1180, "height": 820})
    check("starts empty: no boards added by the app", pg.evaluate("TL.data.boards.length") == 0)
    check("empty state offers Draw Your First Board", pg.is_visible("#boardAddFirst"))
    pg.screenshot(path=str(SHOTS / "board-01-empty-ipad.png"))

    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg")
    check("opens the editor on a full pitch", re.match(r"#board/\w{20}$", pg.evaluate("location.hash")) is not None
          and pg.get_attribute("#boardSvg", "viewBox") == "-4 -4 108 72")
    check("starts on Move", pg.get_attribute(".tool[data-tool=move]", "aria-pressed") == "true")

    tool(pg, "a"); click_at(pg, 20, 20); click_at(pg, 20, 40)
    tool(pg, "b"); click_at(pg, 70, 30)
    tool(pg, "ball"); click_at(pg, 50, 32)
    tool(pg, "cone"); click_at(pg, 80, 10)
    s = cur(pg)
    items = s["items"]
    check("placed 5 items", len(items) == 5)
    a = [i for i in items if i["k"] == "a"]
    check("coral players numbered 1 and 2", sorted(i["n"] for i in a) == [1, 2])
    check("placed where tapped", abs(a[0]["x"] - 20) < 1 and abs(a[0]["y"] - 20) < 1)

    tool(pg, "pass"); drag(pg, [(20, 20), (35, 15), (50, 12)])
    tool(pg, "run"); drag(pg, [(20, 40), (40, 45), (60, 50)])
    tool(pg, "draw"); drag(pg, [(60, 10), (65, 15), (70, 12), (75, 20)])
    tool(pg, "pass"); drag(pg, [(10, 10), (10.5, 10.5)])   # too short: dropped
    s = cur(pg)
    check("pass, run and freehand saved; tiny line dropped", [m["k"] for m in s["marks"]] == ["pass", "run", "draw"])
    check("pass is a straight arrow", len(s["marks"][0]["pts"]) == 4 and abs(s["marks"][0]["pts"][2] - 50) < 1)
    check("freehand keeps its points", len(s["marks"][2]["pts"]) > 6)

    tool(pg, "move"); drag(pg, [(20, 20), (40, 30), (60, 40)])
    s = cur(pg)
    p1 = next(i for i in s["items"] if i["k"] == "a" and i["n"] == 1)
    check("drag moves a player", abs(p1["x"] - 60) < 1 and abs(p1["y"] - 40) < 1)

    click_at(pg, 40, 45)    # on the run line
    check("tap a line selects it", pg.is_visible("#boardDelSel"))
    pg.click("#boardDelSel")
    check("remove selected", pg.evaluate("document.querySelectorAll('#boardSvg .mark').length") == 2)

    tool(pg, "erase"); click_at(pg, 50, 32)
    check("erase the ball", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 4)
    pg.click("#boardUndo")
    check("undo brings it back", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 5)

    pg.fill("#boardName", "test board one")
    pg.evaluate("TL.save('drills',{name:'Test Drill For Board',type:'Drill',minutes:10})"); pg.wait_for_timeout(200)
    # The Goes With list was drawn before the item existed; reopen the board to see it.
    pg.click("#boardBack"); pg.wait_for_selector("#boardList"); pg.click("#boardList .card"); pg.wait_for_selector("#boardSvg")
    drill_id = pg.evaluate("TL.data.drills[0].id")
    pg.click("#boardOpts"); pg.select_option("#boardDrill", drill_id); pg.click("dialog.board-opts .primary")
    pg.screenshot(path=str(SHOTS / "board-02-editor-ipad.png"))

    pg.click("#boardOpts"); pg.click(".chips[aria-label=Pitch] .chip[data-v=half]"); pg.click("dialog.board-opts .primary")
    check("half pitch (turned to fit if bigger)", pg.get_attribute("#boardSvg", "viewBox") in ("-4 -4 58 72", "-4 -4 72 58"))
    pg.screenshot(path=str(SHOTS / "board-03-half-ipad.png"))
    s = cur(pg)
    check("saved name, pitch, drill", s["name"] == "test board one" and s["pitch"] == "half" and s["drillId"] == drill_id)
    pg.click("#boardUndo")
    check("undo switches back to full", pg.get_attribute("#boardSvg", "viewBox") == "-4 -4 108 72")

    pg.click("#boardBack"); pg.wait_for_selector("#boardList")
    check("list card with picture and Goes With", pg.locator("#boardList .card svg.thumb").count() == 1
          and "Goes with Test Drill For Board" in pg.inner_text("#boardList"))
    pg.screenshot(path=str(SHOTS / "board-04-list-ipad.png"))

    # A blank board you leave straight away isn't kept.
    pg.click("#boardAdd"); pg.wait_for_selector("#boardSvg"); pg.click("#boardBack"); pg.wait_for_timeout(300)
    check("blank board not kept", pg.evaluate("TL.data.boards.length") == 1)

    # From the Library: the item shows its board and can start a new one.
    go(pg, "library")
    check("Library card counts boards", "1 board" in pg.inner_text("#libList"))
    pg.click("#libList .card")
    check("Library item lists its board", "test board one" in pg.inner_text("dialog.drill-sheet"))
    pg.click("dialog.drill-sheet >> text=New Board For This"); pg.wait_for_selector("#boardSvg")
    pg.wait_for_timeout(600)
    check("new board from a Library item is linked and named", pg.evaluate("TL.data.boards.find(b=>location.hash.endsWith(b.id)).drillId") == drill_id
          and pg.input_value("#boardName") == "Test Drill For Board")
    tool(pg, "cone"); click_at(pg, 10, 10)
    check("its back button returns to the Library", pg.inner_text("#boardBack").strip() == "Back To Library")
    pg.click("#boardBack"); pg.wait_for_selector("#libAdd")
    go(pg, "board"); pg.wait_for_selector("#boardList .card >> nth=1")
    check("two boards", pg.locator("#boardList .card").count() == 2)

    # Delete with Undo; kept after reopening.
    pg.click("#boardList .card >> nth=0"); pg.wait_for_selector("#boardSvg")
    pg.click("#boardDelete"); pg.wait_for_timeout(200)
    check("delete", pg.locator("#boardList .card").count() == 1)
    pg.click(".toast-btn"); pg.wait_for_timeout(200)
    check("undo delete", pg.locator("#boardList .card").count() == 2)
    pg.reload(); wait_loaded(pg); pg.wait_for_selector("#boardList")
    check("kept after reopening", pg.locator("#boardList .card").count() == 2)
    ctx.close()

    # Phone upright, dark: the full pitch stands up, and taps still land in the right place.
    ctx, pg = open_app(b, errors, "board", viewport={"width": 390, "height": 844}, color_scheme="dark", is_mobile=True, has_touch=True)
    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg")
    check("phone: full pitch drawn upright", pg.get_attribute("#boardSvg", "viewBox") == "-4 -4 72 108")
    tool(pg, "a"); click_at(pg, 15, 10)
    tool(pg, "pass"); drag(pg, [(15, 10), (40, 30)])
    s = cur(pg)
    check("phone: tap lands at the right pitch point", abs(s["items"][0]["x"] - 15) < 1 and abs(s["items"][0]["y"] - 10) < 1)
    check("phone: arrow drawn", len(s["marks"]) == 1)
    box = pg.evaluate("(()=>{const r=document.getElementById('boardSvg').getBoundingClientRect();return [r.top,r.bottom]})()")
    check("phone: pitch fits on screen with the tools", box[1] < 844)
    check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    small = pg.evaluate("""[...document.querySelectorAll('#boardBody button, #boardBody input, #boardBody select, #boardBody a')]
        .filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,70))""")
    check("phone: touch targets at least 44 px" + (f" ({small[:3]})" if small else ""), not small)
    pg.screenshot(path=str(SHOTS / "board-05-phone-dark.png"))
    pg.set_viewport_size({"width": 844, "height": 390}); pg.wait_for_timeout(200)
    check("phone sideways: pitch lies flat again", pg.get_attribute("#boardSvg", "viewBox") == "-4 -4 108 72")
    ctx.close()

    # Round 2e: bigger pitch, Big Screen, Dribble.
    ctx, pg = open_app(b, errors, "board", viewport={"width": 1180, "height": 820})
    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg"); pg.wait_for_timeout(200)
    wrap = pg.evaluate("(()=>{const r=document.getElementById('pitchWrap').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    nav = pg.evaluate("document.querySelector('.tabs').getBoundingClientRect().top")
    check("iPad: pitch area fills down to the tab bar", nav - (wrap[1] + wrap[3]) < 30 and wrap[3] > 560)
    check("iPad: pitch area uses the full width beside the tools", wrap[2] > 1000)
    pg.screenshot(path=str(SHOTS / "board-06-big-ipad.png"))
    check("iPad: every tool fits beside the pitch", pg.evaluate("[...document.querySelectorAll('#boardStage .tool')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().bottom<=document.querySelector('.tabs').getBoundingClientRect().top)"))
    tool(pg, "dribble"); drag(pg, [(20, 20), (40, 30), (60, 40)])
    s = cur(pg)
    check("dribble saved as its own kind", [m["k"] for m in s["marks"]] == ["dribble"] and abs(s["marks"][0]["pts"][2] - 60) < 1)
    check("dribble drawn wavy", pg.evaluate("document.querySelector('#boardSvg .mark path:last-child').getAttribute('d').split('L').length") > 20)
    pg.click("#boardBig"); pg.wait_for_timeout(250)
    big = pg.evaluate("(()=>{const r=document.getElementById('pitchWrap').getBoundingClientRect();return [r.width,r.height]})()")
    check("Big Screen: pitch fills nearly the whole screen", big[0] * big[1] > 0.8 * 1180 * 820 and pg.is_visible("#bigClose"))
    check("Big Screen: tools still work", pg.is_visible(".tool[data-tool=a]"))
    tool(pg, "a"); click_at(pg, 30, 30)
    check("Big Screen: placing works", len(cur(pg)["items"]) == 1)
    pg.click("#boardUndo"); pg.wait_for_timeout(100)
    check("Big Screen: undo", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 0)
    pg.screenshot(path=str(SHOTS / "board-07-bigscreen-ipad.png"))
    check("Big Screen: every tool on screen", pg.evaluate("[...document.querySelectorAll('#boardStage .tool')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().bottom<=innerHeight)"))
    pg.click("#bigClose"); pg.wait_for_timeout(200)
    check("Close goes back", pg.evaluate("!document.body.classList.contains('board-big')") and pg.is_visible("#boardName"))
    pg.set_viewport_size({"width": 820, "height": 1180}); pg.wait_for_timeout(300)
    check("iPad upright: pitch stands up to be bigger", pg.get_attribute("#boardSvg", "viewBox") == "-4 -4 72 108")
    pg.screenshot(path=str(SHOTS / "board-08-ipad-upright.png"))
    pg.click("#boardBig"); pg.wait_for_timeout(250)
    pg.screenshot(path=str(SHOTS / "board-09-bigscreen-upright.png"))
    small = pg.evaluate("""[...document.querySelectorAll('#boardStage button')].filter(e=>e.offsetParent).filter(e=>e.getBoundingClientRect().height<43.5).length""")
    check("Big Screen tools at least 44 px", small == 0)
    pg.click("#bigClose")
    ctx.close()

    # Round 3a: undo/redo arrows always in view; press and hold undo clears; options sheet.
    ctx, pg = open_app(b, errors, "board", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg")
    vis = pg.evaluate("""['boardUndo','boardRedo'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.right<=innerWidth&&r.bottom<innerHeight-60&&r.width>=44})""")
    check("phone: undo and redo arrows in view at the top", all(vis))
    tool(pg, "a"); click_at(pg, 20, 20); click_at(pg, 30, 30); click_at(pg, 40, 40)
    pg.click("#boardUndo"); pg.wait_for_timeout(80)
    check("undo", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 2)
    check("redo enabled after undo", pg.is_enabled("#boardRedo"))
    pg.click("#boardRedo"); pg.wait_for_timeout(80)
    check("redo", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 3)
    check("redo disabled again", pg.is_disabled("#boardRedo"))
    click_at(pg, 50, 50); pg.click("#boardUndo"); click_at(pg, 60, 20)
    check("a new change clears redo", pg.is_disabled("#boardRedo"))
    # press and hold undo
    bx = pg.locator("#boardUndo").bounding_box()
    pg.mouse.move(bx["x"] + 20, bx["y"] + 20); pg.mouse.down(); pg.wait_for_timeout(1000); pg.mouse.up(); pg.wait_for_timeout(150)
    check("press and hold undo clears the board", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 0)
    check("the hold didn't also undo", "Board cleared" in pg.inner_text(".toast"))
    pg.click("#boardUndo"); pg.wait_for_timeout(100)
    check("undo brings a cleared board back", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 4)
    pg.mouse.move(bx["x"] + 20, bx["y"] + 20); pg.mouse.down(); pg.wait_for_timeout(300); pg.mouse.up(); pg.wait_for_timeout(150)
    check("a short press is just undo", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 3)
    pg.click("#boardOpts")
    check("options sheet has pitch, Goes With and Clear Board", pg.is_visible("dialog.board-opts .chips[aria-label=Pitch]") and pg.is_visible("#boardDrill") and pg.is_visible("#boardClear"))
    pg.click("#boardClear"); pg.wait_for_timeout(100)
    check("Clear Board from options", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 0)
    tool(pg, "move"); pg.click("#boardUndo"); click_at(pg, 20, 20)
    check("Remove shows in the tool strip when something is selected", pg.is_visible("#boardDelSel"))
    pg.screenshot(path=str(SHOTS / "board-10-undo-redo-phone.png"))
    pg.click("#boardBig"); pg.wait_for_timeout(200)
    check("Big Screen keeps undo and redo", pg.is_visible("#boardUndo") and pg.is_visible("#boardRedo"))
    pg.screenshot(path=str(SHOTS / "board-11-big-phone.png"))
    ctx.close()

    # Zoom: pinch with two fingers, pan, buttons, wheel; drawing scales and still lands in the right place.
    ctx, pg = open_app(b, errors, "board", viewport={"width": 1180, "height": 820}, has_touch=True)
    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg"); pg.wait_for_timeout(200)
    tool(pg, "a"); click_at(pg, 50, 32)
    size0 = pg.evaluate("document.querySelector('#boardSvg .item circle:nth-child(2)').getBoundingClientRect().width")
    check("Fit hidden when not zoomed", pg.is_hidden("#zoomFit"))
    def fingers(events):
        pg.evaluate("""evs=>{const s=document.getElementById('boardSvg');
          for(const [type,id,x,y] of evs)s.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,pointerType:'touch',isPrimary:id===1,bubbles:true,cancelable:true}))}""", events)
    cx, cy = at(pg, 50, 32)
    n_before = pg.evaluate("TL.data.boards[0]?1:0")
    fingers([["pointerdown",1,cx-50,cy],["pointerdown",2,cx+50,cy]]
            + [["pointermove",1,cx-50-k*20,cy] for k in range(1,6)] + [["pointermove",2,cx+50+k*20,cy] for k in range(1,6)]
            + [["pointerup",1,cx-150,cy],["pointerup",2,cx+150,cy]])
    pg.wait_for_timeout(200)
    z = float(pg.get_attribute("#boardSvg", "data-zoom"))
    check("pinch out zooms in (about 3x)", 2.5 < z < 3.5)
    size1 = pg.evaluate("document.querySelector('#boardSvg .item circle:nth-child(2)').getBoundingClientRect().width")
    check("players scale with the zoom", size1 > size0 * 2.5)
    x2, y2 = at(pg, 50, 32)
    check("pinch keeps the spot between the fingers in place", abs(x2 - cx) < 3 and abs(y2 - cy) < 3)
    s = cur(pg)
    check("the first finger of a pinch doesn't leave a mark", len(s["items"]) == 1 and len(s["marks"]) == 0)
    check("Fit button shows the zoom", pg.is_visible("#zoomFit") and "3" in pg.inner_text("#zoomFit"))
    tool(pg, "cone"); click_at(pg, 52, 30)
    c = [i for i in cur(pg)["items"] if i["k"] == "cone"]
    check("placing while zoomed lands on the right spot", c and abs(c[0]["x"] - 52) < .5 and abs(c[0]["y"] - 30) < .5)
    tool(pg, "move"); before = pg.get_attribute("#boardSvg", "viewBox")
    ex, ey = at(pg, 45, 36); pg.mouse.move(ex, ey); pg.mouse.down(); pg.mouse.move(ex - 120, ey - 60, steps=5); pg.mouse.up()
    check("one finger on an empty spot moves the view while zoomed (Move tool)", pg.get_attribute("#boardSvg", "viewBox") != before and len(cur(pg)["items"]) == 2)
    pg.click("#zoomFit"); pg.wait_for_timeout(100)
    check("Fit goes back to the whole pitch", pg.get_attribute("#boardSvg", "viewBox") == "-4 -4 108 72")
    pg.click("#zoomIn"); pg.click("#zoomIn")
    check("+ zooms in", abs(float(pg.get_attribute("#boardSvg", "data-zoom")) - 2.25) < .01)
    pg.click("#zoomOut"); check("− zooms out", abs(float(pg.get_attribute("#boardSvg", "data-zoom")) - 1.5) < .01)
    pg.click("#zoomOut"); check("can't zoom out past the whole pitch", pg.is_disabled("#zoomOut"))
    bx = pg.locator("#boardSvg").bounding_box()
    pg.mouse.move(bx["x"] + bx["width"]/2, bx["y"] + bx["height"]/2); pg.mouse.wheel(0, -400); pg.wait_for_timeout(100)
    check("mouse wheel zooms", float(pg.get_attribute("#boardSvg", "data-zoom")) > 1.5)
    pg.screenshot(path=str(SHOTS / "board-12-zoomed.png"))
    pg.click("#boardBig"); pg.wait_for_timeout(250)
    check("zoom buttons in Big Screen", pg.is_visible("#zoomIn"))
    pg.screenshot(path=str(SHOTS / "board-13-zoomed-big.png"))
    pg.click("#bigClose")
    ctx.close()

    # Mini goal (5 ft x 3 ft, turnable) and the Lines toggle (round 10).
    ctx, pg = open_app(b, errors, "board", viewport={"width": 1180, "height": 820})
    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg"); pg.wait_for_timeout(200)
    tool(pg, "goal"); click_at(pg, 20, 32); click_at(pg, 80, 32)
    gs = [i for i in cur(pg)["items"] if i["k"] == "goal"]
    check("two mini goals placed, each facing the nearest end goal", len(gs) == 2 and gs[0]["r"] == 180 and gs[1]["r"] == 0)
    box = pg.evaluate("(()=>{const r=document.querySelector('#boardSvg .item path').getBBox();return [r.width,r.height]})()")
    check("goal is 5 wide by 3 deep (5:3)", abs(box[0] / box[1] - 3/5) < .05)
    check("goal at 75% of the first size", abs(box[1] - 3.15) < .05)
    tool(pg, "move"); click_at(pg, 20, 32)
    check("Turn shows for a selected goal", pg.is_visible("#boardTurn"))
    pg.click("#boardTurn")
    check("Turn rotates 45 degrees", [i for i in cur(pg)["items"] if i["k"] == "goal"][0]["r"] == 225)
    drag(pg, [(20, 32), (30, 40)])
    tf = pg.evaluate("[...document.querySelectorAll('#boardSvg .item')].map(g=>g.getAttribute('transform'))")
    check("dragging a goal keeps its turn", any("rotate(225)" in x for x in tf))
    tool(pg, "cone"); click_at(pg, 50, 10); tool(pg, "move"); click_at(pg, 50, 10)
    check("Turn hidden for things that aren't goals", pg.is_hidden("#boardTurn"))
    count = lambda: pg.evaluate("document.querySelector('#boardSvg > g').children.length")
    full = count()
    pg.screenshot(path=str(SHOTS / "board-14-goals-lines.png"))
    pg.click("#boardLines"); pg.wait_for_timeout(150)
    check("Lines off: only the outline and the full-size goals stay", count() == full - 15 and pg.get_attribute("#boardLines", "aria-pressed") == "false")
    goals_left = pg.evaluate("[...document.querySelector('#boardSvg > g').children].filter(e=>e.tagName==='rect'&&e.getAttribute('height')==='7.2').length")
    check("full-size goals still there", goals_left == 2)
    nets = pg.evaluate("[...document.querySelectorAll('#boardSvg > g > rect')].filter(e=>(e.getAttribute('fill')||'').startsWith('url(#goal-net')).length")
    frames = pg.evaluate("[...document.querySelectorAll('#boardSvg > g > path')].filter(e=>e.getAttribute('stroke-width')==='0.7').length")
    check("full-size goals have a net and a bold frame", nets == 2 and frames == 2)
    check("pieces stay when lines are off", pg.evaluate("document.querySelectorAll('#boardSvg .item').length") == 3)
    check("saved with the board", cur(pg).get("lines") is False)
    pg.screenshot(path=str(SHOTS / "board-15-lines-off.png"))
    pg.click("#boardUndo"); pg.wait_for_timeout(150)
    check("undo brings the lines back", count() == full)
    pg.click("#boardRedo"); pg.wait_for_timeout(150)
    pg.click("#boardBack"); pg.wait_for_selector("#boardList")
    check("list picture follows the lines setting", pg.evaluate("document.querySelector('#boardList svg.thumb > g').children.length") == full - 15)
    ctx.close()

    # Line and Text tools (2026-12-01 9:47 PM).
    ctx, pg = open_app(b, errors, "board", viewport={"width": 1180, "height": 820})
    pg.click("#boardAddFirst"); pg.wait_for_selector("#boardSvg"); pg.wait_for_timeout(200)
    check("Line and Text tools in the strip", pg.is_visible(".tool[data-tool=line]") and pg.is_visible(".tool[data-tool=text]"))
    tool(pg, "line"); drag(pg, [(30, 5), (30.8, 30), (31.5, 59)])        # nearly straight down: snaps
    tool(pg, "line"); drag(pg, [(60, 10), (80, 50)])                     # slanted: kept as drawn
    ms = cur(pg)["marks"]
    check("two lines saved", [m["k"] for m in ms] == ["line", "line"])
    check("a nearly straight line snaps straight", ms[0]["pts"][2] == ms[0]["pts"][0] and abs(ms[0]["pts"][3] - 59) < 1)
    check("a slanted line stays as drawn", abs(ms[1]["pts"][2] - 80) < 1 and abs(ms[1]["pts"][3] - 50) < 1)
    check("lines have no arrowhead", pg.evaluate("[...document.querySelectorAll('#boardSvg .mark path:not(.hit)')].every(e=>!e.getAttribute('marker-end'))"))
    tool(pg, "text"); click_at(pg, 50, 20); pg.wait_for_selector("#boardTextInput")
    check("Text opens a box to type in", pg.is_visible("dialog.text-sheet"))
    pg.fill("#boardTextInput", "Small pitch 4v4"); pg.screenshot(path=str(SHOTS / "board-16-text-sheet.png")); pg.click("#boardTextOk")
    its = cur(pg)["items"]
    check("text placed where tapped", len(its) == 1 and its[0]["k"] == "text" and its[0]["t"] == "Small pitch 4v4" and abs(its[0]["x"] - 50) < 1)
    check("text shows on the board", "Small pitch 4v4" in pg.evaluate("document.querySelector('#boardSvg .text-item').textContent"))
    tool(pg, "text"); click_at(pg, 70, 55); pg.wait_for_selector("#boardTextInput"); pg.click("dialog.text-sheet .ghost")
    check("cancel adds nothing", len(cur(pg)["items"]) == 1)
    tool(pg, "move"); drag(pg, [(50, 20), (45, 40)])
    it = cur(pg)["items"][0]
    check("text can be dragged", abs(it["y"] - 40) < 1.5)
    click_at(pg, 45, 40)
    check("Edit shows for selected text", pg.is_visible("#boardEditText") and pg.is_hidden("#boardTurn"))
    pg.screenshot(path=str(SHOTS / "board-17-line-text.png"))
    pg.click("#boardEditText"); pg.wait_for_selector("#boardTextInput")
    pg.fill("#boardTextInput", "Half-width 4v4"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    check("Edit changes the text", cur(pg)["items"][0]["t"] == "Half-width 4v4")
    pg.click("#boardUndo")
    check("undo brings the old text back", cur(pg)["items"][0]["t"] == "Small pitch 4v4")
    tool(pg, "text"); click_at(pg, 45, 40); pg.wait_for_selector("#boardTextInput")
    pg.fill("#boardTextInput", ""); pg.click("#boardTextOk")
    check("clearing the text removes it", len(cur(pg)["items"]) == 0)
    pg.click("#boardUndo")
    tool(pg, "erase"); click_at(pg, 30, 30)
    check("Erase removes a line", len(cur(pg)["marks"]) == 1)
    # phone upright: text still reads upright
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(400)
    rot = pg.evaluate("(()=>{const t=document.querySelector('#boardSvg .text-item text');const m=t.getScreenCTM();return Math.round(Math.atan2(m.b,m.a)*180/Math.PI)})()")
    check("text reads upright when the pitch is turned", rot == 0)
    pg.screenshot(path=str(SHOTS / "board-18-text-phone.png"))
    ctx.close()

    b.close()
    real = real_errors(errors)
    check("no script errors" + ("" if not real else ": " + " | ".join(real[:3])), not real)

sys.exit(finish())
