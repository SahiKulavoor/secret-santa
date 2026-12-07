// Visual effects: magic sparkles (top layer) and fireplace embers (behind the table).

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const GOLD = ["#fff6d5", "#ffe08a", "#f7c75a", "#ffd36b", "#fff"];

function fitCanvas(c) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.28 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// ── Magic sparkles ───────────────────────────────────────────
const sparks = [];
let fxCtx = null;
let fxRunning = false;

function fxLoop() {
  const c = document.getElementById("fx");
  if (!fxCtx) {
    fxCtx = fitCanvas(c);
    addEventListener("resize", () => (fxCtx = fitCanvas(c)));
  }
  if (fxRunning) return;
  fxRunning = true;
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(48, now - last) / 16.67;
    last = now;
    const ctx = fxCtx;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      if (p.orbit) {
        // spiral in towards the centre
        p.a += p.va * dt;
        p.r *= Math.pow(p.shrink, dt);
        p.x = p.cx + Math.cos(p.a) * p.r;
        p.y = p.cy + Math.sin(p.a) * p.r * 0.6;
      } else {
        p.vy += p.g * dt;
        p.vx *= Math.pow(0.97, dt);
        p.vy *= Math.pow(0.97, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      const t = p.life / p.max;
      const alpha = Math.min(1, t * 2) * (0.6 + 0.4 * Math.sin(now / 60 + p.tw));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.c;
      if (p.star) star(ctx, p.x, p.y, p.s * (0.6 + t * 0.6));
      else {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 2.4);
        g.addColorStop(0, p.c);
        g.addColorStop(1, "rgba(255,200,80,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (sparks.length) requestAnimationFrame(frame);
    else {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      fxRunning = false;
    }
  };
  requestAnimationFrame(frame);
}

const add = (p) => {
  p.max = p.life;
  p.tw = Math.random() * 10;
  sparks.push(p);
};

export const fx = {
  // Gold dust spiralling into (cx, cy) for `ms` milliseconds.
  gather(cx, cy, ms = 1400) {
    if (reducedMotion()) return Promise.resolve();
    fxLoop();
    const end = performance.now() + ms;
    return new Promise((done) => {
      const spawn = () => {
        const left = end - performance.now();
        if (left <= 0) return done();
        for (let i = 0; i < 4; i++) {
          add({
            orbit: true,
            cx,
            cy,
            a: rand(0, Math.PI * 2),
            r: rand(120, Math.min(340, innerWidth * 0.6)),
            va: rand(0.05, 0.09) * (Math.random() < 0.5 ? -1 : 1),
            shrink: rand(0.94, 0.96),
            life: rand(40, 60),
            s: rand(1.2, 3),
            c: pick(GOLD),
            star: Math.random() < 0.25,
            x: cx,
            y: cy,
          });
        }
        fxLoop();
        requestAnimationFrame(spawn);
      };
      spawn();
    });
  },
  // A few sparks falling off a quill tip.
  trail(x, y, n = 3) {
    if (reducedMotion()) return;
    for (let i = 0; i < n; i++)
      add({ x, y, vx: rand(-1.2, 1.2), vy: rand(-1.6, 0.4), g: 0.06, life: rand(26, 50), s: rand(0.8, 2.2), c: pick(GOLD), star: Math.random() < 0.3 });
    fxLoop();
  },
  burst(x, y, n = 90) {
    if (reducedMotion()) return;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(2, 9);
      add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, g: 0.09, life: rand(40, 80), s: rand(1, 3.2), c: pick(GOLD), star: Math.random() < 0.45 });
    }
    fxLoop();
  },
};

// ── Embers rising from the fireplace ─────────────────────────
// `source()` returns { x, y, w, top } in viewport pixels, or null when the fire is off screen.
export function embers(canvas, source) {
  if (reducedMotion()) return;
  let ctx = fitCanvas(canvas);
  addEventListener("resize", () => (ctx = fitCanvas(canvas)));
  const list = [];
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(48, now - last) / 16.67;
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const s = source();
    if (s && list.length < 46 && Math.random() < 0.5 * dt)
      list.push({ x: s.x + rand(-s.w / 2, s.w / 2), y: s.y, vy: rand(-0.6, -1.5), sway: rand(0, 6.28), life: rand(120, 260), s: rand(0.7, 2), top: s.top });
    ctx.globalCompositeOperation = "lighter";
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      e.life -= dt;
      e.y += e.vy * dt;
      e.sway += 0.04 * dt;
      e.x += Math.sin(e.sway) * 0.45 * dt;
      if (e.life <= 0 || e.y < e.top) {
        list.splice(i, 1);
        continue;
      }
      const a = Math.min(1, e.life / 60) * (0.55 + 0.45 * Math.sin(now / 90 + e.sway * 3));
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.s * 3);
      g.addColorStop(0, `rgba(255,214,140,${a})`);
      g.addColorStop(0.4, `rgba(255,130,40,${a * 0.7})`);
      g.addColorStop(1, "rgba(255,80,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.s * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
