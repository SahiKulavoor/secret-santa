// Light snowfall on a canvas (pauses when the tab is hidden; off with reduced motion).
import { useEffect, useRef } from "react";
import { reducedMotion } from "../lib/event.js";

export function Snow({ dim = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const c = ref.current;
    const ctx = c.getContext("2d");
    let W, H, raf;
    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth;
      H = innerHeight;
      c.width = W * dpr;
      c.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    addEventListener("resize", fit);
    const N = Math.round(Math.min(90, (innerWidth * innerHeight) / 14000));
    const flakes = Array.from({ length: N }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 2.4,
      v: 0.35 + Math.random() * 0.9,
      w: Math.random() * Math.PI * 2,
    }));
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,.85)";
      for (const f of flakes) {
        f.y += f.v;
        f.w += 0.012;
        f.x += Math.sin(f.w) * 0.35;
        if (f.y > H + 4) (f.y = -4), (f.x = Math.random() * W);
        ctx.globalAlpha = 0.35 + f.r / 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", fit);
    };
  }, []);
  return <canvas ref={ref} className={"snow" + (dim ? " dim" : "")} aria-hidden="true" />;
}
