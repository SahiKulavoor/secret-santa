import { CONFIG } from "./config.js";
import * as store from "./store.js";
import { slugify, allowedFn, hasPerfectMatching, drawCandidates, randomPick, shuffle } from "./draw.js";
import { initScene } from "./scene.js";
import { fx, reducedMotion } from "./fx.js";

// ── The exchange, straight from config.js ────────────────────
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
  return {
    title: CONFIG.title,
    budget: CONFIG.budget || "",
    note: CONFIG.note || "",
    participantIds,
    names,
    exclusions,
  };
}
const EVENT = buildEvent();

// ── Paths ────────────────────────────────────────────────────
const E = `events/${CONFIG.eventId}`;
const P = {
  pool: `${E}/meta/pool`,
  people: `${E}/people`,
  wishes: `${E}/wishlists`,
  claim: (id) => `${E}/claims/${id}`,
  person: (id) => `${E}/people/${id}`,
  wish: (id) => `${E}/wishlists/${id}`,
  assign: (id) => `${E}/assignments/${id}`,
};

// ── State ────────────────────────────────────────────────────
const state = {
  loaded: { people: false, wishes: false },
  people: {},
  wishes: {},
  me: null, // participant id this device has joined as
  assignment: null, // { receiver }
  view: null,
  revealed: false,
  drawing: false,
  myWishDirty: false,
  tab: "draw", // "draw" | "wishes"
};
const MAX_WISHES = 5;

// ── Helpers ──────────────────────────────────────────────────
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ids = () => EVENT.participantIds;
const nameOf = (id) => EVENT.names[id] || id;
const firstName = (id) => nameOf(id).split(" ")[0];
const nl2br = (s) => esc(s).replace(/\n/g, "<br>");

function safeUrl(u) {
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
const hostOf = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
};

function toast(msg, kind = "") {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "show " + kind;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = ""), 3200);
}
function friendlyError(e) {
  if (e?.userMessage) return e.userMessage;
  if (e?.code === "permission-denied") return "That isn't allowed.";
  if (e?.code === "unavailable") return "You seem to be offline. Check your connection and try again.";
  console.error(e);
  return "Something went wrong. Please try again.";
}
const userError = (m) => Object.assign(new Error(m), { userMessage: m });

// ── Modal ────────────────────────────────────────────────────
function openModal(html, onMount) {
  const root = $("#modal-root");
  root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">
    <button class="modal-x" aria-label="Close">×</button>${html}</div></div>`;
  const close = () => (root.innerHTML = "");
  $(".modal-x", root).onclick = close;
  $(".modal-backdrop", root).onclick = (e) => e.target.classList.contains("modal-backdrop") && close();
  onMount?.($(".modal", root), close);
  setTimeout(() => $(".modal .btn", root)?.focus(), 50);
  return close;
}

// ── Header ───────────────────────────────────────────────────
function renderHeader() {
  document.title = CONFIG.title;
  $("#masthead").innerHTML = `
    ${store.DEMO ? `<p class="demo-bar">Demo mode: data stays in this browser. Add your Firebase settings in <code>config.js</code> to go live.</p>` : ""}
    <h1>${esc(CONFIG.title)}</h1>
    ${EVENT.budget ? `<span class="tag-wrap"><span class="tag">Budget ${esc(EVENT.budget)}</span></span>` : ""}`;
  $("#foot").innerHTML = `Made with ❤️ for ${esc(CONFIG.title)}`;
}

// Bring the top of the scroll into view (only if we're below it).
function scrollToPaper() {
  const top = $(".scroll").getBoundingClientRect().top + scrollY - 16;
  if (scrollY > top) scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
}

// ── Rendering ────────────────────────────────────────────────
function render() {
  if (!Object.values(state.loaded).every(Boolean)) return;
  const view = state.me ? "me" : "home";
  if (view !== state.view) {
    state.view = view;
    state.myWishDirty = false;
    (view === "me" ? renderMe : renderHome)();
    scrollToPaper();
  } else if (view === "me") refreshMe();
  else refreshHome();
}

// ── Tabs: The Draw / Wishlists ───────────────────────────────
const hasWish = (w) => !!(w && (w.items?.length || w.notes));

function tabsHtml() {
  return `<nav class="tabs" role="tablist" aria-label="Sections">
    <button class="tab" role="tab" id="tab-draw" aria-controls="panel-draw" data-tab="draw">🎁 The Draw</button>
    <button class="tab" role="tab" id="tab-wishes" aria-controls="panel-wishes" data-tab="wishes">📜 Wishlists <span class="count" id="wishCount"></span></button>
  </nav>`;
}

function bindTabs() {
  $$(".tab").forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
  applyTab();
}

function applyTab() {
  for (const t of ["draw", "wishes"]) {
    const on = state.tab === t;
    $(`#tab-${t}`)?.setAttribute("aria-selected", String(on));
    const panel = $(`#panel-${t}`);
    if (panel) panel.hidden = !on;
  }
}

function setTab(t) {
  if (state.tab === t) return;
  state.tab = t;
  applyTab();
  scrollToPaper();
}

function wishesPanelIntro() {
  return state.me
    ? ""
    : `<section class="card center">
        <h2>Wishlists</h2>
        <p class="muted">Everyone's gift ideas, in one place. Pick your name on <button class="link-btn" data-goto="draw">The Draw</button> tab to add your own.</p>
      </section>`;
}

// Everyone's lists (yours is the editable one above, so it's left out here).
function renderAllWishes() {
  const el = $("#allWishes");
  const count = ids().filter((id) => hasWish(state.wishes[id])).length;
  const c = $("#wishCount");
  if (c) c.textContent = count;
  if (!el) return;
  el.innerHTML = ids()
    .filter((id) => id !== state.me)
    .map((id) => {
      const body = wishItemsHtml(state.wishes[id]);
      return `<article class="wish-card">
        <h4>${esc(nameOf(id))}</h4>
        ${body || `<p class="empty">Nothing added yet.</p>`}
      </article>`;
    })
    .join("");
}

function allWishesHtml() {
  return `<section class="card">
    <h3>${state.me ? "Everyone else's wishlists" : "Everyone's wishlists"}</h3>
    <p class="muted small">Up to ${MAX_WISHES} ideas each. These update live.</p>
    <div class="wish-grid" id="allWishes"></div>
  </section>`;
}

function bindGoto() {
  $$("[data-goto]").forEach((b) => (b.onclick = () => setTab(b.dataset.goto)));
}

// ── Home: select your name ───────────────────────────────────
function nameOptions(selected) {
  return ids()
    .map((id) => {
      const s = state.people[id] || {};
      const tag = s.drawn ? " — drawn ✓" : s.claimed ? " — joined" : "";
      return `<option value="${esc(id)}" ${selected === id ? "selected" : ""}>${esc(nameOf(id))}${tag}</option>`;
    })
    .join("");
}

function renderHome() {
  $("#app").innerHTML = `
    ${tabsHtml()}
    <div class="panel" id="panel-draw" role="tabpanel" aria-labelledby="tab-draw">
    <section class="card pick-card">
      <div class="big-emoji" aria-hidden="true">🎁</div>
      <h2>Who are you?</h2>
      <p class="muted">Select your name to join, then draw the person you'll get a gift for.</p>
      <form id="pickForm" class="pick-form">
        <label class="sr" for="nameSelect">Your name</label>
        <select id="nameSelect" required>
          <option value="" disabled selected>Select your name…</option>
          ${nameOptions("")}
        </select>
        <button class="btn primary" type="submit">Continue</button>
      </form>
    </section>
    <section class="card" id="board"></section>
    ${noteHtml()}
    ${rulesHtml()}
    </div>
    <div class="panel" id="panel-wishes" role="tabpanel" aria-labelledby="tab-wishes">
      ${wishesPanelIntro()}
      ${allWishesHtml()}
    </div>`;
  bindTabs();
  bindGoto();
  $("#pickForm").onsubmit = (e) => {
    e.preventDefault();
    const id = $("#nameSelect").value;
    if (!id) return toast("Select your name first.");
    join(id);
  };
  renderBoard();
  renderAllWishes();
}

function refreshHome() {
  const sel = $("#nameSelect");
  if (sel) {
    const v = sel.value;
    sel.innerHTML = `<option value="" disabled ${v ? "" : "selected"}>Select your name…</option>${nameOptions(v)}`;
  }
  renderBoard();
  renderAllWishes();
}

// Joining binds the name to this browser. Only this browser can open that
// name's draw afterwards — so others can't peek at it.
async function join(id) {
  let existing;
  try {
    existing = await store.get(P.claim(id));
  } catch (e) {
    if (e?.code === "permission-denied") return takenModal(id);
    return toast(friendlyError(e), "bad");
  }
  if (existing) return enterAs(id, `Welcome back, ${firstName(id)}!`); // this browser already owns it

  openModal(
    `<h3>Are you ${esc(nameOf(id))}?</h3>
     <p class="muted">Your name will be locked to this phone/browser so nobody else can see your draw. Always open the link here, in the same browser.</p>
     <div class="stack">
       <button class="btn primary" id="yesMe">Yes, I'm ${esc(firstName(id))}</button>
       <button class="btn ghost" id="noMe">No, go back</button>
     </div>`,
    (m, close) => {
      $("#noMe", m).onclick = close;
      $("#yesMe", m).onclick = async (e) => {
        e.target.disabled = true;
        try {
          await store.batch([
            { op: "set", path: P.claim(id), data: { uid: store.uid } },
            { op: "set", path: P.person(id), data: { claimed: true }, merge: true },
          ]);
          close();
          enterAs(id, `You're in, ${firstName(id)}! 🎉`);
        } catch (err) {
          close();
          if (err?.code === "permission-denied") takenModal(id);
          else toast(friendlyError(err), "bad");
        }
      };
    }
  );
}

function takenModal(id) {
  openModal(
    `<h3>${esc(nameOf(id))} is already taken</h3>
     <p class="muted">Someone has already joined as ${esc(firstName(id))} on another phone or browser.</p>
     <p class="muted">If that's you, open the link on the phone and browser you used before. If it wasn't you, ask the organizer to unlock your name.</p>
     <button class="btn primary" id="okTaken">OK</button>`,
    (m, close) => ($("#okTaken", m).onclick = close)
  );
}

async function enterAs(id, msg) {
  store.prefs.set("me", id);
  state.me = id;
  await loadAssignment();
  toast(msg, "ok");
  render();
}

// ── Me: draw + wishlists ─────────────────────────────────────
async function loadAssignment() {
  try {
    state.assignment = state.me ? await store.get(P.assign(state.me)) : null;
  } catch {
    state.assignment = null;
  }
}

function renderMe() {
  const me = state.me;
  $("#app").innerHTML = `
    ${tabsHtml()}
    <div class="panel" id="panel-draw" role="tabpanel" aria-labelledby="tab-draw">
    <section class="hello">
      <p class="eyebrow">Merry Christmas</p>
      <h2>${esc(nameOf(me))}</h2>
      <button class="link-btn" id="notMe">Not you?</button>
    </section>
    <section class="card draw" id="drawCard"></section>
    <section class="card" id="gifteeWish"></section>
    <section class="card" id="board"></section>
    ${noteHtml()}
    ${rulesHtml()}
    </div>
    <div class="panel" id="panel-wishes" role="tabpanel" aria-labelledby="tab-wishes">
      <section class="card" id="myWish"></section>
      ${allWishesHtml()}
    </div>`;
  bindTabs();
  $("#notMe").onclick = () => {
    store.prefs.remove("me");
    state.me = null;
    state.assignment = null;
    state.revealed = false;
    render();
  };
  renderMyWish();
  refreshMe();
}

function refreshMe() {
  if (!state.drawing) renderDrawCard();
  renderGifteeWish();
  renderBoard();
  renderAllWishes();
  if (!state.myWishDirty) renderMyWish();
}

// The name is written on the parchment in gold ink, revealed left to right
// while sparks fall off the (invisible) quill.
function inkStageHtml(placeholder, masked = true) {
  return `<div class="ink-stage" id="inkStage">
    <svg viewBox="0 0 600 150" aria-hidden="true">
      <defs>
        <linearGradient id="inkEdgeGrad"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
        <mask id="inkMask" maskUnits="userSpaceOnUse" x="-100" y="-100" width="800" height="350">
          <rect id="inkSolid" x="-100" y="-100" width="0" height="350" fill="#fff"/>
          <rect id="inkEdge" x="-100" y="-100" width="46" height="350" fill="url(#inkEdgeGrad)"/>
        </mask>
        <filter id="inkBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
      </defs>
      ${placeholder ? `<text class="ink-q" x="300" y="104" text-anchor="middle">?</text>` : ""}
      <text id="inkGlow" x="300" y="104" text-anchor="middle" filter="url(#inkBlur)" ${masked ? 'mask="url(#inkMask)"' : ""}></text>
      <text id="inkText" x="300" y="104" text-anchor="middle" ${masked ? 'mask="url(#inkMask)"' : ""}></text>
    </svg>
  </div>`;
}

// Put the name on the stage, sized to fit the line. Resolves with its box.
async function setInk(name) {
  const text = $("#inkText");
  const glow = $("#inkGlow");
  if (!text) return null;
  try {
    await document.fonts.load('italic 700 96px "Playfair Display"');
  } catch {}
  for (const t of [text, glow]) {
    t.textContent = name;
    t.style.fontSize = "96px";
  }
  let bb = text.getBBox();
  if (bb.width > 520) {
    const size = (96 * 520) / bb.width + "px";
    text.style.fontSize = glow.style.fontSize = size;
    bb = text.getBBox();
  }
  return bb;
}

function showInk() {
  ["#inkText", "#inkGlow"].forEach((s) => $(s)?.removeAttribute("mask"));
}

async function writeName(name, ms) {
  const svg = $("#inkStage svg");
  const bb = await setInk(name);
  if (!bb || !svg) return;
  if (reducedMotion()) return showInk();
  const text = $("#inkText");
  const glow = $("#inkGlow");
  const solid = $("#inkSolid");
  const edge = $("#inkEdge");
  $(".ink-q", svg)?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  for (const t of [text, glow]) t.style.setProperty("--write", ms + "ms");
  text.classList.add("writing");
  glow.classList.add("on");
  const x0 = bb.x - 10;
  const x1 = bb.x + bb.width + 50;
  const pt = svg.createSVGPoint();
  const start = performance.now();
  await new Promise((done) => {
    const step = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = x0 + (x1 - x0) * e;
      solid.setAttribute("width", Math.max(0, x + 100));
      edge.setAttribute("x", x);
      // the quill tip bobs up and down along the letters
      pt.x = Math.min(x, bb.x + bb.width);
      pt.y = bb.y + bb.height * (0.5 + 0.28 * Math.sin(t * Math.PI * 10));
      const m = svg.getScreenCTM();
      if (m && t < 1) {
        const p = pt.matrixTransform(m);
        fx.trail(p.x, p.y, 3);
      }
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
  showInk();
  await new Promise((r) => setTimeout(r, 250));
}

function stageCenter() {
  const r = $("#inkStage").getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height * 0.5];
}

function renderDrawCard(opts = {}) {
  const el = $("#drawCard");
  const a = state.assignment;
  if (a && state.revealed) {
    el.innerHTML = `
      <p class="eyebrow">You are the Secret Santa for</p>
      ${inkStageHtml(false, !!opts.write)}
      <p class="sr" aria-live="polite">${esc(nameOf(a.receiver))}</p>
      <p class="small muted">Keep it secret until the exchange! 🤫 You can come back to this link on this phone any time to see it again.</p>
      <button class="link-btn" id="hideBtn">Hide the name</button>`;
    $("#hideBtn").onclick = () => {
      state.revealed = false;
      renderDrawCard();
      renderGifteeWish();
    };
    if (opts.write) writeName(nameOf(a.receiver), 1300);
    else setInk(nameOf(a.receiver)).then(showInk);
    return;
  }
  if (a) {
    el.innerHTML = `
      <p class="eyebrow">Your giftee is sealed inside</p>
      <button class="seal-btn" id="revealBtn" aria-label="Reveal the name you drew">K·102</button>
      <p class="small muted">Tap the seal to reveal. It's hidden so nobody peeks over your shoulder.</p>`;
    $("#revealBtn").onclick = () => {
      state.revealed = true;
      renderDrawCard({ write: true });
      renderGifteeWish();
    };
    return;
  }
  const drawn = ids().filter((id) => state.people[id]?.drawn).length;
  el.innerHTML = `
    <h3 id="drawLead">Your name is in the hat</h3>
    <p class="muted" id="drawHelp">Draw the person you'll buy a gift for. You can't get yourself, and only you will ever see who you got.</p>
    ${inkStageHtml(true)}
    <button class="btn gold big" id="drawBtn">✨ Draw a name</button>
    <p class="small muted" id="drawCount">${drawn} of ${ids().length} have drawn so far.</p>`;
  $("#drawBtn").onclick = doDraw;
}

async function doDraw() {
  const me = state.me;
  const btn = $("#drawBtn");
  btn.disabled = true;
  btn.textContent = "Sprinkling the magic…";
  state.drawing = true;
  const stage = $("#inkStage");
  stage.classList.add("charging");
  const magic = fx.gather(...stageCenter(), 1600);
  let receiver;
  try {
    receiver = await store.tx(async (t) => {
      const existing = await t.get(P.assign(me));
      if (existing) return existing.receiver;
      const pool = (await t.get(P.pool)) || { taken: [] };
      const all = ids();
      const ppl = await Promise.all(all.map((id) => t.get(P.person(id))));
      const givers = all.filter((id, i) => !ppl[i]?.drawn);
      const receivers = all.filter((id) => !pool.taken.includes(id));
      if (!givers.includes(me)) throw userError("Looks like you've already drawn. Refresh the page.");
      const options = drawCandidates(me, givers, receivers, EVENT.exclusions);
      if (!options.length) throw userError("No valid name is left for you — please tell the organizer.");
      const r = randomPick(options);
      t.set(P.assign(me), { receiver: r });
      t.set(P.pool, { taken: shuffle([...pool.taken, r]) }); // shuffled so the order reveals nothing
      t.set(P.person(me), { claimed: true, drawn: true }, true);
      return r;
    });
  } catch (e) {
    await magic;
    state.drawing = false;
    toast(friendlyError(e), "bad");
    renderDrawCard();
    return;
  }
  await magic;
  stage.classList.remove("charging");
  fx.burst(...stageCenter(), 40);
  ["#drawBtn", "#drawHelp", "#drawCount"].forEach((s) => $(s)?.classList.add("fade-out"));
  const lead = $("#drawLead");
  lead.textContent = "You are the Secret Santa for…";
  lead.animate?.([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 500 });
  await writeName(nameOf(receiver), 2600);
  fx.burst(...stageCenter(), 130);
  await new Promise((r) => setTimeout(r, 900));
  state.assignment = { receiver };
  state.revealed = true;
  state.drawing = false;
  renderDrawCard();
  renderGifteeWish();
}

function wishItemsHtml(w) {
  if (!w || (!w.items?.length && !w.notes)) return "";
  return `
    ${w.items?.length ? `<ul class="wish-list">${w.items
      .slice(0, MAX_WISHES)
      .map((it) => {
        const url = safeUrl(it.link);
        return `<li><span>${esc(it.text)}</span>${url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(hostOf(url))} ↗</a>` : ""}</li>`;
      })
      .join("")}</ul>` : ""}
    ${w.notes ? `<p class="wish-notes">${nl2br(w.notes)}</p>` : ""}`;
}

function renderGifteeWish() {
  const el = $("#gifteeWish");
  const a = state.assignment;
  if (!a || state.drawing) return (el.innerHTML = "");
  const body = wishItemsHtml(state.wishes[a.receiver]);
  el.innerHTML = `
    <h3>${state.revealed ? `${esc(firstName(a.receiver))}'s wishlist` : "Your giftee's wishlist"}</h3>
    ${
      !state.revealed
        ? `<p class="muted">Reveal your name above to see their wishlist.</p>`
        : body || `<p class="muted">${esc(firstName(a.receiver))} hasn't added anything yet. This updates live — check back later.</p>`
    }
    ${EVENT.budget && state.revealed ? `<p class="small muted">Remember the budget: ${esc(EVENT.budget)}.</p>` : ""}`;
}

function renderMyWish() {
  const el = $("#myWish");
  const w = state.wishes[state.me] || { items: [], notes: "" };
  const items = w.items?.length ? w.items.slice(0, MAX_WISHES) : [{ text: "", link: "" }];
  el.innerHTML = `
    <h3>Your wishlist</h3>
    <p class="muted small">Add up to ${MAX_WISHES} gift ideas. Everyone can see your list, including your Secret Santa.</p>
    <form id="wishForm" class="stack">
      <div id="wishRows">${items.map(wishRow).join("")}</div>
      <button type="button" class="btn ghost small-btn" id="addRow" ${items.length >= MAX_WISHES ? "hidden" : ""}>+ Add an idea <span class="muted">(${items.length}/${MAX_WISHES})</span></button>
      <label>Anything else? <span class="muted">(sizes, favourite colours, things you don't want)</span>
        <textarea name="notes" rows="3" maxlength="600" placeholder="e.g. Size M · love coffee & dark chocolate · no candles please">${esc(w.notes || "")}</textarea>
      </label>
      <div class="row">
        <button class="btn primary" type="submit">Save wishlist</button>
        <span class="saved small muted">${w.updatedAt ? "Saved ✓" : ""}</span>
      </div>
    </form>`;
  const form = $("#wishForm");
  const syncAddRow = () => {
    const n = $$(".wish-row", form).length;
    const b = $("#addRow");
    b.hidden = n >= MAX_WISHES;
    b.innerHTML = `+ Add an idea <span class="muted">(${n}/${MAX_WISHES})</span>`;
  };
  const markDirty = () => {
    state.myWishDirty = true;
    $(".saved", form).textContent = "Unsaved changes";
  };
  form.oninput = markDirty;
  $("#addRow").onclick = () => {
    if ($$(".wish-row", form).length >= MAX_WISHES) return toast(`That's the limit: ${MAX_WISHES} ideas.`);
    $("#wishRows").insertAdjacentHTML("beforeend", wishRow({ text: "", link: "" }));
    syncAddRow();
    $$(".wish-row input", form).at(-2).focus();
    markDirty();
  };
  form.onclick = (e) => {
    if (e.target.classList.contains("row-x")) {
      e.target.closest(".wish-row").remove();
      syncAddRow();
      markDirty();
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const rows = $$(".wish-row", form)
      .map((r) => ({ text: $(".w-text", r).value.trim().slice(0, 140), link: safeUrl($(".w-link", r).value).slice(0, 500) }))
      .filter((r) => r.text)
      .slice(0, MAX_WISHES);
    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    try {
      await store.set(P.wish(state.me), { items: rows, notes: form.notes.value.trim().slice(0, 600), updatedAt: Date.now() });
      state.myWishDirty = false;
      toast("Wishlist saved 🎁", "ok");
      renderMyWish();
    } catch (err) {
      toast(friendlyError(err), "bad");
      btn.disabled = false;
    }
  };
}

function wishRow(it) {
  return `<div class="wish-row">
    <input class="w-text" placeholder="Gift idea" maxlength="140" value="${esc(it.text)}" aria-label="Gift idea">
    <input class="w-link" placeholder="Link (optional)" inputmode="url" value="${esc(it.link)}" aria-label="Link (optional)">
    <button type="button" class="row-x" aria-label="Remove">×</button>
  </div>`;
}

function renderBoard() {
  const el = $("#board");
  if (!el) return;
  const list = ids();
  const drawn = list.filter((id) => state.people[id]?.drawn).length;
  const joined = list.filter((id) => state.people[id]?.claimed).length;
  el.innerHTML = `
    <h3>Everyone</h3>
    <p class="muted small">${joined}/${list.length} joined · ${drawn}/${list.length} drawn. Nobody can see who got whom.</p>
    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${drawn}">
      <span style="width:${(drawn / list.length) * 100}%"></span>
    </div>
    <ul class="board">
      ${list
        .map((id) => {
          const p = state.people[id] || {};
          const w = state.wishes[id];
          const hasWish = w && (w.items?.length || w.notes);
          return `<li class="${p.drawn ? "is-drawn" : p.claimed ? "is-joined" : ""}">
            <span class="dot" aria-hidden="true"></span>
            <span class="b-name">${esc(nameOf(id))}${id === state.me ? " <em>(you)</em>" : ""}</span>
            <span class="b-tags">${hasWish ? `<span title="Has a wishlist">📝</span>` : ""}${p.drawn ? "Drawn" : p.claimed ? "Joined" : "Not yet"}</span>
          </li>`;
        })
        .join("")}
    </ul>`;
}

// ── Shared bits ──────────────────────────────────────────────
function noteHtml() {
  return EVENT.note ? `<section class="card note"><h3>From the organizer</h3><p>${nl2br(EVENT.note)}</p></section>` : "";
}

function rulesHtml() {
  return `
  <details class="card rules">
    <summary><h3>How Secret Santa works</h3></summary>
    <ol>
      <li><strong>Join.</strong> Select your own name. It gets locked to your phone so nobody else can open your draw — always use the same phone and browser.</li>
      <li><strong>Draw.</strong> Tap "Draw a name". You'll never get yourself${EVENT.exclusions.length ? " (or your partner)" : ""}, and nobody else can see who you got.</li>
      <li><strong>Wishlist.</strong> On the Wishlists tab, add up to ${MAX_WISHES} gift ideas. Everyone can see everyone's list, so your Secret Santa will too.</li>
      <li><strong>Shop.</strong> Stick to the budget${EVENT.budget ? ` of <strong>${esc(EVENT.budget)}</strong>` : ""}. Use their wishlist for ideas — a thoughtful surprise is great too.</li>
      <li><strong>Keep it secret.</strong> Don't tell anyone who you drew. Wrap the gift and label it with your giftee's name only.</li>
      <li><strong>Exchange.</strong> On the day, hand out the gifts — then everyone tries to guess who their Secret Santa was! 🎅</li>
    </ol>
  </details>`;
}

// ── Entry question (asked on every visit) ───────────────────
const GATE = {
  question: "Which chips are Zara's favourite?",
  options: ["Kurkure", "Blue Lay's", "Fish and chips"],
  answer: "Kurkure",
  right: { img: "photos/13-lab-coat-selfie.jpg", alt: "Dr. Zara in her lab coat", text: "Dr. Zara invites you to Secret Santa!" },
  wrong: { img: "photos/01-captain-uniform-sunflowers.jpg", alt: "Zara in a captain's uniform, hand raised to stop you", text: "Dictator Za stops you for being a larper!" },
};

function runGate() {
  [GATE.right.img, GATE.wrong.img].forEach((src) => (new Image().src = src)); // preload
  return new Promise((done) => {
    const ask = () => {
      $("#app").innerHTML = `
        <section class="card gate">
          <p class="eyebrow">Security check</p>
          <h2>${esc(GATE.question)}</h2>
          <p class="muted">Answer to prove you're one of us.</p>
          <div class="gate-options">
            ${GATE.options.map((o, i) => `<button class="gate-opt" data-i="${i}"><span class="gate-letter">${"ABC"[i]}</span>${esc(o)}</button>`).join("")}
          </div>
        </section>`;
      $$(".gate-opt").forEach((b) => (b.onclick = () => result(GATE.options[b.dataset.i] === GATE.answer)));
      scrollToPaper();
    };
    const result = (ok) => {
      const r = ok ? GATE.right : GATE.wrong;
      $("#app").innerHTML = `
        <section class="card gate gate-result ${ok ? "ok" : "bad"}">
          <figure class="snap"><img src="${esc(r.img)}" alt="${esc(r.alt)}" class="gate-img"></figure>
          <h2>${esc(r.text)}</h2>
          <button class="btn ${ok ? "primary" : "ghost"} big" id="gateNext">${ok ? "Let me in 🎁" : "Try again"}</button>
        </section>`;
      $("#gateNext").onclick = () => {
        if (!ok) return ask();
        done();
      };
      if (ok) {
        const b = $(".snap").getBoundingClientRect();
        fx.burst(b.left + b.width / 2, b.top + b.height / 3, 120);
      }
      scrollToPaper();
    };
    ask();
  });
}

// ── Boot ─────────────────────────────────────────────────────
async function boot() {
  if (EVENT.error) {
    document.title = CONFIG.title;
    $("#masthead").innerHTML = `<div class="mast-inner"><h1>${esc(CONFIG.title)}</h1></div>`;
    $("#app").innerHTML = `<section class="card center"><h2>Setup problem</h2><p class="error">config.js: ${esc(EVENT.error)}</p></section>`;
    return;
  }
  renderHeader();
  initScene();
  await runGate(); // asked on every visit
  $("#app").innerHTML = `<div class="loading"><span class="spinner" aria-hidden="true"></span> Loading…</div>`;
  try {
    await store.init();
  } catch (e) {
    console.error(e);
    $("#app").innerHTML = `<section class="card center"><h2>Couldn't connect</h2>
      <p class="muted">Check your internet connection and reload. (Organizer: check the Firebase settings in config.js and that Anonymous sign-in is enabled.)</p></section>`;
    return;
  }
  const savedMe = store.prefs.get("me");
  if (savedMe && EVENT.names[savedMe]) {
    try {
      const c = await store.get(P.claim(savedMe));
      if (c && c.uid === store.uid) {
        state.me = savedMe;
        await loadAssignment();
      } else store.prefs.remove("me");
    } catch {
      store.prefs.remove("me"); // unlocked by the organizer and taken by someone else
    }
  }

  const onErr = (e) => {
    console.error(e);
    toast(friendlyError(e), "bad");
  };
  store.watchCol(
    P.people,
    (p) => {
      state.people = p;
      state.loaded.people = true;
      render();
    },
    onErr
  );
  store.watchCol(
    P.wishes,
    (w) => {
      state.wishes = w;
      state.loaded.wishes = true;
      render();
    },
    onErr
  );
}

boot();
