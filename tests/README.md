# Browser tests (for Claude, not part of the app)

Playwright script that drives the app in headless Chromium against a local server.

1. From the repo root: `python3 -m http.server 8766` (keep it running).
2. Firebase SDK: the test serves `https://www.gstatic.com/firebasejs/13.4.0/*` from a local copy, because the sandbox blocks gstatic. Unpack it once with `npm pack firebase@13.4.0` and `tar xzf`, then set `FIREBASE_SDK_DIR` to the unpacked `package` folder (default `/home/claude/work/fb/package`).
3. Run each file: `cd tests && PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 test_shell.py` (then every other `test_*.py`: library, plan, notes, board, seasons, saved, calendar, insights, tags, run, lock, list, review).

It prints PASS/FAIL lines and "no script errors", and saves screenshots (ignored by git). Sign-in itself can't run here (Google sign-in needs a real browser and account), so the tests check the signed-out gate and hide it by hand to test the tabs.

Tab tests (`test_<tab>.py`) use `harness.py`, which serves `js/cloud.js` with one change: it runs the app's normal "owner signed in" code with a stand-in user instead of waiting for Google. The real Firestore SDK and its on-device cache are used; the Firestore server is blocked, so saves stay on the device as they do at the field without signal. The test items they create have made-up names and exist only in the test browser.
