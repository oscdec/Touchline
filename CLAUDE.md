# Touchline Football: notes for Claude

The app is named **Touchline Football** inside the app (title, header) and **Touchline** on the home screen (`short_name`). Practice planning for Kyle's 8U team, one user, used on an iPad (Safari, home screen) and an Android phone (Chrome). Hosted on GitHub Pages from `main`, at https://oscdec.github.io/Touchline/. Modeled on the Resonant Golf app (oscdec/Golf-App). The owner is not a developer: explain in plain words, and never ask him to run commands.

## Structure
- `index.html`: app shell. Each tab is a `<main class="view" data-tab="...">`; the bottom nav switches tabs by `#hash` (first part before `/`). Also holds the crest splash (`#splash`), the sign-in gate (`#gate`) and the Settings sheet (`<dialog id="acct">`). An inline script in `<head>` decides before the first paint whether the splash shows.
- `css/app.css`: all styles. Colors and fonts are tokens on `:root`, with dark-mode overrides. `css/federo.woff2` is the self-hosted display font (OFL).
- `js/app.js` (classic script, runs first): tabs, splash timing, Settings sheet, install prompt, service worker registration. Defines `window.TL` hooks (`showGate`, `hideGate`, `setUser`, `setSync`, `cloudFailed`) that cloud.js calls.
- `js/cloud.js` (module): Firebase Auth (Google) and Firestore with persistent offline cache. Exposes `window.Cloud`: `Cloud.ready` (resolves with `{user, db}` once the owner is signed in), `Cloud.col(name)`, `Cloud.ref(name, id)`. Firebase SDK is loaded from gstatic at a pinned version (13.4.0); to upgrade, change it in cloud.js and sw.js together.
- `js/firebase-config.js`: Firebase web config and `OWNER_EMAIL`.
- `BUILD.md`: tab build progress checklist and spec (source of truth for what is done).
- `firestore.rules`: reference copy of the live Firestore security rules.
- `manifest-v4.webmanifest`: install metadata (name, colors, icons). Renamed with each icon change.
- `sw.js`: offline cache. App files network-first; Firebase SDK cache-first. Firestore data is not handled by the service worker.
- `img/crest.svg`: B2 Corner Flag crest with the lettering converted to shapes (no font needed). `icons/`: app icons exported from `icons/icon.svg` (Flag, Arcs & Rays, pole on the center line); current PNGs are the `-v3` files (with the option 2 rays).
- `tests/`: Playwright browser tests for Claude (see tests/README.md); not loaded by the app. Run them all before every release. Tab tests act as the signed-in owner through `tests/harness.py`.
- `js/data.js` (classic script, after app.js): shared data and screen helpers for the tabs. `TL.data.<collection>` live lists (a `tl:data` event fires on each change), `TL.save`, `TL.remove` (delete with Undo), `TL.sheet`, `TL.toast`, `TL.chips`, `TL.stepper`, `TL.h`. cloud.js calls `TL.signedIn(Cloud)` to start the lists; writes are never awaited, so they work without signal.
- Tabs (classic scripts, loaded after data.js), five in the bottom bar: Plan, Library, Board, Notes, Insights.
  - `js/library.js` (drills; types Drill and Game (old "Exercise" counts as Drill); a temporary Big 4 reminder `BIG4_REMINDER`; two classes of tags: the Big 4 categories Physical/Technical/Tactical/Mental in `TL.CATS`, and Your Tags, made up as he goes, stored as `skills`, with Manage Tags to rename/merge/delete everywhere; `TL.allTags()`).
  - `js/plan.js` (practices; `#plan/<id>` edits one). Its editor also edits saved practices at `#library/saved/<id>`. Current season picker at the top of Plan (`TL.currentSeason`, synced in `settings/main`). `TL.loadIntoPlan(kind, item)`, `TL.saveToLibrary(practice)`. `practice.locked` turns the planning controls off (`applyLock`); timer, Copy and Save To Library still work. A practice's Title is stored as `theme` and is its main name (`TL.practiceTitle`, `TL.practiceLabel` = "Title · date"). Save To Library opens a review (minutes, notes, leave out blocks, real or planned times) that changes only the saved copy; saved practices have `notes`.
  - `js/saved.js` (Library → Saved Practices list, collection `templates`; also switches the Library's two sections).
  - `js/calendar.js` (Plan's List | Calendar switch, month grid, `TL.showPractice` "what we did" sheet).
  - `js/notes.js` (notes, and the notes panel beside the planner).
  - `js/board.js` (boards; `#board/<id>` edits one; pitch sized to the screen and turned to fit; Big Screen; Dribble marks; undo/redo arrows at the start of the tool strip, press and hold undo to clear; Options sheet for pitch size and Goes With; pinch zoom/pan by changing the svg viewBox, view only, with + / − / Fit buttons).
  - `js/run.js` (practice timer at `#plan/<id>/run`, full screen: countdown per block, Next/Back/Pause/±time/End, chime on the audio clock, wake lock; state in `practice.run` and `blocks[].actualSec`/`extraSec`; `TL.runPractice(p,{fresh})`. `TL.ranMinutes`/`TL.practiceMinutes` in data.js use real times once run).
  - `js/insights.js` (Insights, modeled on Resonant Golf's: Big 4 | Your Tags view switch, time frame row, totals, bars, stacked bars over time, a tag over time, tags not worked on, most used).
  Specs and the defaults chosen are in BUILD.md.
- Seasons are stored as `"fall-2026"` and shown as "Fall 26". A season year runs Spring, Summer, Fall, Winter, and winter carries the fall's year (Fall 26 → Winter 26 → Spring 27; `TL.seasonOrder`). Choices start at `TL.FIRST_SEASON` (Winter 26). `TL.practiceSeason(p)` falls back to the date (Apr–May spring, Jun–Aug summer, Sep–Nov fall, Dec–Mar winter of the year it starts). Category minutes: `TL.catMinutes(p)` shares a block's minutes evenly between its categories. Category colors are tokens `--c-physical` etc., validated for color blindness and contrast; change them only after re-running a palette check.
- Add each new tab as its own `js/<tab>.js`.

## Rules
- **Bump `VERSION` in `sw.js` on every release**, and add any new file to its `APP` list.
- **Changing the app icon:** export new PNGs under new file names (next: `icons/icon-180-v4.png` etc.) **and** rename the manifest (now `manifest-v4.webmanifest`; next `manifest-v5.webmanifest`), then update index.html, the manifest, sw.js and tests. Same-name files get reused from caches (GitHub Pages sends max-age=600): on Nov 30 the iPad picked up renamed icons but Android Chrome kept its saved manifest pointing at the old icon. Then the owner removes the app from the home screen and adds it again.
- No build step and no frameworks. Plain HTML, CSS and JS so the files deploy as-is.
- Relative paths only (the site lives under `/Touchline/`).
- Synced data goes in Firestore under `coaches/{uid}/<collection>` via `Cloud.col`/`Cloud.ref`. Collections: `drills` (Library), `practices` (Plan), `templates` (saved practices), `notes`, `boards`, `settings` (doc `main`: current season), later `games`. Device-only preferences go in localStorage under `tl.` keys: `tl.tab` (last tab), `tl.lastActive` (for the splash), `tl.settings` ({splashHours}), `tl.planView` (list or calendar), `tl.insights` (view and time frame).
- Security: Firestore rules allow reads and writes only for the owner's account, by his Firebase UID `h17iYfmSPlhibupUkPCztdsWMjC3` (phase 2, published 2026-11-30 10:09 PM; checked: his signed-in write succeeds, an unsigned REST read gets 403). `firestore.rules` in the repo is a reference copy; the live rules are edited in the Firebase console (Firestore → Rules), so change both together. The app also checks `OWNER_EMAIL` and shows "Touchline is private" for any other account. The GitHub Pages domain `oscdec.github.io` must stay in Firebase Authentication → Settings → Authorized domains.
- Splash: the crest shows the first time the app is opened each day, and again when it comes back after being away `splashHours` (default 3, set in Settings). Otherwise it opens straight to the last tab used. Tap skips it.
- Palette "Sunset Kickoff": violet #24124A, coral #EF8A5F, pink #F7B6D2, muted violet #5B3A86, cream #FFF4EC. Coral is under 3:1 on cream, so in light mode it is decoration only; text uses `--accent-ink`.
- Title Case for buttons, headings and labels; sentences and the user's own text stay as written.
- Touch targets at least 44 px; it is used one-handed at the field.
- The project plan lives in the claude.ai Soccer Coaching project (`claude/touchline-app-plan.md`). Update it at the end of each session.
