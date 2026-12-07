// Storage layer. Uses Firebase (Firestore + anonymous sign-in) when
// config.js has a Firebase config; otherwise a local demo that keeps data
// in this browser (open several tabs to play several people).

import { CONFIG } from "./config.js";

export const DEMO = !(CONFIG.firebase && CONFIG.firebase.apiKey);
const FIREBASE_VERSION = "13.3.0";

let impl = null;
export let uid = null;

export async function init() {
  impl = DEMO ? makeLocal() : await makeFirebase();
  uid = impl.uid;
  return uid;
}

export const get = (path) => impl.get(path);
export const set = (path, data, merge = false) => impl.set(path, data, merge);
export const del = (path) => impl.del(path);
export const watchDoc = (path, cb, onError) => impl.watchDoc(path, cb, onError);
export const watchCol = (path, cb, onError) => impl.watchCol(path, cb, onError);
// ops: [{ op: "set" | "del", path, data, merge }]
export const batch = (ops) => impl.batch(ops);
// fn receives { get(path), set(path, data, merge), del(path) }
export const tx = (fn) => impl.tx(fn);

// Small per-device preferences (who "me" is on this device).
const prefStore = () => localStorage; // remembers who you are on this browser, so you can come back to your draw
const prefKey = (k) => `ss:${CONFIG.eventId}:${k}`;
export const prefs = {
  get: (k) => prefStore().getItem(prefKey(k)),
  set: (k, v) => prefStore().setItem(prefKey(k), v),
  remove: (k) => prefStore().removeItem(prefKey(k)),
};

// ── Firebase ─────────────────────────────────────────────────
async function makeFirebase() {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
  const [{ initializeApp }, { getAuth, signInAnonymously }, F] = await Promise.all([
    import(/* @vite-ignore */ base + "firebase-app.js"),
    import(/* @vite-ignore */ base + "firebase-auth.js"),
    import(/* @vite-ignore */ base + "firebase-firestore.js"),
  ]);
  const app = initializeApp(CONFIG.firebase);
  const auth = getAuth(app);
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  const db = F.getFirestore(app);
  const ref = (p) => F.doc(db, p);
  const opts = (merge) => (merge ? { merge: true } : {});
  const data = (snap) => (snap.exists() ? snap.data() : null);

  return {
    uid: auth.currentUser.uid,
    get: async (p) => data(await F.getDoc(ref(p))),
    set: (p, d, merge) => F.setDoc(ref(p), d, opts(merge)),
    del: (p) => F.deleteDoc(ref(p)),
    watchDoc: (p, cb, onError) => F.onSnapshot(ref(p), (s) => cb(data(s)), onError),
    watchCol: (p, cb, onError) =>
      F.onSnapshot(
        F.collection(db, p),
        (qs) => {
          const out = {};
          qs.forEach((d) => (out[d.id] = d.data()));
          cb(out);
        },
        onError
      ),
    async batch(ops) {
      const b = F.writeBatch(db);
      for (const o of ops) {
        if (o.op === "del") b.delete(ref(o.path));
        else b.set(ref(o.path), o.data, opts(o.merge));
      }
      await b.commit();
    },
    tx: (fn) =>
      F.runTransaction(db, (t) =>
        fn({
          get: async (p) => data(await t.get(ref(p))),
          set: (p, d, merge) => t.set(ref(p), d, opts(merge)),
          del: (p) => t.delete(ref(p)),
        })
      ),
  };
}

// ── Local demo ───────────────────────────────────────────────
function makeLocal() {
  const K = "ssdemo:";
  let id = localStorage.getItem(K + "uid"); // one person per browser, like the real site
  if (!id) {
    id = "demo-" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(K + "uid", id);
  }
  const raw = (p) => localStorage.getItem(K + p);
  const read = (p) => (raw(p) ? JSON.parse(raw(p)) : null);
  const listeners = new Set();
  const notify = () => queueMicrotask(() => listeners.forEach((l) => l()));
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key.startsWith(K)) notify();
  });

  // Mimic the important Firestore rules so the demo behaves like the real thing.
  const denied = () => Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
  const isClaim = (p) => /\/claims\//.test(p);
  const isAssignment = (p) => /\/assignments\//.test(p);
  const claimOf = (p) => read(p.replace("/assignments/", "/claims/"));
  function checkRead(p) {
    const v = read(p);
    if (v && isClaim(p) && v.uid !== id) throw denied(); // someone else's name
    if (isAssignment(p) && claimOf(p)?.uid !== id) throw denied();
  }
  function checkWrite(p) {
    if (isClaim(p) && read(p)) throw denied(); // a name can only be claimed once
    if (isAssignment(p) && read(p)) throw denied(); // and drawn once
  }
  function apply(o) {
    if (o.op === "del") return localStorage.removeItem(K + o.path);
    const v = o.merge ? { ...(read(o.path) || {}), ...o.data } : o.data;
    localStorage.setItem(K + o.path, JSON.stringify(v));
  }
  const runOps = (ops) => {
    ops.forEach((o) => o.op !== "del" && checkWrite(o.path));
    ops.forEach(apply);
    notify();
  };
  const getDoc = (p) => {
    checkRead(p);
    return read(p);
  };

  return {
    uid: id,
    get: async (p) => getDoc(p),
    set: async (p, d, merge) => runOps([{ op: "set", path: p, data: d, merge }]),
    del: async (p) => runOps([{ op: "del", path: p }]),
    watchDoc(p, cb) {
      let last;
      const run = () => {
        const s = raw(p);
        if (s !== last) {
          last = s;
          cb(s ? JSON.parse(s) : null);
        }
      };
      listeners.add(run);
      queueMicrotask(run);
      return () => listeners.delete(run);
    },
    watchCol(p, cb) {
      const prefix = K + p + "/";
      let last;
      const run = () => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k.startsWith(prefix) && !k.slice(prefix.length).includes("/"))
            out[k.slice(prefix.length)] = JSON.parse(localStorage.getItem(k));
        }
        const s = JSON.stringify(out);
        if (s !== last) {
          last = s;
          cb(out);
        }
      };
      listeners.add(run);
      queueMicrotask(run);
      return () => listeners.delete(run);
    },
    batch: async (ops) => runOps(ops),
    async tx(fn) {
      const writes = [];
      const result = await fn({
        get: async (p) => getDoc(p),
        set: (p, d, merge) => writes.push({ op: "set", path: p, data: d, merge }),
        del: (p) => writes.push({ op: "del", path: p }),
      });
      runOps(writes);
      return result;
    },
  };
}
