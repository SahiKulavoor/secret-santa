// Kohinoor 102 memories: polaroids laid around the scroll, a swipeable stack on the
// paper (phones) and a full-screen viewer.
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useTransform } from "motion/react";
import { X, CaretLeft, CaretRight, HandSwipeLeft } from "@phosphor-icons/react";
import { PHOTOS } from "../lib/photos.js";

const thumb = (p) => `photos/thumbs/${p.file}`;
const full = (p) => `photos/${p.file}`;
const tilt = (i) => (((i * 37) % 11) - 5) * 1.6; // deterministic "random" tilt

// ── Polaroids laid out around the scroll on the tablecloth ──
// `paper` is the scroll's box in viewport pixels. Wide screens get a ring that hugs both
// long edges (an inner column, a staggered outer column) plus one above and one below
// each end; on phones, where the sides are only a sliver, they sit above and below it.
const jit = (i, n) => (((i * 53 + n * 17) % 13) - 6) / 6; // deterministic -1..1
const polaroidH = (w) => w * 1.115; // square image (89% of the width) + 5.5% top + 17% bottom frame

export function ringSlots(paper, vw, vh) {
  if (!paper) return [];
  const { x, y, w: pw, h: ph } = paper;
  const side = Math.min(x, vw - x - pw);
  const top = y;
  const bottom = vh - y - ph;
  const slots = [];
  const add = (cx, cy, w, i) => {
    const h = polaroidH(w);
    slots.push({
      x: Math.min(Math.max(cx, w / 2 + 6), vw - w / 2 - 6),
      y: Math.min(Math.max(cy, h / 2 + 6), vh - h / 2 - 6),
      w,
      r: tilt(i) * 1.3,
    });
  };
  if (side >= 150) {
    // Wide: columns along each side, mirrored.
    const w = Math.max(84, Math.min(side * 0.36, 168, ph / 4.4));
    const g = Math.max(18, w * 0.2); // gap to the paper edge (clears the roller knobs)
    const outer = side >= w * 2.75;
    const inner = [0.1, 0.37, 0.64, 0.91];
    const outerY = [0.22, 0.5, 0.78];
    const endW = Math.min(w * 0.8, (Math.min(top, bottom) - 40) / 1.115);
    let i = 0;
    for (const dir of [-1, 1]) {
      const edge = dir < 0 ? x : x + pw;
      // inner column curves gently away from the scroll at its ends, like a ring
      inner.forEach((f) => {
        const bow = Math.pow((f - 0.5) * 2, 2) * w * 0.22;
        add(edge + dir * (g + w / 2 + bow + jit(i, 1) * 5), y + ph * f + jit(i, 2) * 8, w, i++);
      });
      if (outer)
        outerY.forEach((f) =>
          add(edge + dir * (g + w * 1.62 + jit(i, 3) * 8), y + ph * f + jit(i, 4) * 10, w * 0.94, i++)
        );
      if (endW >= 64) {
        // one tucked above the top roller and one below the bottom roller on this side
        const ex = x + pw / 2 + dir * pw * 0.3;
        add(ex, y - 36 - polaroidH(endW) / 2, endW, i++);
        add(ex, y + ph + 36 + polaroidH(endW) / 2, endW, i++);
      }
    }
    return slots;
  }
  // Narrow (phones): a row above and a row below the scroll.
  const rows = [
    [top, y - 30],
    [bottom, y + ph + 30],
  ];
  let i = 0;
  rows.forEach(([space, anchor], k) => {
    const w = Math.min(96, (space - 40) / 1.115, vw / 4.2);
    if (w < 52) return;
    const n = vw >= 360 ? 3 : 2;
    for (let j = 0; j < n; j++) {
      const cx = (vw / n) * (j + 0.5) + jit(i, 5) * 6;
      const cy = k === 0 ? anchor - polaroidH(w) / 2 : anchor + polaroidH(w) / 2;
      add(cx, cy + jit(i, 6) * 4, w, i++);
    }
  });
  return slots;
}

export function PhotoRing({ show, paper, onPhoto }) {
  const [vp, setVp] = useState(() => ({ w: innerWidth, h: innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: innerWidth, h: innerHeight });
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  const slots = ringSlots(paper, vp.w, vp.h).slice(0, PHOTOS.length);
  if (!paper) return null;
  const cx = paper.x + paper.w / 2;
  const cy = paper.y + paper.h / 2;
  return (
    <div className={"photo-ring" + (show ? " on" : "")} aria-hidden={!show}>
      {slots.map((s, i) => {
        const p = PHOTOS[i];
        return (
          <motion.button
            key={p.file}
            className="polaroid ring-photo"
            style={{ "--w": s.w + "px", left: s.x, top: s.y, width: s.w, marginLeft: -s.w / 2, marginTop: -polaroidH(s.w) / 2 }}
            initial={false}
            animate={
              show
                ? { opacity: 1, x: 0, y: 0, scale: 1, rotate: s.r }
                : { opacity: 0, x: (cx - s.x) * 0.55, y: (cy - s.y) * 0.55, scale: 0.6, rotate: s.r * 3 }
            }
            transition={{ delay: show ? 0.35 + i * 0.045 : 0, type: "spring", stiffness: 150, damping: 19 }}
            whileHover={{ scale: 1.1, rotate: 0, zIndex: 50, transition: { type: "spring", stiffness: 300, damping: 22 } }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onPhoto(i)}
            aria-label={"Open photo: " + p.caption}
            tabIndex={show ? 0 : -1}
          >
            <img src={thumb(p)} alt="" loading="lazy" decoding="async" draggable={false} />
          </motion.button>
        );
      })}
    </div>
  );
}

// ── Phones: a pile you flick through, on the paper ──
export function PhotoStack({ onPhoto }) {
  const [order, setOrder] = useState(() => PHOTOS.map((_, i) => i));
  const toBack = () => setOrder((o) => [...o.slice(1), o[0]]);
  return (
    <section className="memories">
      <h2 className="mem-title">Kohinoor 102 memories</h2>
      <p className="mem-sub">
        <HandSwipeLeft size={16} weight="light" /> flick a photo away, tap to pick it up
      </p>
      <div className="stack">
        {order
          .slice(0, 4)
          .reverse()
          .map((i, k, arr) => (
            <StackCard key={PHOTOS[i].file} i={i} depth={arr.length - 1 - k} onThrow={toBack} onOpen={() => onPhoto(i)} />
          ))}
      </div>
    </section>
  );
}

function StackCard({ i, depth, onThrow, onOpen }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-18, 18]);
  const top = depth === 0;
  return (
    <motion.button
      className="polaroid stack-card"
      style={{ x, rotate: top ? rotate : tilt(i), zIndex: 10 - depth }}
      animate={{ scale: 1 - depth * 0.05, y: depth * 10 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      drag={top ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.6}
      onDragEnd={(_, info) => Math.abs(info.offset.x) > 90 && onThrow()}
      onTap={() => top && onOpen()}
      tabIndex={top ? 0 : -1}
      aria-label={"Open photo: " + PHOTOS[i].caption}
    >
      <img src={thumb(PHOTOS[i])} alt="" draggable={false} decoding="async" />
    </motion.button>
  );
}

// ── Full-screen viewer ──
export function Lightbox({ index, onChange }) {
  const open = index !== null && index !== undefined;
  const go = (d) => onChange((index + d + PHOTOS.length) % PHOTOS.length);
  useEffect(() => {
    if (!open) return;
    const key = (e) => {
      if (e.key === "Escape") onChange(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && onChange(null)}
        >
          <button className="lb-btn lb-close" onClick={() => onChange(null)} aria-label="Close photo">
            <X size={22} weight="light" />
          </button>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.figure
              key={index}
              className="lb-polaroid"
              initial={{ opacity: 0, scale: 0.9, rotate: -3 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.9, rotate: 3 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              drag="x"
              dragSnapToOrigin
              onDragEnd={(_, info) => Math.abs(info.offset.x) > 80 && go(info.offset.x < 0 ? 1 : -1)}
            >
              <img src={full(PHOTOS[index])} alt={PHOTOS[index].caption} draggable={false} />
            </motion.figure>
          </AnimatePresence>
          <button className="lb-btn lb-prev" onClick={() => go(-1)} aria-label="Previous photo">
            <CaretLeft size={22} weight="light" />
          </button>
          <button className="lb-btn lb-next" onClick={() => go(1)} aria-label="Next photo">
            <CaretRight size={22} weight="light" />
          </button>
          <p className="lb-count">
            {index + 1} / {PHOTOS.length}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
