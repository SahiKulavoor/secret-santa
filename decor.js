// Little Christmas things on the table. Some of them do something when you tap them.
import { fx, reducedMotion } from "./fx.js";

const $ = (s, r = document) => r.querySelector(s);

// ── Tiny synth for chimes and bells (only ever starts from a tap) ──
let ac = null;
function tone(freq, dur = 1.2, gain = 0.14) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    const t = ac.currentTime;
    [1, 2.76, 5.4].forEach((m, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "sine";
      o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain / (i + 1.5), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (i + 1));
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + dur);
    });
  } catch {
    /* no audio, no problem */
  }
}
const jingle = () => {
  for (let k = 0; k < 9; k++) setTimeout(() => tone(2300 + Math.random() * 1500, 0.32, 0.05), k * 42 + Math.random() * 30);
};
const NOTES = [1047, 1175, 1319, 1568, 1760, 2093]; // C major pentatonic

function centerOf(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 3];
}
function restart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
}
function say(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "show ok";
  clearTimeout(say.timer);
  say.timer = setTimeout(() => (t.className = ""), 3000);
}

// ── Drawings ─────────────────────────────────────────────────
const CANDLE = `<svg viewBox="0 0 60 130" aria-hidden="true">
  <defs>
    <radialGradient id="cGlow"><stop offset="0" stop-color="#ffd76a" stop-opacity=".75"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient>
    <linearGradient id="cFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6d0"/><stop offset=".45" stop-color="#ffd257"/><stop offset="1" stop-color="#ff7a1a"/></linearGradient>
    <linearGradient id="cBody" x1="0" x2="1"><stop offset="0" stop-color="#7d0f20"/><stop offset=".4" stop-color="#d63a4f"/><stop offset="1" stop-color="#7d0f20"/></linearGradient>
    <linearGradient id="cBrass" x1="0" x2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".5" stop-color="#f3d27a"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
  </defs>
  <g class="c-light"><circle cx="30" cy="34" r="30" fill="url(#cGlow)"/>
    <g class="c-flame"><path d="M30 14C37 27 39 36 30 47 21 36 23 27 30 14Z" fill="url(#cFlame)"/><path d="M30 34c3 4 3 8 0 11-3-3-3-7 0-11z" fill="#8fc3ff" opacity=".7"/></g></g>
  <g class="c-smoke"><circle cx="30" cy="42" r="3"/><circle cx="31" cy="42" r="4"/><circle cx="29" cy="42" r="5"/></g>
  <line x1="30" y1="44" x2="30" y2="52" stroke="#2b1a0e" stroke-width="2" stroke-linecap="round"/>
  <rect x="19" y="50" width="22" height="56" rx="3" fill="url(#cBody)"/>
  <ellipse cx="30" cy="50.5" rx="11" ry="3.2" fill="#e25467"/>
  <path d="M21 52q2 9 4 1M33 52q2 13 4 1" stroke="#e86577" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="30" cy="109" rx="27" ry="7.5" fill="url(#cBrass)"/><ellipse cx="30" cy="106" rx="16" ry="4" fill="#c99a3c"/>
</svg>`;

const MUG = `<svg viewBox="0 0 92 112" aria-hidden="true">
  <defs><linearGradient id="mBody" x1="0" x2="1"><stop offset="0" stop-color="#8c1325"/><stop offset=".45" stop-color="#d0313f"/><stop offset="1" stop-color="#8c1325"/></linearGradient></defs>
  <g class="steam" fill="none" stroke="rgba(255,250,240,.6)" stroke-width="3" stroke-linecap="round">
    <path class="s1" d="M32 40q-6-8 0-16t0-16"/><path class="s2" d="M44 38q-6-8 0-16t0-16"/><path class="s3" d="M56 40q-6-8 0-16t0-16"/></g>
  <path d="M68 58q19 0 19 15t-19 15" stroke="#a51d2f" stroke-width="7" fill="none"/>
  <rect x="17" y="46" width="52" height="56" rx="7" fill="url(#mBody)"/>
  <rect x="17" y="64" width="52" height="11" fill="#f6ead2"/>
  <g fill="#c62c41"><circle cx="26" cy="69.5" r="2"/><circle cx="36" cy="69.5" r="2"/><circle cx="46" cy="69.5" r="2"/><circle cx="56" cy="69.5" r="2"/><circle cx="64" cy="69.5" r="1.6"/></g>
  <ellipse cx="43" cy="46.5" rx="26" ry="6.5" fill="#5b2f17" stroke="#b02436" stroke-width="2"/>
  <g fill="#fffaf0"><rect x="31" y="41" width="8" height="7" rx="2" transform="rotate(-12 35 44)"/><rect x="43" y="42" width="8" height="7" rx="2" transform="rotate(9 47 45)"/><rect x="52" y="40" width="7" height="6" rx="2"/></g>
</svg>`;

const GIFT = `<svg viewBox="0 0 92 104" aria-hidden="true">
  <defs><linearGradient id="gBox" x1="0" x2="1"><stop offset="0" stop-color="#14502f"/><stop offset=".5" stop-color="#23824b"/><stop offset="1" stop-color="#14502f"/></linearGradient>
  <linearGradient id="gRib" x1="0" x2="1"><stop offset="0" stop-color="#b9842a"/><stop offset=".5" stop-color="#ffe08a"/><stop offset="1" stop-color="#b9842a"/></linearGradient></defs>
  <rect x="13" y="46" width="66" height="52" rx="2" fill="url(#gBox)"/>
  <rect x="41" y="46" width="10" height="52" fill="url(#gRib)"/>
  <g class="g-lid">
    <rect x="8" y="33" width="76" height="15" rx="2" fill="#1b6a3e"/>
    <rect x="41" y="33" width="10" height="15" fill="url(#gRib)"/>
    <path d="M46 33C30 14 20 32 46 33ZM46 33C62 14 72 32 46 33Z" fill="#f0c65c" stroke="#a87a22" stroke-width="1.5"/>
    <circle cx="46" cy="32" r="4.5" fill="#e2b04c" stroke="#a87a22" stroke-width="1.2"/>
  </g>
</svg>`;

const BELLS = `<svg viewBox="18 8 64 76" aria-hidden="true">
  <defs><radialGradient id="bGold" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff3c0"/><stop offset=".4" stop-color="#e9bb4f"/><stop offset="1" stop-color="#8a5f17"/></radialGradient></defs>
  <g class="bell b1" transform="translate(38 34) rotate(-14)"><g class="swing">
    <path d="M-13 10C-13-6 13-6 13 10L17 34Q0 41-17 34Z" fill="url(#bGold)" stroke="#7a5212" stroke-width="1.2"/>
    <circle cx="0" cy="37" r="4" fill="#7a5212"/></g></g>
  <g class="bell b2" transform="translate(62 34) rotate(14)"><g class="swing">
    <path d="M-13 10C-13-6 13-6 13 10L17 34Q0 41-17 34Z" fill="url(#bGold)" stroke="#7a5212" stroke-width="1.2"/>
    <circle cx="0" cy="37" r="4" fill="#7a5212"/></g></g>
  <path d="M50 22C36 8 28 22 50 24ZM50 22C64 8 72 22 50 24Z" fill="#c62c41" stroke="#7a0f1f" stroke-width="1.2"/>
  <path d="M48 24l-7 15M52 24l7 15" stroke="#c62c41" stroke-width="4" stroke-linecap="round"/>
  <circle cx="50" cy="23" r="4" fill="#a3172b"/>
</svg>`;

const COOKIE = `<svg viewBox="0 0 90 76" aria-hidden="true">
  <defs>
    <radialGradient id="kDough" cx=".45" cy=".4"><stop offset="0" stop-color="#e7a85e"/><stop offset="1" stop-color="#a8622b"/></radialGradient>
    <mask id="kBites" maskUnits="userSpaceOnUse" x="0" y="0" width="90" height="76">
      <rect width="90" height="76" fill="#fff"/>
      <g class="bites" fill="#000"><circle class="k1" cx="74" cy="20" r="11"/><circle class="k1" cx="80" cy="33" r="9"/>
        <circle class="k2" cx="70" cy="48" r="12"/><circle class="k2" cx="62" cy="60" r="10"/>
        <circle class="k3" cx="40" cy="12" r="14"/><circle class="k3" cx="24" cy="18" r="12"/></g>
    </mask>
  </defs>
  <ellipse cx="45" cy="66" rx="40" ry="8" fill="#f4f1ea" stroke="#d8d0c0"/>
  <g mask="url(#kBites)">
    <circle cx="45" cy="36" r="30" fill="url(#kDough)"/>
    <path d="M24 30q6-6 12 0t12 0 12 0M26 44q6-6 12 0t12 0 12 0" stroke="#fffaf0" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g fill="#c62c41"><circle cx="35" cy="24" r="2.4"/><circle cx="57" cy="40" r="2.4"/></g><g fill="#2a8a4f"><circle cx="45" cy="52" r="2.4"/><circle cx="31" cy="38" r="2.2"/></g>
  </g>
  <g class="crumbs" fill="#b8733a"><circle cx="70" cy="66" r="1.6"/><circle cx="76" cy="63" r="1.2"/><circle cx="64" cy="68" r="1.4"/></g>
</svg>`;

const CANE = `<svg viewBox="0 0 40 112" aria-hidden="true">
  <path d="M28 106V32C28 10 8 10 8 27" stroke="#fffaf2" stroke-width="9" fill="none" stroke-linecap="round"/>
  <path d="M28 106V32C28 10 8 10 8 27" stroke="#c8182f" stroke-width="9" fill="none" stroke-dasharray="6 8" stroke-linecap="butt"/>
</svg>`;

const PINECONE = `<svg viewBox="0 0 56 64" aria-hidden="true">
  <path d="M30 6c3-4 9-4 12-1" stroke="#2a6b40" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M38 4l6-3M40 7l7-1M36 2l2-2" stroke="#2a6b40" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="28" cy="36" rx="17" ry="25" fill="#5a3416"/>
  <g fill="#8a5428" stroke="#3e220c" stroke-width="1">
    ${[[14, 2], [21, 3], [28, 4], [35, 3], [42, 4], [49, 3], [55, 2]]
      .map(([y, n]) =>
        Array.from({ length: n }, (_, c) => {
          const x = 28 - (n - 1) * 4.6 + c * 9.2;
          return `<path d="M${x - 5.5} ${y}q5.5 10 11 0q-5.5 3.5-11 0z"/>`;
        }).join("")
      )
      .join("")}
  </g>
</svg>`;

const MESSAGES = [
  "Ho ho ho! 🎅",
  "Merry Christmas, Kohinoor 102! 🎄",
  "An elf says: add something to your wishlist 📜",
  "You found a candy cane 🍬",
  "Santa approves of your vibes ✨",
  "Warm cocoa and good company ☕",
  "Shhh… keep your Secret Santa secret 🤫",
];

// ── Build & wire up ──────────────────────────────────────────
export function initDecor() {
  const row = $("#decor");
  row.innerHTML = `
    <button class="deco candle" aria-label="Blow out the candle">${CANDLE}</button>
    <span class="deco cane">${CANE}</span>
    <span class="deco mug">${MUG}</span>
    <button class="deco gift" aria-label="Open the little gift">${GIFT}</button>
    <button class="deco cookie" aria-label="Take a bite of the cookie">${COOKIE}</button>
    <span class="deco pinecone">${PINECONE}</span>
    <button class="deco bells" aria-label="Ring the bells">${BELLS}</button>`;

  const candle = $(".candle", row);
  candle.onclick = () => {
    const out = candle.classList.toggle("out");
    candle.setAttribute("aria-label", out ? "Light the candle" : "Blow out the candle");
    if (out) restart(candle, "puff");
    else fx.burst(...centerOf(candle), 18);
  };

  let msg = 0;
  const gift = $(".gift", row);
  gift.onclick = () => {
    restart(gift, "open");
    fx.burst(...centerOf(gift), 70);
    tone(NOTES[(msg * 2) % NOTES.length], 1.4, 0.1);
    say(MESSAGES[msg++ % MESSAGES.length]);
  };

  let bites = 0;
  const cookie = $(".cookie", row);
  cookie.onclick = () => {
    bites++;
    if (bites > 3) {
      bites = 0;
      say("Santa left you a fresh cookie 🍪");
      restart(cookie, "fresh");
    }
    cookie.className = cookie.className.replace(/\s?b[0-3]\b/g, "") + (bites ? ` b${bites}` : "");
    cookie.setAttribute("aria-label", bites === 3 ? "Finish the cookie" : "Take a bite of the cookie");
  };

  const bells = $(".bells", row);
  bells.onclick = () => {
    restart(bells, "ring");
    jingle();
    fx.trail(...centerOf(bells), 8);
  };

  // Baubles hang from the fairy lights (drawn in scene.js); hover or tap to swing + chime.
  const ring = (b) => {
    if (b.classList.contains("swing-hard") && b._t && performance.now() - b._t < 250) return;
    b._t = performance.now();
    restart(b, "swing-hard");
    tone(NOTES[+b.dataset.n % NOTES.length], 1.6, 0.11);
    if (!reducedMotion()) fx.trail(...centerOf(b), 4);
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".bauble");
    if (b) ring(b);
  });
  document.addEventListener("pointerover", (e) => {
    const b = e.target.closest?.(".bauble");
    if (b && e.pointerType === "mouse" && !b.contains(e.relatedTarget)) {
      restart(b, "swing-hard");
    }
  });
}
