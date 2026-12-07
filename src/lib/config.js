// ─────────────────────────────────────────────────────────────
//  Kohinoor 102 Secret Santa — settings
//  This file is the "backend": everything about the exchange is set here.
// ─────────────────────────────────────────────────────────────
//
//  • firebase: paste your Firebase web config (see README.md, step 2).
//    While apiKey is empty the site runs in DEMO MODE: data is stored
//    only in this browser, so you can try it out safely.
//
//  • participants: the only place names are changed. Change names
//    BEFORE anyone draws. If people have already drawn, also change
//    eventId so everyone starts a fresh draw.
//
//  • eventId: change it (e.g. "kohinoor102-2026-v3") to wipe the slate
//    and start a brand-new draw. Use a new one next year too.

export const CONFIG = {
  title: "Kohinoor 102 Secret Santa",
  eventId: "kohinoor102-2026-v3", // v3: fresh draw for the React site launch

  participants: ["Sahil", "Ashley", "Fiza", "Jino", "Maaheen", "Sara", "Sonu", "Zara"],

  // Shown at the top of the page. Leave "" to hide it.
  budget: "₹500",

  // Optional message shown to everyone. Leave "" to hide it.
  note: "",

  // Optional: pairs who must not draw each other (e.g. couples), by name.
  // Example: [["Sahil", "Ashley"], ["Sara", "Zara"]]
  exclusions: [],

  firebase: {
    apiKey: "AIzaSyAxh5m7296sbr0WU4wmY97LYgz5e8Xs9Z8",
    authDomain: "kohinoor102-santa.firebaseapp.com",
    projectId: "kohinoor102-santa",
    storageBucket: "kohinoor102-santa.firebasestorage.app",
    messagingSenderId: "598554408311",
    appId: "1:598554408311:web:1a8cc3ff4423c2d0595d72",
  },
};
