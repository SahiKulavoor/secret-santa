// Scratch-off foil, after Magic UI's <ScratchToReveal> (same props): rub the gold away to see
// what's underneath; past `minScratchPercentage` the rest of the foil lifts off and onComplete fires.
import { useEffect, useRef, useState } from "react";
import { motion, useAnimation } from "motion/react";

export function ScratchToReveal({
  children,
  className = "",
  minScratchPercentage = 55,
  onComplete,
  gradientColors = ["#8a5a16", "#f6d47e", "#fff4c8", "#d7a744", "#a8741c", "#f3cf73"],
  label = "Scratch here",
}) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [done, setDone] = useState(false);
  const scratching = useRef(false);
  const last = useRef(null);
  const controls = useAnimation();

  // Paint the foil (gradient + glitter + an engraved label).
  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el) return;
    const paint = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const W = c.clientWidth;
      const H = c.clientHeight;
      c.width = W * dpr;
      c.height = H * dpr;
      const ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createLinearGradient(0, 0, W, H);
      gradientColors.forEach((col, i) => g.addColorStop(i / (gradientColors.length - 1), col));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < (W * H) / 60; i++) {
        ctx.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,240" : "120,80,20"},${Math.random() * 0.22})`;
        ctx.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2);
      }
      ctx.strokeStyle = "rgba(110,70,15,.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(6.5, 6.5, W - 13, H - 13);
      ctx.font = `600 ${Math.max(12, Math.min(16, W / 20))}px Cinzel, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,248,220,.75)";
      ctx.fillText(label.toUpperCase(), W / 2 + 1, H / 2 + 1);
      ctx.fillStyle = "rgba(100,62,12,.75)";
      ctx.fillText(label.toUpperCase(), W / 2, H / 2);
    };
    paint();
    const ro = new ResizeObserver(() => !done && paint());
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const scratch = (p) => {
    const ctx = canvas.current.getContext("2d");
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 46;
    ctx.beginPath();
    const a = last.current || p;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(p.x + 0.1, p.y);
    ctx.stroke();
    last.current = p;
  };
  const check = async () => {
    if (done) return;
    const c = canvas.current;
    const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let clear = 0;
    let total = 0;
    for (let i = 3; i < data.length; i += 64) {
      total++;
      if (data[i] === 0) clear++;
    }
    if ((clear / total) * 100 >= minScratchPercentage) reveal();
  };
  const reveal = async () => {
    if (done) return;
    setDone(true);
    await controls.start({ opacity: 0, scale: 1.04, transition: { duration: 0.45 } });
    onComplete?.();
  };

  return (
    <div className="scratch">
    <motion.div ref={wrap} className={"scratch-box " + className} animate={done ? { scale: [1, 1.04, 1] } : {}} transition={{ duration: 0.5 }}>
      {children}
      <motion.canvas
          ref={canvas}
          className="scratch-foil"
          animate={controls}
          style={{ pointerEvents: done ? "none" : "auto" }}
          onPointerDown={(e) => {
            scratching.current = true;
            last.current = null;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            scratch(pos(e));
          }}
          onPointerMove={(e) => scratching.current && scratch(pos(e))}
          onPointerUp={() => {
            scratching.current = false;
            check();
          }}
          onPointerCancel={() => (scratching.current = false)}
        />
    </motion.div>
      {!done && (
        <button type="button" className="scratch-skip" onClick={reveal}>
          or tap to reveal
        </button>
      )}
    </div>
  );
}
