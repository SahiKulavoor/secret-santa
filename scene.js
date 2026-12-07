// The room: fireplace video, embers, fairy lights, polaroids on the table and the photo viewer.
import { PHOTOS } from "./photos.js";
import { embers, reducedMotion } from "./fx.js";
import { initDecor } from "./decor.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Where the flames sit in the video frame (fractions of width/height), and how the frame is cropped.
const VIDEO = { w: 1280, h: 720, fireX: 0.43, fireY: 0.72, fireW: 0.16, posX: 0.42, posY: 0.78 };

export function initScene() {
  initFire();
  initLights();
  initPolaroids();
  initLightbox();
  initDecor();
}

// ── Fireplace ────────────────────────────────────────────────
function initFire() {
  const video = $("#fire");
  video.style.objectPosition = `${VIDEO.posX * 100}% ${VIDEO.posY * 100}%`;
  const saveData = navigator.connection?.saveData;
  if (!reducedMotion() && !saveData) {
    video.src = innerWidth < 760 ? "assets/fireplace-360.mp4" : "assets/fireplace-720.mp4";
    video.play().catch(() => {}); // autoplay can be refused; the poster stays
    // Pause the fire once the table covers it (saves battery on phones).
    const hero = $("#masthead");
    new IntersectionObserver(([e]) => (e.isIntersecting ? video.play().catch(() => {}) : video.pause())).observe(hero);
  }

  const scene = $(".scene");
  const hero = $("#masthead");
  embers($("#embers"), () => {
    const heroBottom = hero.getBoundingClientRect().bottom;
    if (heroBottom < 40) return null;
    const W = scene.clientWidth;
    const H = scene.clientHeight;
    const s = Math.max(W / VIDEO.w, H / VIDEO.h);
    const ox = (W - VIDEO.w * s) * VIDEO.posX;
    const oy = (H - VIDEO.h * s) * VIDEO.posY;
    return { x: ox + VIDEO.fireX * VIDEO.w * s, y: Math.min(heroBottom, oy + VIDEO.fireY * VIDEO.h * s), w: VIDEO.fireW * VIDEO.w * s, top: 0 };
  });
}

// ── Fairy lights along the table edge ────────────────────────
const BAUBLES = [
  { c: "#c8182f", kind: "round" },
  { c: "#d9a838", kind: "star" },
  { c: "#1f7a46", kind: "round" },
  { c: "#2f6fd0", kind: "drop" },
  { c: "#e7e2d8", kind: "round" },
  { c: "#a31a6a", kind: "drop" },
];
function initLights() {
  const el = $("#lights");
  const colors = ["#ffe6a3", "#ff4a5c", "#ffd04d", "#5ee08a", "#6cb8ff", "#ffe6a3", "#ff8a3d"];
  const draw = () => {
    const S = Math.max(4, Math.round(el.clientWidth / 170)); // number of swags
    const sag = 26;
    let d = "M0 2";
    for (let i = 0; i < S; i++) d += ` Q${((i + 0.5) / S) * 1000} ${2 + sag * 2} ${((i + 1) / S) * 1000} 2`;
    let bulbs = "";
    let k = 0;
    let n = 0;
    for (let i = 0; i < S; i++)
      for (const t of [0.2, 0.5, 0.8]) {
        const x = ((i + t) / S) * 100;
        const y = 2 + 4 * sag * t * (1 - t);
        if (t === 0.5 && i % 2 === 1) {
          // A bauble hangs from the low point of every other swag (tap it: it swings and chimes).
          const b = BAUBLES[n % BAUBLES.length];
          bulbs += `<button class="bauble ${b.kind}" tabindex="-1" data-n="${n}" style="left:${x}%;top:${y}px;--b:${b.c};--len:${18 + ((n * 13) % 22)}px;--sw:${(3.2 + (n % 3) * 0.5).toFixed(1)}s"><span class="string"></span><span class="ball"></span></button>`;
          n++;
          continue;
        }
        const c = colors[k % colors.length];
        bulbs += `<span class="bulb" style="left:${x}%;top:${y}px;--c:${c};--d:${((k * 0.37) % 2.4).toFixed(2)}s"></span>`;
        k++;
      }
    el.innerHTML = `<svg class="wire" viewBox="0 0 1000 60" preserveAspectRatio="none"><path d="${d}"/></svg>${bulbs}`;
  };
  draw();
  let t;
  addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(draw, 150);
  });
}

// ── Polaroids ────────────────────────────────────────────────
function initPolaroids() {
  const half = Math.ceil(PHOTOS.length / 2);
  const card = (p, i) => {
    const r = (((i * 37) % 11) - 5) * 1.25; // deterministic "random" tilt
    const dx = (((i * 53) % 9) - 4) * 3;
    const deco = i % 3 === 0 ? "taped" : i % 3 === 1 ? "pinned" : "";
    return `<button class="polaroid ${deco}" data-i="${i}" style="--r:${r}deg;--dx:${dx}px;--z:${30 - i}" aria-label="Open photo: ${esc(p.caption)}">
      <img src="photos/thumbs/${esc(p.file)}" alt="" loading="lazy" decoding="async">
    </button>`;
  };
  $("#pileL").innerHTML =
    `<div class="memo"><strong>Kohinoor 102 memories</strong><span>tap a photo to pick it up</span></div>` +
    PHOTOS.slice(0, half).map((p, i) => card(p, i)).join("");
  $("#pileR").innerHTML = PHOTOS.slice(half).map((p, i) => card(p, i + half)).join("");
}

// ── Photo viewer ─────────────────────────────────────────────
function initLightbox() {
  const lb = $("#lightbox");
  const fig = $(".lb-polaroid", lb);
  const img = $("#lbImg");
  const count = $("#lbCount");
  const N = PHOTOS.length;
  let cur = -1;
  let busy = false;
  const polaroidOf = (i) => document.querySelector(`.polaroid[data-i="${i}"]`);
  const ease = "cubic-bezier(.2,.8,.2,1)";

  const size = () => {
    const p = PHOTOS[cur];
    const maxW = Math.min(innerWidth * (innerWidth < 640 ? 0.84 : 0.72), 980);
    const maxH = innerHeight * (innerWidth < 640 ? 0.62 : 0.7);
    const k = Math.min(maxW / p.w, maxH / p.h);
    img.style.width = Math.round(p.w * k) + "px";
    img.style.height = Math.round(p.h * k) + "px";
  };
  const show = (i) => {
    cur = (i + N) % N;
    const p = PHOTOS[cur];
    img.src = `photos/thumbs/${p.file}`; // instant, already on the table
    const full = new Image();
    full.onload = () => cur === PHOTOS.indexOf(p) && (img.src = full.src);
    full.src = `photos/${p.file}`;
    img.alt = p.caption;
    count.textContent = `${cur + 1} / ${N}`;
    size();
  };
  // Transform that puts the viewer's polaroid exactly over the one on the table.
  const fromTable = (i) => {
    const el = polaroidOf(i);
    if (!el) return null;
    const a = el.getBoundingClientRect();
    const b = fig.getBoundingClientRect();
    if (!a.width || a.bottom < 0 || a.top > innerHeight) return null;
    const s = a.width / b.width;
    const r = getComputedStyle(el).getPropertyValue("--r") || "0deg";
    return `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${s}) rotate(${r})`;
  };

  const open = (i) => {
    if (busy) return;
    show(i);
    lb.hidden = false;
    document.documentElement.classList.add("lb-open");
    const from = fromTable(i);
    if (!reducedMotion()) {
      lb.animate([{ backgroundColor: "rgba(12,6,2,0)" }, { backgroundColor: "rgba(12,6,2,.86)" }], { duration: 380, easing: "ease-out" });
      fig.animate(from ? [{ transform: from }, { transform: "none" }] : [{ transform: "scale(.6)", opacity: 0 }, { transform: "none", opacity: 1 }], {
        duration: 480,
        easing: ease,
      });
    }
    $(".lb-close", lb).focus({ preventScroll: true });
  };
  const close = async () => {
    if (lb.hidden || busy) return;
    busy = true;
    const to = fromTable(cur);
    if (!reducedMotion()) {
      const a = fig.animate(to ? [{ transform: "none" }, { transform: to }] : [{ opacity: 1 }, { opacity: 0, transform: "scale(.7)" }], {
        duration: 380,
        easing: ease,
      });
      lb.animate([{ backgroundColor: "rgba(12,6,2,.86)" }, { backgroundColor: "rgba(12,6,2,0)" }], { duration: 380 });
      await a.finished.catch(() => {});
    }
    lb.hidden = true;
    document.documentElement.classList.remove("lb-open");
    polaroidOf(cur)?.focus({ preventScroll: true });
    busy = false;
  };
  const go = async (dir) => {
    if (busy) return;
    busy = true;
    if (!reducedMotion())
      await fig.animate([{ transform: "none", opacity: 1 }, { transform: `translateX(${-dir * 60}px) rotate(${-dir * 4}deg)`, opacity: 0 }], { duration: 160, easing: "ease-in" }).finished.catch(() => {});
    show(cur + dir);
    if (!reducedMotion())
      fig.animate([{ transform: `translateX(${dir * 60}px) rotate(${dir * 4}deg)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: ease });
    busy = false;
  };

  document.addEventListener("click", (e) => {
    const p = e.target.closest(".polaroid");
    if (p) open(+p.dataset.i);
  });
  $(".lb-close", lb).onclick = close;
  $(".lb-prev", lb).onclick = () => go(-1);
  $(".lb-next", lb).onclick = () => go(1);
  lb.addEventListener("click", (e) => e.target === lb && close());
  addEventListener("resize", () => !lb.hidden && size());
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "Tab") {
      // keep focus inside the viewer
      const btns = [...lb.querySelectorAll("button")];
      const i = btns.indexOf(document.activeElement);
      e.preventDefault();
      btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
    }
  });
  // Swipe on phones
  let sx = null;
  let sy = 0;
  lb.addEventListener("touchstart", (e) => ((sx = e.touches[0].clientX), (sy = e.touches[0].clientY)), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
    else if (dy > 90) close();
  });
}
