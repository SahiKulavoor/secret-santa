// The exchange (from config.js), Firestore paths and small helpers shared by the UI.
import { CONFIG } from "./config.js";
import { slugify, allowedFn, hasPerfectMatching } from "./draw.js";

function buildEvent() {
  const names = {};
  const participantIds = [];
  for (const raw of CONFIG.participants || []) {
    const name = String(raw).trim().replace(/\s+/g, " ");
    if (!name) continue;
    const id = slugify(name);
    if (names[id]) return { error: `"${name}" is listed twice (or is too similar to another name).` };
    names[id] = name;
    participantIds.push(id);
  }
  if (participantIds.length < 3) return { error: "Secret Santa needs at least 3 people." };
  const exclusions = [];
  for (const pair of CONFIG.exclusions || []) {
    const [a, b] = (pair || []).map((n) => slugify(n));
    if (!names[a] || !names[b]) return { error: `Exclusion ${JSON.stringify(pair)} uses a name that isn't in participants.` };
    exclusions.push({ a, b });
  }
  if (!hasPerfectMatching(participantIds, participantIds, allowedFn(exclusions)))
    return { error: "With these exclusions no valid draw is possible. Remove one." };
  return { title: CONFIG.title, budget: CONFIG.budget || "", note: CONFIG.note || "", participantIds, names, exclusions };
}

export const EVENT = buildEvent();
export const MAX_WISHES = 5;

const E = `events/${CONFIG.eventId}`;
export const P = {
  pool: `${E}/meta/pool`,
  people: `${E}/people`,
  wishes: `${E}/wishlists`,
  claim: (id) => `${E}/claims/${id}`,
  person: (id) => `${E}/people/${id}`,
  wish: (id) => `${E}/wishlists/${id}`,
  assign: (id) => `${E}/assignments/${id}`,
};

export const ids = () => EVENT.participantIds || [];
export const nameOf = (id) => EVENT.names?.[id] || id;
export const firstName = (id) => nameOf(id).split(" ")[0];
export const hasWish = (w) => !!(w && (w.items?.length || w.notes));

export function safeUrl(u) {
  u = String(u || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const url = new URL(u);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}
export const hostOf = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
};

export function friendlyError(e) {
  if (e?.userMessage) return e.userMessage;
  if (e?.code === "permission-denied") return "That isn't allowed.";
  if (e?.code === "unavailable") return "You seem to be offline. Check your connection and try again.";
  console.error(e);
  return "Something went wrong. Please try again.";
}
export const userError = (m) => Object.assign(new Error(m), { userMessage: m });

// The question on the front door, asked on every visit.
export const GATE = {
  question: "Which chips are Zara's favourite?",
  options: ["Kurkure", "Blue Lay's", "Fish and chips"],
  answer: "Kurkure",
  right: { img: "photos/13-lab-coat-selfie.jpg", alt: "Dr. Zara in her lab coat", text: "Dr. Zara invites you in!" },
  wrong: { img: "photos/01-captain-uniform-sunflowers.jpg", alt: "Zara in a captain's uniform, hand raised to stop you", text: "Dictator Za stops you for being a larper!" },
};

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
