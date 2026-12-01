# Touchline Football

A practice-planning app for my 8U team, installed to the home screen on an iPad and an Android phone. It works at the field without signal and syncs when signal comes back.

**Open it:** https://oscdec.github.io/Touchline/

## Tabs
- **Plan:** build a practice (date, length, theme, players expected) from time blocks filled from the Library.
- **Library:** drills, exercises and games, tagged and searchable.
- **Board:** a pitch from above for drawing runs and passes and placing players.
- **Notes:** quick notes tied to each practice.

This first version is the shell: sign-in, the four tabs, the crest splash, and offline support. The tabs are built next, in the order Library, Plan, Notes, Board.

## Data
Sign-in is with Google. Data is stored in Firebase (Firestore) and is readable and writable only by the owner's Google account; the Firebase settings in `js/firebase-config.js` are public identifiers, not secrets.

Federo font: SIL Open Font License (see `css/federo-LICENSE.txt`).
