# Touchline Football

A practice-planning app for my 8U team, installed to the home screen on an iPad and an Android phone. It works at the field without signal and syncs when signal comes back.

**Open it:** https://oscdec.github.io/Touchline/

## Tabs
- **Plan:** the current season at the top; build a practice (date, season, length, theme, players expected) from time blocks filled from the Library, or load a saved or past practice. List or calendar of practices; tap one in the calendar to see what you did. Save any practice to the Library. Start Practice runs a timer through the blocks (end one early, add time, or let it run over).
- **Library:** drills and games, tagged by category (physical, technical, tactical, psychological) and skill, and searchable; plus saved whole practices that load straight into Plan.
- **Board:** a pitch from above, as big as the screen allows (and a Big Screen mode), for placing players and drawing passes, runs and dribbles.
- **Notes:** quick notes tied to each practice.
- **Insights:** what you've worked on over a season or a date range: time by category and skill, over time, and most-used drills.

`BUILD.md` lists the defaults chosen for each part, to change as needed.

## Data
Sign-in is with Google. Data is stored in Firebase (Firestore) and is readable and writable only by the owner's Google account; the Firebase settings in `js/firebase-config.js` are public identifiers, not secrets.

Federo font: SIL Open Font License (see `css/federo-LICENSE.txt`).
