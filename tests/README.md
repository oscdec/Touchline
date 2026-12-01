# Browser tests (for Claude, not part of the app)

Playwright script that drives the app in headless Chromium against a local server.

1. From the repo root: `python3 -m http.server 8766` (keep it running).
2. Firebase SDK: the test serves `https://www.gstatic.com/firebasejs/13.4.0/*` from a local copy, because the sandbox blocks gstatic. Unpack it once with `npm pack firebase@13.4.0` and `tar xzf`, then set `FIREBASE_SDK_DIR` to the unpacked `package` folder (default `/home/claude/work/fb/package`).
3. Run: `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 tests/test_shell.py`

It prints PASS/FAIL lines and "no script errors", and saves screenshots (ignored by git). Sign-in itself can't run here (Google sign-in needs a real browser and account), so the tests check the signed-out gate and hide it by hand to test the tabs.
