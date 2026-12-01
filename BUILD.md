# Tab build: progress and spec

Started 2026-11-30 at Kyle's request: build all four tabs, in order **Library, Plan, Notes, Board**, shipping each one live as soon as it works. A scheduled cloud session restarts the work at 1:45 AM on 2026-12-01 if credits ran out. This file is the source of truth for what's done; the claude.ai plan doc (`claude/touchline-app-plan.md`, Soccer Coaching project) mirrors it.

**In progress:** Yes, Library done and live; building Plan (tab 2 of 4). Last updated 2026-11-30 23:05 EST (a Claude session is working; the 1:45 AM restart should stop if this is under 30 minutes old).

## Ground rules from Kyle
- **No content.** Do not add any drills, exercises, practice games, sample practices, sample notes or other example content. Build only the app pages; every tab starts empty with clear ways for Kyle to add his own.
- No tab preferences yet: pick sensible defaults, note them below, and Kyle will ask for corrections after he sees it.
- Kyle is not a developer and may be asleep: don't ask questions, don't ask him to run commands.

## Checklist
- [x] Library (live in release touchline-v6, 2026-11-30)
- [ ] Plan
- [ ] Notes
- [ ] Board

## What each tab does (from the plan)
1. **Library** (`js/library.js`, Firestore `coaches/{uid}/drills`): drills, exercises and games, tagged and searchable by type, skill, players and duration. Add, edit, delete; search and filter.
2. **Plan** (`js/plan.js`, `coaches/{uid}/practices`): a practice has variables (date, length, theme, players expected) and time blocks filled from the Library; it totals the minutes against the practice length.
3. **Notes** (`js/notes.js`, `coaches/{uid}/notes`): quick notes tied to a practice; shown alongside the planner when building the next practice.
4. **Board** (`js/board.js`, `coaches/{uid}/boards`): full or half pitch from above; draw lines and arrows, drag player and ball markers; save boards and attach them to Library items.
- Leave room in the data for a later **Games** tab (game plans, lineups, results, playing time, position logs, post-game notes).

## Choices made (Kyle may want to change these)
### Library
- Types: **Drill, Exercise, Game** (one per item).
- Starting skill tags: Dribbling, Ball Mastery, Passing, Receiving, Shooting, Defending, Goalkeeping, Teamwork, Movement. These are labels only (no drills). Kyle can add his own skill in the editor; his own skills join the list.
- Each item has: name (required), type, skills, players from/to, minutes, "Setup And How It Works", "Coaching Points", equipment, and a video or web link. Boards attached on the Board tab show in the item.
- List sorted by name, as cards. Search covers name, type, skills, setup, coaching points and equipment. Filters: type, skill (only skills in use), "Works For N Players", and "Up To N Min".
- Filters reset when the app is reopened (not saved).
- Delete happens at once with a 6-second Undo, instead of an "are you sure?" box.
- On a phone the add/edit sheet fills the screen; on the iPad it's a centered sheet.
