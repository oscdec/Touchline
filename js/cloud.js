/* Cloud: Google sign-in (Firebase Auth) and the Firestore database with offline persistence.
   Exposes window.Cloud for the tabs: Cloud.ready (resolves with {user, db}), Cloud.col(name), Cloud.ref(name, id).
   All data lives under coaches/{uid}/<collection>. Firestore keeps a copy on the device, so reads and
   writes work at the field without signal and sync when it comes back. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, setDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig, OWNER_EMAIL } from "./firebase-config.js";

const TL = window.TL;
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account", login_hint: OWNER_EMAIL });

let resolveReady;
const Cloud = {
  user: null, db,
  ready: new Promise(r => (resolveReady = r)),
  col: name => collection(db, "coaches", Cloud.user.uid, name),
  ref: (name, id) => doc(db, "coaches", Cloud.user.uid, name, id),
};
window.Cloud = Cloud;

const isOwner = u => !!u && u.email === OWNER_EMAIL && u.emailVerified;

function syncStatus() {
  if (!Cloud.user) return;
  if (navigator.onLine) TL.setSync("online", "Connected. Changes save to the cloud.");
  else TL.setSync("offline", "No signal. Changes are kept on this device and sync later.");
}
addEventListener("online", syncStatus);
addEventListener("offline", syncStatus);

async function signIn() {
  TL.showGate("Opening Google sign-in…", { busy: true });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return;
    }
    const msg = e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request"
      ? "Sign-in was closed before it finished. Try again when you're ready."
      : e.code === "auth/network-request-failed"
        ? "No connection. Sign-in needs signal the first time on each device."
        : "Sign-in didn't work (" + (e.code || "unknown error") + "). Try again.";
    TL.showGate(msg);
  }
}
document.getElementById("signIn").addEventListener("click", signIn);
for (const id of ["signOut", "signOutGate"]) {
  document.getElementById(id).addEventListener("click", async e => {
    e.preventDefault();
    document.getElementById("acct").close?.();
    await signOut(auth);
  });
}

getRedirectResult(auth).catch(e => TL.showGate("Sign-in didn't work (" + (e.code || "unknown error") + "). Try again."));

onAuthStateChanged(auth, async user => {
  if (!user) {
    Cloud.user = null;
    TL.setUser(null);
    TL.setSync("", "Not signed in");
    TL.showGate("Sign in with your Google account to load your practices, drills and notes.");
    return;
  }
  if (!isOwner(user)) {
    Cloud.user = null;
    TL.setUser(user.email);
    TL.showGate(`Touchline is private. ${user.email} can't open it.`, { wrongAccount: true });
    return;
  }
  Cloud.user = user;
  TL.setUser(user.email);
  TL.hideGate();
  syncStatus();
  resolveReady({ user, db });
  /* Note the visit; this also proves the security rules let this account write. */
  setDoc(doc(db, "coaches", user.uid), { email: user.email, lastOpen: serverTimestamp() }, { merge: true })
    .catch(e => TL.setSync("offline", "The cloud refused a save (" + (e.code || "error") + ")."));
});
