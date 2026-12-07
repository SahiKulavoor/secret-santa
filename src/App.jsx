// Kohinoor 102 Secret Santa — scroll-world edition.
// door (security question) → opens onto the room → one scroll flies the camera onto the
// parchment → the whole app lives on the paper.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Toaster } from "sonner";
import { Door } from "./components/Door.jsx";
import { Film } from "./components/Film.jsx";
import { Snow } from "./components/Snow.jsx";
import { Paper } from "./components/Paper.jsx";
import { PhotoRing, Lightbox } from "./components/Photos.jsx";
import { useSanta } from "./hooks/useSanta.js";
import { EVENT } from "./lib/event.js";

// Where the blank paper sits in the film's last frame (fractions of the 9:16 frame).
const PAPER = { l: 0.165, r: 0.831, t: 0.193, b: 0.821 };
const FRAME = { w: 720, h: 1280 };

function useStageRect(ref) {
  const [rect, setRect] = useState(null); // paper box inside the stage (for the sheet)
  const [paper, setPaper] = useState(null); // the same box in viewport pixels (for the photos)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      const s = Math.max(W / FRAME.w, H / FRAME.h); // object-fit: cover
      const ox = (W - FRAME.w * s) / 2;
      const oy = (H - FRAME.h * s) / 2;
      const r = {
        left: ox + PAPER.l * FRAME.w * s,
        top: oy + PAPER.t * FRAME.h * s,
        width: (PAPER.r - PAPER.l) * FRAME.w * s,
        height: (PAPER.b - PAPER.t) * FRAME.h * s,
      };
      setRect(r);
      // offsetLeft/Top ignore the stage's door-time scale, so this is where it rests
      setPaper({ x: el.offsetLeft + r.left, y: el.offsetTop + r.top, w: r.width, h: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      removeEventListener("resize", measure);
    };
  }, [ref]);
  return { rect, paper };
}

export default function App() {
  const santa = useSanta();
  const [phase, setPhase] = useState("door"); // door | opening | room | flying | paper | returning
  const [photo, setPhoto] = useState(null); // index open in the lightbox
  const film = useRef(null);
  const stage = useRef(null);
  const { rect, paper } = useStageRect(stage);

  useEffect(() => {
    document.title = EVENT.title || "Secret Santa";
  }, []);

  const fly = useCallback(async () => {
    setPhase((p) => (p === "room" ? "flying" : p));
  }, []);

  // Start / finish the camera moves when the phase changes.
  useEffect(() => {
    if (phase === "flying") film.current.fly().then(() => setPhase("paper"));
    if (phase === "returning") film.current.rewind().then(() => setPhase("room"));
  }, [phase]);

  // Scroll lock: in the room, any scroll / swipe / key sends the camera all the way down.
  useEffect(() => {
    if (phase !== "room") return;
    let y0 = null;
    const wheel = (e) => e.deltaY > 6 && fly();
    const ts = (e) => (y0 = e.touches[0].clientY);
    const tm = (e) => {
      if (y0 !== null && y0 - e.touches[0].clientY > 24) fly();
      e.preventDefault();
    };
    const key = (e) => ["ArrowDown", "PageDown", " ", "Enter"].includes(e.key) && (e.preventDefault(), fly());
    addEventListener("wheel", wheel, { passive: true });
    addEventListener("touchstart", ts, { passive: true });
    addEventListener("touchmove", tm, { passive: false });
    addEventListener("keydown", key);
    return () => {
      removeEventListener("wheel", wheel);
      removeEventListener("touchstart", ts);
      removeEventListener("touchmove", tm);
      removeEventListener("keydown", key);
    };
  }, [phase, fly]);

  const pass = () => {
    film.current.prime(); // inside the tap, so iOS will let the film play
    setPhase("opening");
  };

  const onPaper = phase === "paper";
  const inRoom = phase === "room" || phase === "opening";

  return (
    <div className={"world phase-" + phase}>
      <div className="backdrop" aria-hidden="true">
        <img className="bd bd-start" src="./assets/sw/start.jpg" alt="" />
        <img className="bd bd-end" src="./assets/sw/end.jpg" alt="" />
      </div>

      <motion.div
        ref={stage}
        className="stage"
        initial={false}
        animate={phase === "door" ? { scale: 1.14 } : { scale: 1 }}
        transition={{ duration: 2.1, ease: [0.3, 0, 0.2, 1] }}
      >
        <Film ref={film} />

        <AnimatePresence>
          {inRoom && (
            <motion.div
              className="room-intro"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0, transition: { delay: phase === "opening" ? 1.9 : 0.1, duration: 0.8 } }}
              exit={{ opacity: 0, y: -30, transition: { duration: 0.5 } }}
            >
              <p className="ri-kicker">You're invited</p>
              <h1 className="ri-title">
                Kohinoor 102<span>Secret Santa</span>
              </h1>
              <button className="ri-go" onClick={fly}>
                Scroll to step inside
                <span className="chev" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {rect && (
          <div className={"sheet" + (onPaper ? " open" : "")} style={rect} aria-hidden={!onPaper} inert={!onPaper || undefined}>
            <Paper santa={santa} open={onPaper} onBack={() => setPhase("returning")} onPhoto={setPhoto} />
          </div>
        )}
      </motion.div>

      <PhotoRing show={onPaper} paper={paper} onPhoto={setPhoto} />

      {(phase === "door" || phase === "opening" || phase === "room") && <Snow dim={phase !== "door"} />}

      {(phase === "door" || phase === "opening") && <Door opening={phase === "opening"} onPass={pass} onOpened={() => setPhase("room")} />}

      <Lightbox index={photo} onChange={setPhoto} />
      <Toaster position="top-center" offset={14} toastOptions={{ className: "santa-toast" }} />
    </div>
  );
}
