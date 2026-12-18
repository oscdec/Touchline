# Tab build: progress and spec

Started 2026-11-30 at Kyle's request: build all four tabs, in order **Library, Plan, Notes, Board**, shipping each one live as soon as it works. A scheduled cloud session restarts the work at 1:45 AM on 2026-12-01 if credits ran out. This file is the source of truth for what's done; the claude.ai plan doc (`claude/touchline-app-plan.md`, Soccer Coaching project) mirrors it.

**In progress:** No. All four tabs, rounds 2–20 and the 4:11 PM and 9:37 PM bug fixes done; last updated 2026-12-18 15:29 EST.

## Round 2 (asked 2026-12-01, just after midnight)
Kyle's request, in short: a **calendar** of past practices (tap one to see what we did); an **Insights** area like Resonant Golf's, showing what we've worked on over different time frames, by his tags and by four categories (**Physical, Technical, Tactical, Psychological** (Psychological was "Mental" until 2026-12-02); items can have several); a **season** field (e.g. Fall 26, Summer 27, Winter 29) at the top of the practice page that he changes through the year, so things can be filtered by season; **saved whole practices in the Library** that load straight into Plan, or get tweaked and then loaded; **Save To Library** after each practice; and **load any past practice** into Plan. Same ground rules: no content, pick defaults and list them, don't ask questions.

Checklist (do in this order, ship each when its tests pass):
- [x] 2a. Categories on Library items; season picker at the top of Plan and a season on every practice (live in touchline-v10)
- [x] 2b. Saved practices in the Library; Save To Library from Plan; load saved or past practices into Plan (live in touchline-v11)
- [x] 2c. Calendar of practices in Plan; tap one to see what you did (live in touchline-v12)
- [x] 2d. Insights tab (fifth tab), modeled on Resonant Golf's Insights (live in touchline-v13)
- [x] 2e. Board (asked 00:13): make the pitch take up much more of the page, big enough for the kids to see; add a **Dribble** tool (live in touchline-v14)

Data added: `drills.cats` (categories); `practices.season` ("fall-2026"), `practices.savedAs` (saved-practice id), `practices.from` (where it was loaded from); each block keeps a copy of its item's `cats` and `skills`; new collection `templates` (saved practices: name, length, theme, players, blocks, fromPractice); new collection `settings`, doc `main` ({season}: the current season, synced between devices).

## Round 3 (asked 2026-12-01, 6:40 AM)
Kyle: two classes of tags: the **Big 4** (Physical, Tactical, Technical, Mental) and a second, more specific class he creates as he goes; shown as two separate charts/sections in Insights. And the Board's Undo and Clear went missing (they were pushed below the pitch when it grew): bring them back as small undo/redo arrows, with a hidden gesture that clears the whole board.

- [x] 3a. Board: undo/redo arrows in the tool strip; press and hold Undo to clear the board; pitch size and Library link move to a Board Options sheet (live in touchline-v15)
- [x] 3b. Two classes of tags: Big 4 categories and Your Tags (start empty, made as you go; rename/delete in Manage Tags); Insights split into Big 4 and Your Tags views (live in touchline-v16)

## Round 4 (asked 2026-12-01, 12:53 PM)
Kyle: zoom on the Board, ideally pinch to zoom in and out, with everything drawn scaling as you zoom, to show details.
- [x] 4a. Board zoom: pinch, pan, + / − / Fit buttons, mouse wheel (live in touchline-v17)

## Round 5 (asked 2026-12-01, 3:37 PM)
Kyle: seasons are Fall, Spring and Summer with the year after; Winter takes the year of the fall before it (Fall 26 → Winter 26 → Spring 27). No season choices before Winter 26.
- [x] 5a. Season naming and order changed; choices start at Winter 26 (live in touchline-v18)

## Round 6 (asked 2026-12-01, about 4 PM)
Kyle: a timer while running a practice, block by block, ending a drill/game early or extending it; drop "Exercise" (just Drill and Game); a Technical/Tactical reminder beside the Big 4 in the Library "for the next few weeks".
- [x] 6a. Practice timer (Start Practice), Drill and Game only, Big 4 reminder (live in touchline-v19)

## Round 7 (asked 2026-12-01, 4:08 PM)
Kyle: a "lock" button on practices so the plan can't be changed by accident.
- [x] 7a. Lock / Unlock on each practice (live in touchline-v20)

## Bug fix (reported 2026-12-01, 4:11 PM)
Kyle: planned a practice halfway, closed the app; on reopening the practice wasn't in the list; "Plan A Practice" then opened what looked like it.
Cause: practices made before the 3:37 PM season change were filed under Fall 26 (the default then). After it, December counts as Winter 26, and the Plan list showed only the current season, so the practice was hidden behind "No practices in Winter 26 yet". "Plan A Practice" then made a new practice with the same date, start and length, which looked like his.
- [x] Fixed in touchline-v21 (test: `tests/test_list.py`)

## Round 8 (asked 2026-12-01, 4:15 and 4:17 PM)
Kyle: rename a practice's "Theme" to "Title", move it to the top, and use it (not the date) as the practice's main name; saving to the Library uses the title as the name. And when saving a completed practice to the Library, a chance to change it first: notes and each block's times.
- [x] 8a. Title replaces Theme and names the practice everywhere (live in touchline-v23)
- [x] 8b. Save To Library review step (live in touchline-v23)

## Round 9 (asked 2026-12-01, 4:39 PM)
Kyle: the Notes tab shouldn't be tied to practices: a running notepad for getting thoughts out of his head. And a place after each practice for notes about that practice.
- [x] 9a. Notes tab is a plain notepad; each practice has its own Practice Notes (live in touchline-v24)

## Round 10 (asked 2026-12-01, 9:14 PM)
Kyle: a mini goal button on the Board (about 3 ft deep by 5 ft wide); a toggle to turn all field lines off/on except the goal lines and touchlines; and (9:15 PM) keep the full-size goals when the lines are off.
- [x] 10a. Goal tool and Lines toggle (live in touchline-v25)

## Round 11 (asked 2026-12-01, 9:30 PM)
Kyle: mini goals about 75% of their size; a net and bold outlines on the full-size goals; mini goals face the goal by default, not the middle.
- [x] 11a. Smaller mini goals, new default direction, netted full-size goals (live in touchline-v26)

## Bug fix (reported 2026-12-01, 9:37 PM)
Kyle: writing a new drill or game from the Plan tab, there's no option to create a board; he had to save the item and reopen it.
Cause: the item sheet only showed Boards for an item that was already saved.
- [x] Fixed in touchline-v27 (test: `tests/test_drillboard.py`)

## Round 12 (asked 2026-12-01, 9:47 PM)
Kyle: a text box button on the Board; a button to draw a line on the field, to show when we're playing on a smaller pitch.
- [x] 12a. Text and Line tools (live in touchline-v28)

## Round 13 (asked 2026-12-01, 9:58 PM)
Kyle: resize the text box on the Board, to control where it lies on the picture; press and hold the tool buttons and move them to reorder them.
- [x] 13a. Text box corner handle and tool button reordering (live in touchline-v29)

## Round 14 (asked 2026-12-02, 10:08 AM)
Kyle: rename the Big 4 tag "Mental" to "Psychological" throughout the whole app.
- [x] 14a. Mental → Psychological everywhere (live in touchline-v30; test: `tests/test_rename.py`)

## Round 15 (asked 2026-12-02, 1:56 PM)
Kyle: in the actual practice (the timer) I can't see the associated boards or any links. Sometimes I start a practice by accident: I need a way to discard these afterwards and have them not count towards Insights.
- [x] 15a. Boards and link in the timer; Discard Run; leave a practice out of Insights (live in touchline-v31; test: `tests/test_discard.py`)

## Round 16 (asked 2026-12-02, 2:26 PM)
Kyle: add the switch so a cancelled or unstarted practice doesn't count towards Insights. Practices we do without starting the timer should count.
- [x] 16a. Count In Insights switch on every practice (live in touchline-v32, **replaced in Round 17**; test: `tests/test_discard.py`)

## Round 17 (asked 2026-12-02, 6:44 PM)
Kyle: a "Complete As Planned" button on the practice page that moves the practice to the completed section and counts its times in Insights. (He also asked for a Discard button in the timer, then withdrew it at 6:45 PM: the existing Discard Run works for him.) Remove features the new one makes redundant.
- [x] 17a. Complete As Planned; only completed practices count in Insights; Plan list Coming Up / Not Completed / Completed; the Count In Insights switch and Discard Run's leave-out box removed (live in touchline-v33; test: `tests/test_discard.py`)

## Round 18 (asked 2026-12-10, 3:25 PM)
Kyle: anything in the Library with a "To Be Completed" tag goes at the top of the list, the rest alphabetical as now, with a line between them.
- [x] 18a. To Be Completed items first, then a line (live in touchline-v34; test: `tests/test_libtodo.py`)

## Round 19 (asked 2026-12-18, 3:09 PM)
Kyle: cones 20% smaller and looking like a cone; draw boxes and circles in orange, yellow, blue, red, green (in that order; the green different from the grass); a "Snap / Unsnap" toggle for things put on the field.
- [x] 19a. New cone, Box and Circle with five colors, Snap / Unsnap (live in touchline-v35; tests: `tests/test_board.py`)

## Round 20 (asked 2026-12-18, 3:27 PM)
Kyle: make the dribble arrow light blue, like the pink of the run arrow.
- [x] 20a. Dribble arrow light blue #A8D8FF, arrowhead too (live in touchline-v36)

## Ground rules from Kyle
- **No content.** Do not add any drills, exercises, practice games, sample practices, sample notes or other example content. Build only the app pages; every tab starts empty with clear ways for Kyle to add his own.
- No tab preferences yet: pick sensible defaults, note them below, and Kyle will ask for corrections after he sees it.
- Kyle is not a developer and may be asleep: don't ask questions, don't ask him to run commands.

## Checklist
- [x] Library (live in release touchline-v6, 2026-11-30)
- [x] Plan (live in release touchline-v7, 2026-11-30)
- [x] Notes (live in release touchline-v8, 2026-11-30)
- [x] Board (live in release touchline-v9, 2026-11-30)

## What each tab does (from the plan)
1. **Library** (`js/library.js`, Firestore `coaches/{uid}/drills`): drills, exercises and games, tagged and searchable by type, skill, players and duration. Add, edit, delete; search and filter.
2. **Plan** (`js/plan.js`, `coaches/{uid}/practices`): a practice has variables (date, length, theme, players expected) and time blocks filled from the Library; it totals the minutes against the practice length.
3. **Notes** (`js/notes.js`, `coaches/{uid}/notes`): quick notes tied to a practice; shown alongside the planner when building the next practice.
4. **Board** (`js/board.js`, `coaches/{uid}/boards`): full or half pitch from above; draw lines and arrows, drag player and ball markers; save boards and attach them to Library items.
- Leave room in the data for a later **Games** tab (game plans, lineups, results, playing time, position logs, post-game notes).

## Choices made (Kyle may want to change these)
### Library
- Types: **Drill, Game** (one per item; Exercise was dropped in round 6).
- Starting skill tags: Dribbling, Ball Mastery, Passing, Receiving, Shooting, Defending, Goalkeeping, Teamwork, Movement. These are labels only (no drills). Kyle can add his own skill in the editor; his own skills join the list.
- Each item has: name (required), type, skills, players from/to, minutes, "Setup And How It Works", "Coaching Points", equipment, and a video or web link. Boards attached on the Board tab show in the item.
- List sorted by name, as cards. Search covers name, type, skills, setup, coaching points and equipment. Filters: type, skill (only skills in use), "Works For N Players", and "Up To N Min".
- Filters reset when the app is reopened (not saved).
- Delete happens at once with a 6-second Undo, instead of an "are you sure?" box.
- On a phone the add/edit sheet fills the screen; on the iPad it's a centered sheet.

### Plan
- The Plan tab lists practices in two groups: **Coming Up** (today and later, soonest first) and **Past** (latest first). Each card shows the date, theme, start time, "minutes planned of length", players and number of blocks, with a small fill bar. Today's practice is marked "Today".
- A new practice starts on **today's date**, **60 minutes** long; start time and players expected are carried over from the most recent practice (blank the first time). Kyle changes any of it.
- Each practice has: date, optional start time, length (minutes), players expected, theme, and time blocks.
- A block is either from the Library (keeps a link to the item and its name, which Kyle can rename for this practice) or one of Kyle's own (water break, scrimmage). Each block has its own minutes (default: the item's minutes, or 10) and notes. Blocks move up/down with arrow buttons (no drag), and removing one has Undo.
- Totals: "X of Y min" with a bar, and "N min left to fill", "Right on time" or "N min over" (red). If a start time is set, each block shows its clock times.
- "Add From Library" opens a searchable picker; it stays open so several items can be added in a row, flags items whose player range doesn't fit the players expected, and can create a new Library item that goes straight into the practice.
- Changes save as you type (no Save button). "Copy" makes a new practice for today with the same blocks. Deleting has Undo.
- On the iPad (wide screen) a side panel sits beside the plan; the Notes tab fills it. On a phone it sits below the plan.

### Notes
- A note is free text, tied to one practice or to none, and can be **pinned**.
- The Notes tab opens with a box to write a note. Its practice is picked for you: **today's practice**, else the latest one before today, else the next one coming up (or "No practice" if there are none). Kyle can change it; his pick sticks until the app is reopened.
- Notes are listed newest first, grouped: **Pinned** at the top, then by practice (latest practice first), then "No practice". Search, and a "Show" filter (all, pinned, not tied to a practice, or one practice).
- Tap a note to edit its text, its practice or pinning; the pin button on each note toggles pinning. Delete has Undo. Saving a note emptied of text deletes it (with Undo).
- **Beside the planner:** notes from the **last earlier practice that has notes**, all **pinned** notes, and **this practice's** notes, plus a box to add a note for this practice. "All Notes" jumps to the Notes tab.
- Deleting a practice keeps its notes; they show under "Deleted practice".

### Board
- A board is a **green pitch** with white lines (not the app's violet), seen from above: **full pitch** (default) or **half pitch** (the left half, one goal). Markings are standard (boxes, circle, spots), not drawn to any 8U size.
- On a phone held upright, the full pitch is drawn standing up so it's bigger; turned sideways, it lies flat.
- Tools: **Move** (drag pieces; tap a piece or line to select it, then Remove Selected), **Coral** and **Cream** players (two teams, numbered 1, 2, 3… in the order placed), **Ball**, **Cone**, **Pass** (solid white arrow), **Run** (dashed pink arrow), **Draw** (freehand yellow line), **Erase** (tap or drag over things to remove them).
- Undo (each step back), Clear (with Undo). Changes save as you go.
- Each board has a name and an optional **Goes With** Library item. The Library item then shows its boards (with "New Board For This"), and Library cards count them.
- The list shows boards newest-changed first, with a small picture of each.
- A new board left with nothing on it (no name, link, pieces or lines) isn't kept.
- Switching to half pitch hides anything placed on the right half; switching back shows it again.
- On a phone the tool row scrolls sideways (Run, Draw and Erase are off to the right).

### Round 2: categories and seasons
- Categories are fixed: **Physical, Technical, Tactical, Psychological** (Psychological was "Mental" until 2026-12-02), each with its own color. A Library item can have any number of them (and any number of skill tags). The Library can filter by category, and search finds them.
- When an item goes into a practice, the block keeps a copy of its categories and skills, so history stays right even if the item is later deleted. While the item exists, its current tags are used (fixing a tag fixes history too).
- Your own blocks (water break, scrimmage) have no categories; Insights counts them as "Not tagged".
- **Current Season** sits at the top of the Plan tab (shown as "Winter 26"). It's saved to the cloud, so the iPad and phone share it. Choices run from Winter 26 to four years ahead (round 5). Until you pick one, it's the season for today's date.
- Every new practice gets the current season; each practice also has its own Season field to change.
- Practices saved without a season (and the current season, until one is picked) go by date. Since round 5: Apr–May spring, Jun–Aug summer, Sep–Nov fall, and December through March winter, named for the year it starts (Dec 2026 – Mar 2027 is Winter 26).
- The Plan list always shows every practice from today on (tagged with its season when it isn't the current one); the season switch only narrows Past (bug fix, v21).

### Round 2: saved practices and loading
- The Library has two parts, switched at the top: **Drills And Games** and **Saved Practices** (`#library/saved`).
- A saved practice is a whole practice without a date: name, length, players, theme and its blocks (with their minutes and notes). It's edited with the same editor as Plan. "+ New" or "Build A Practice" starts one from scratch; one left completely empty isn't kept.
- **Load Into Plan** (on each saved practice's card and inside it) asks where to put it: **a new practice** on a date you pick (today by default), or **an upcoming practice**: "Fill" if it's empty, or "Replace" / "Add To End" if it already has blocks. Then it opens that practice in Plan. Loading copies the blocks, so changing the practice afterwards never changes the saved one (and vice versa). "Replace" also takes the saved length, and the theme and players if the practice has none.
- To tweak and load: open the saved practice, change it (changes are kept in the Library), then Load Into Plan. Or load first and tweak only that day's practice.
- Inside a practice in Plan: **Load A Saved Or Past Practice** (next to Add From Library) lists saved practices and past practices (with blocks), searchable. If the practice already has blocks it asks Replace or Add To End.
- **Save To Library** is on every practice (bookmark button at the top). Once a practice's date has come and it has blocks, a pink banner offers it ("Practice done? …"). The name defaults to the theme (or "Practice <date>"). After saving, the practice shows "In your Library as …" with a link; saving again offers **Update** (that saved copy) or **Save As New**.
- Copy on a practice now puts the copy in the current season.

### Round 2: calendar
- Plan has a **List | Calendar** switch next to the season filter; the choice is remembered on each device. The calendar follows the same season filter (current season, or All Seasons).
- A month grid (weeks start on Sunday), with previous/next month and "This Month". Past practices are filled in; coming ones are outlined; today has a coral border. On a phone the practices show as small bars (no room for words); the list under the grid names them.
- The **whole day square is the tap target**: a day with one practice opens it; with several, it asks which; an empty day offers "Plan It" (a new practice on that date).
- Under the grid: a one-line month summary and a list of that month's practices.
- **What We Did** (tapping a practice): season, start, minutes, players, theme, a bar of minutes by category, every block with times, tags and notes, and that practice's notes. Buttons: Open In Plan, Load Into Plan (new practice or one coming up), and Save To Library (once the date has come).
- Category minutes: a block with several categories shares its minutes evenly between them (20 min Technical + Physical = 10 each), so the parts always add up to the practice's minutes. Blocks with no category count as "Not tagged".

### Round 2: Insights
- A **fifth tab, Insights**, after Notes (the bottom bar now has five tabs).
- Like Resonant Golf's: one row of time-frame buttons at the top that scopes everything below: **Season** (with a season picker; the current season by default), **4 Weeks**, **3 Months**, **12 Months**, **All Time**. The choice is kept on each device.
- Only practices whose date has come count (planned future ones don't).
- Cards: totals (practices, practice time, average length, average players); **Time By Category** (minutes and share for Physical, Technical, Tactical, Psychological, plus Not tagged); **Category Mix Over Time** (stacked bars per week, Sunday to Saturday, or per month for 12 months / long seasons / all time; tap a bar for its numbers); **Time By Skill** (top 12); **Most Used From The Library** (top 10, by number of practices, with minutes).
- Category minutes are shared evenly between a block's categories (so they add to 100%); skill minutes give a block's full minutes to each of its skills (so skills can add to more than 100%).
- Every card has "Show numbers" with the full table.
- Category colors (green, blue, rose, gold; brighter in dark mode) were checked with a color-blindness and contrast validator. Tags now show a colored dot with normal text, which reads better than colored pills.

### Round 2: bigger Board, Dribble
- While drawing, the Board uses the whole width of the screen and the pitch fills all the space down to the tab bar (on the iPad held sideways the tools move to a column on the left to give the pitch more height).
- The pitch turns to whichever way makes it bigger: upright on a phone or an iPad held upright, sideways on an iPad held sideways (the half pitch may turn too).
- **Big Screen** (button at the top, four-corners icon): the pitch fills the entire screen with a strip of big white tool buttons (plus Undo and Close), for showing the kids. Everything still works there.
- **Dribble** tool: drag from start to end to draw a white wavy line with an arrowhead (the usual coaching sign for dribbling with the ball). Pass is a straight white arrow, Run a dashed pink arrow.

### Round 3: Board undo, redo and clear
- Undo and Clear hadn't been removed: once the pitch grew to fill the screen, they sat below it and needed scrolling. Now **small undo and redo arrows** start the tool strip, so they're always in view (also in Big Screen).
- **Hidden gesture: press and hold the undo arrow** (about a second; a red line fills along its bottom) to clear the whole board. A quick tap is a normal undo. A cleared board comes back with Undo (or the Undo on the message).
- Redo steps forward again after undo, until you make a new change.
- **Options** (sliders button at the top) holds Full/Half Pitch, Goes With (the Library item), and a Clear Board button, so nothing sits below the pitch any more.
- Remove (for a selected piece or line, in Move) now appears in the tool strip when something is selected.
- On the iPad held sideways (and in Big Screen sideways) the tools sit in two columns so all of them fit beside the pitch.

### Round 3: two classes of tags
- **Big 4** (Physical, Technical, Tactical, Psychological): fixed, the same as before, labeled "Big 4" in the item editor and the Library filter.
- **Your Tags**: the more specific class, made up as you go. The nine starter skill tags are gone, so the list starts empty; type a tag in an item and tap Add, and it's offered on every item after that. Typing one that exists in different capitals reuses it. (Stored in the same `skills` field as before, so any tags already used are kept.)
- **Manage Tags** (link above the Library list, once you have tags): rename a tag everywhere, merge two by renaming one to the other's name, or delete a tag from every item. Changes also reach the tag copies kept in past and saved practices.
- **Insights has two views**, switched at the top (like Resonant's Course/Practice): **Big 4** (Time By Big 4, Big 4 Over Time) and **Your Tags** (Time By Tag, A Tag Over Time with a tag picker, and Not Worked On: tags in your Library no practice used in the time frame). Totals and Most Used show in both. The view is kept on each device.
- Your Tags charts use one color (muted violet; light violet in dark mode) since tags aren't a fixed set.

### Round 4: Board zoom
- **Pinch** with two fingers to zoom in (up to 6×) or out (back to the whole pitch); the spot between your fingers stays put, and moving both fingers moves the view. Players, lines, arrows and pitch markings all scale with the zoom.
- While zoomed, with **Move** picked, one finger on an empty spot drags the view around (on a piece, it moves the piece as before).
- **+ and − buttons** sit over the pitch's bottom-right corner, with a **Fit** button (showing the zoom, e.g. "2.7× · Fit") that appears while zoomed and goes back to the whole pitch. A mouse wheel or trackpad pinch zooms too.
- If the first finger of a pinch had already started drawing or placing something, that's dropped, so pinching never leaves stray marks.
- Zoom is just the view: drawing, placing and dragging land exactly where you touch at any zoom. It isn't saved with the board; opening a board, switching Full/Half pitch or turning the device starts back at the whole pitch.

### Round 5: seasons
- The order within a year is now Spring, Summer, Fall, Winter, and **Winter carries the year of the fall before it**: Fall 26 → Winter 26 → Spring 27 → Summer 27 → Fall 27 → Winter 27.
- Season pickers (Current Season at the top of Plan, and each practice's Season) offer **Winter 26 onward** only. A practice already set to an older season (e.g. Fall 26) keeps it, and its own picker still shows it so nothing is lost. Insights lists every season that has practices, plus the current one.
- **December now counts as winter** when a season is guessed from a date (before, December was fall). Today, with nothing picked, the current season is Winter 26.
- Nothing stored was changed: practices already saved as Fall 26 stay Fall 26 (change one with its Season field if it belongs in Winter 26).

### Round 6: practice timer, Drill and Game, Big 4 reminder
- **Start Practice** (big button at the top of a practice in Plan, once it has blocks) opens a full-screen timer: block N of M, the block's name, a big countdown, and what to do (the block's notes plus the Library item's setup, coaching points and equipment). Up Next lists the rest with their start times, and the bottom line shows minutes so far and when practice will finish.
- **Next** ends the block early (or on time) and starts the next; on the last block it says **Finish Practice**. If the time runs out, a chime plays (three short beeps; mute with the speaker button), the phone vibrates (Android), and the clock **keeps counting in coral as "+0:35"** until you tap Next, so a block can simply run long.
- **+1 Min / +5 Min / −1 Min** change the current block's time (never below 1 minute); the screen shows the planned minutes beside it. **Pause/Resume**, **Back A Block** (in case Next was tapped by mistake) and **End Practice** (blocks not reached count as skipped, 0 minutes).
- The screen stays on while the timer is showing (where the device allows it). The chime needs the app open and the device unlocked; there's no alert with the screen off.
- The timer keeps going if you close it (✕) or the app: the practice shows "Timer Running · Open", and the Plan list shows a "Practice running" banner with Open Timer. Times are worked out from the clock, so nothing drifts while the app is in the background. The iPad and phone share it.
- When it's done: a summary of each block's real time against the plan, a box to save a note for this practice, and Save To Library. The practice then shows "Run on <date>: X min of Y planned", each block shows "Ran X min (planned Y)", and **Start Again** (after a check) clears those times and starts over.
- **Real times count:** once a practice has been run with the timer, Insights and the calendar's "What We Did" use the real minutes (blocks never reached count 0). Practices never timed use their planned minutes.
- **Drill and Game only.** Items saved earlier as "Exercise" show and filter as Drill, and are saved as Drill the next time they're edited.
- **Big 4 reminder** (temporary, "for the next few weeks"): Technical "How do I do it?" and Tactical "What should I do and why?" show at the top of the Library list and beside the Big 4 in each item's editor. To remove it, empty `BIG4_REMINDER` in `js/library.js`.

### Round 7: locking a practice
- Practices save as you go (about half a second after a change, and at once when you leave); they can always be reopened and edited unless locked.
- **Lock** (padlock button at the top of a practice; it reads **Unlock** while locked) saves at once. While locked: date, start, season, length, players, theme and every block (names, minutes, notes, order, removing) are switched off; Add From Library, Add Your Own Block, Load A Saved Or Past Practice and Delete are hidden. A banner says it's locked, with its own Unlock button.
- Still allowed while locked: **Start Practice** (the timer's +/− time only changes that run, not the plan), notes, **Copy** (the copy is unlocked) and **Save To Library**. "Open In Library item" links on blocks still work.
- Locked practices show a "Locked" tag in the Plan list, and can't be filled or replaced from Load Into Plan (they show "Locked" there).
- Unlocking is one tap (no extra check), so the lock guards against stray taps, not against deciding to change it.
- Fix along the way: Copy, Load Into Plan and Save To Library no longer carry over times recorded by the timer.
- Saved practices in the Library have no lock (only practices in Plan).

### Bug fix: Plan list never hides a practice you still need
- **Coming Up shows every practice from today on, whatever its season**; one from another season carries its season tag (e.g. "Fall 26").
- The Current Season / All Seasons switch now only narrows **Past**. When it hides past practices, a line says how many ("2 earlier practices in other seasons") with Show All Seasons.
- A practice edited in the last 3 days that isn't otherwise in view gets a **"Pick up where you left off"** bar at the top.
- The Plan list waits for the current season to load before drawing (no flash of the wrong season).
- The calendar now shows every season (the season switch is hidden there).
- **+ New Practice left untouched isn't kept**: going back without changing anything drops it, so no stray empty practices. Any change (date, length, a block…) keeps it.
- Kyle may have an extra practice from tapping "Plan A Practice" before the fix: same date as his real one, few or no blocks. Open it and Delete if it's not wanted.

### Round 8: Title, and reviewing before saving to the Library
- **Title** (was Theme; still stored as `theme`) is the first field of a practice. It's the practice's name: the heading of the practice (the date shows under it), the Plan list and calendar cards, the timer, the notes groups, Insights and the load lists ("Title · Tue, Dec 1"). A practice with no title is named by its date, as before.
- Loading a saved practice into an untitled practice gives it the saved practice's name as its title. Saved practices have a Title (their name) and no separate theme.
- **Save To Library now opens a review** before anything is saved: the name (starts as the title); every block with its minutes and notes to change, and an ✕ to leave a block out; the total; and a Notes box for the saved practice. If the timer was used, it starts from the **real times** (each block's real minutes, skipped blocks 0) with a switch to **Planned Times**, and shows "ran 18 · planned 15" beside each block. Changes go into the saved copy only; the practice itself stays as it was run. The saved practice keeps the practice's length.
- Saved practices have a **Notes** field (also editable later in the Library).

### Round 9: notepad and Practice Notes
- **Notes tab = running notepad.** Type, Save Note; newest first; pin one to keep it at the top; search; tap to edit or delete (with Undo). No practices, no grouping, no picker.
- **Practice Notes** are part of each practice (`practice.notes`, one text box). They're written: beside the plan (the panel on the right on an iPad, below the plan on a phone), and on the timer's "Practice Done" screen (saved as you type). They show in the calendar's What We Did. They're still editable when the practice is locked.
- When building a practice, the side panel also shows the **notes from the last earlier practice** that has notes ("From <title · date>").
- Copy starts with empty notes. Save To Library starts the saved practice's Notes from the practice's notes (if the saved copy has none yet).
- Older notes that had been tied to a practice were moved, once, into that practice's Practice Notes (oldest first) and left the notepad. Old notes tied to a practice that no longer exists stay in the notepad.

### Round 10: mini goals and field lines
- **Goal** tool: tap to place a mini goal, 5 ft wide by 3 ft deep (5:3), drawn as a white frame with a net. It's sized as if the full pitch were an 8U field about 40 yards long, so it sits sensibly next to the players; on this board's scale it's a little smaller than the full-size goals at each end. (Round 11 made it smaller and changed its direction; see below.)
- **Turn**: with Move picked, tap a goal and a Turn button appears in the tool strip; each tap turns it 45°. Dragging keeps its direction. Remove, Erase, undo/redo work as for any piece.
- **Lines** (button after undo/redo, at the start of the tool strip): turns off the halfway line, center circle, penalty and goal boxes, spots, arcs and corner arcs. The **touchlines, goal lines and full-size goals always stay**. The setting is saved with each board (and shown in its picture in the list); undo/redo covers it. The button looks crossed out while lines are off.

### Round 11: goal size, direction and nets
- Mini goals are 75% of the Round 10 size (still 5:3, wide to deep).
- A new mini goal faces the nearest end goal: on the left half its opening faces the left goal, on the right half the right goal. On the half pitch it faces the one goal (on the left). Turn still turns it 45° at a time.
- The full-size goals at each end now have a net behind the goal line and a bold white frame. They show the same way when Lines are off.

### Bug fix: a board for a new Library item
- A new drill or game (from the Library's Add, or New Library Item while planning) now has a Boards section with **Save And Draw A Board**. It saves the item (and, while planning, adds it to the practice, as Add To Library does), then opens a new board named after it and linked to it. It still needs a name first.
- A board opened from an item sheet has a back button to where you came from: **Back To Practice**, **Back To Saved Practice** or **Back To Library**. Opened from the Board tab it's still **All Boards**.

### Round 12: Text and Line on the Board
- **Line** tool: drag to draw a plain straight white line (no arrowhead), a little bolder than the field markings, e.g. the edge of a smaller pitch. If it's within about 6° of straight across or straight along the pitch, it snaps straight. Remove it with Erase, or Move → tap it → Remove; undo/redo work.
- **Text** tool: tap the field, type (up to 60 characters), tap Add (or Enter). It shows as a small violet box with cream words where you tapped, and always reads upright, even when the pitch is turned on a phone. Drag it with Move. To change it: tap it with Text picked, or with Move picked tap it and tap **Edit**. Clearing the words removes it.
- Both tools sit after Draw in the tool strip.

### Round 13: text box size and tool button order
- **Text box size:** with Move picked, tap a text box; a yellow dot appears on its bottom-right corner. Drag the dot to make the box wider, narrower, taller or shorter; the top-left corner stays put. The words wrap to the box and are set as big as fits. Undo/redo cover it. **Fit Box To Words** (in the text's Edit box) goes back to one line at the normal size.
- **Tool button order:** press and hold a tool button (about half a second) until it lifts, slide it to its new place, let go. Works for the drawing tools (Move to Erase); undo/redo and Lines stay at the start, and Turn, Edit and Remove still appear at the end when needed. The order is kept **on this device** (iPad and phone each keep their own, since their tool strips are laid out differently). **Board Options → Reset Button Order** puts them back.

### Round 14: Mental is now Psychological
- The fourth Big 4 category is **Psychological** everywhere: Library tags and filter, the item editor, practice blocks, saved practices, the calendar, and Insights (same gold color).
- Anything already tagged Mental (Library items, blocks in practices, saved practices) shows as Psychological straight away, and is rewritten once in the cloud, so both devices agree. Nothing else about those items changes.

### Round 15: boards in the timer, Discard Run
- **Timer:** for a block that comes from the Library, the side panel (below the timer on a phone) shows **pictures of the item's boards** and its **Open Link** button, above the notes, setup, coaching points and equipment. Tap a board to see it big over the timer; the timer keeps going. **Open On The Board** opens it on the Board tab; its back button (**Back To Practice**) returns to the timer.
- **Discard Run** throws away a run started by accident. It's in three places: the timer's **End Practice** box, the **Practice Done** screen ("Started By Accident? Discard This Run"), and the practice page beside **Timer Running · Open** or **Start Again**. It asks first.
  - The practice goes back to how it was before the run: just the plan (ready to start again), or, if the accident was a **Start Again** on a practice already run, the earlier run's times come back.
  - (Round 17: the Discard box's "leave out of Insights" tick box is gone; only completed practices count now.)

### Round 16: Count In Insights switch (replaced by Round 17)
- Removed in Round 17: a practice now counts only when it's completed, so the switch had nothing left to do.

### Round 17: Complete As Planned
- **Completed** means run to the end with the timer (End Practice or the last block), or marked **Complete As Planned**. **Only completed practices count in Insights**, wherever their date. A practice that was cancelled or didn't happen simply isn't completed, so it doesn't count.
- **Practice page:** beside **Start Practice** is **Complete As Planned** (needs at least one block; works when locked). Tapping it counts the planned minutes of every block. The page then says "Completed as planned: N min." with **Start Timer** and **Mark Not Done**. The message after tapping has **Undo**.
- After a timer run the page says "Completed with the timer on <date>: N min of M planned." with **Start Again** and **Discard Run** (as before).
- **Discard Run** (unchanged places: End Practice box, Practice Done screen, practice page) puts the practice back exactly as it was before the timer started, including back to Completed As Planned if it was.
- **Plan list:** **Coming Up** (not completed, today on), **Not Completed** (earlier and never completed, with a note that they don't count and how to complete them), **Completed**. The season switch narrows the last two. A running or paused practice shows a Running / Paused tag.
- **Calendar:** month total counts completed practices; earlier practices never completed are struck through; What We Did says when one wasn't completed.
- **Existing data:** practices from before this change that weren't run with the timer show under Not Completed until Kyle opens them and taps Complete As Planned (not done automatically, since some may not have happened).


### Round 18: To Be Completed at the top of the Library
- Drills and games with the Your Tag **To Be Completed** (any capitals, spaces or dashes, e.g. "to be completed", "To-Be Completed") show first, A to Z, then a coral line across the list, then everything else A to Z. Search and filters still apply; the line only shows when both parts have items.

### Round 19: cones, boxes and circles, snap to grid
- **Cone:** 80% of the old triangle, now drawn as an orange traffic-style cone from the side (base, body, white stripe). It always stands upright, even when the pitch is turned on a phone.
- **Box** and **Circle** tools (after Line). Box: drag from one corner to the other. Circle: press where the middle goes and drag out to the size you want. Light see-through fill with a bold outline. Too small a drag doesn't keep one.
- **Colors:** Orange, Yellow, Blue, Red, Green, in that order, as round buttons that float over the pitch's bottom-left corner while Box or Circle is picked (the zoom buttons stay bottom-right). The green is a bright lime (#B6FF3B) so it stands out on the grass. The last color picked is kept on this device; it starts at orange.
- Only a box's or circle's **outline** can be tapped, so players and cones inside stay easy to grab. With **Move**, tap the outline to pick it: the colors show to change it, Remove deletes it, and dragging the outline moves it. Erase removes it by its outline. Undo covers all of this.
- **Snap / Unsnap** (beside Lines): when on, the button says **Unsnap** and is highlighted, a faint grid shows on the field, and things you put on the field line up on it: players, ball, cones, goals and text (placing and dragging), box corners, circle middles and sizes, straight lines, and moving a box or circle. Arrows and freehand drawing aren't snapped. The grid is 2 units (the full pitch is 100 × 64, so 50 × 32 squares). Off by default; the choice is kept on this device (localStorage `tl.boardSnap`).

### Round 20: dribble arrow color
- Arrows: **Pass** white (solid), **Run** pink #F7B6D2 (dashed), **Dribble** light blue #A8D8FF (wavy), each with a matching arrowhead. Existing dribble arrows change color too. The light blue is paler than the Box/Circle blue, so the two don't get mixed up.

