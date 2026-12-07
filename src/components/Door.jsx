// The front door. The security question hangs on it; the right answer swings it open
// and the camera steps through into the room (the film's opening shot is waiting behind it).
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GATE, reducedMotion } from "../lib/event.js";
import { fx } from "../lib/fx.js";
import { Wreath, Garland, Lantern } from "./Ornaments.jsx";

const ease = [0.65, 0, 0.35, 1];

export function Door({ opening, onPass, onOpened }) {
  const [answer, setAnswer] = useState(null); // null | "right" | "wrong"
  const [tries, setTries] = useState(0);

  useEffect(() => {
    [GATE.right.img, GATE.wrong.img].forEach((src) => (new Image().src = src));
  }, []);

  const pick = (opt, e) => {
    const ok = opt === GATE.answer;
    setAnswer(ok ? "right" : "wrong");
    if (ok) {
      const r = e.currentTarget.getBoundingClientRect();
      fx.burst(r.left + r.width / 2, r.top, 90);
      navigator.vibrate?.(30);
    } else {
      setTries((t) => t + 1);
      navigator.vibrate?.([40, 60, 40]);
    }
  };

  const r = answer === "right" ? GATE.right : GATE.wrong;
  const fast = reducedMotion();

  return (
    <motion.div
      className="door-scene"
      initial={false}
      animate={opening ? { scale: fast ? 1 : 2.6, opacity: 0 } : { scale: 1, opacity: 1 }}
      transition={{ duration: fast ? 0.4 : 1.15, delay: fast ? 0 : 1.0, ease: [0.55, 0, 0.6, 1] }}
      onAnimationComplete={() => opening && onOpened()}
    >
      <div className="wall" />
      <div className="porch-glow" />
      <Lantern className="lantern l" />
      <Lantern className="lantern r" />

      <div className="doorway">
        <div className="frame" />
        <div className="transom"><span /></div>
        <Garland className="garland" />
        <div className="door-depth" />
        <motion.div
          className="door-leaf"
          initial={false}
          animate={opening ? { rotateY: fast ? 0 : -112 } : { rotateY: 0 }}
          transition={{ duration: 1.35, ease }}
        >
          <div className="leaf-panels">
            <i /><i /><i /><i /><i /><i />
          </div>
          <span className="knob" />
          <span className="letterbox" />
          <Wreath className="wreath" />

          <div className="note-hang">
            <span className="note-ribbon" />
            <AnimatePresence mode="wait" initial={false}>
              {answer === null ? (
                <motion.section
                  key={"q" + tries}
                  className="note"
                  initial={{ rotateY: -90, opacity: 0 }}
                  animate={{ rotateY: 0, opacity: 1 }}
                  exit={{ rotateY: 90, opacity: 0 }}
                  transition={{ duration: 0.38, ease }}
                >
                  <p className="note-eyebrow">Security check</p>
                  <h1 className="note-q">{GATE.question}</h1>
                  <p className="note-sub">Answer to prove you're one of us.</p>
                  <div className="note-opts">
                    {GATE.options.map((o, i) => (
                      <motion.button
                        key={o}
                        className="note-opt"
                        onClick={(e) => pick(o, e)}
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.12 + i * 0.07, type: "spring", stiffness: 380, damping: 26 }}
                        whileTap={{ scale: 0.97 }}
                      >
                        <span className="note-letter">{"ABC"[i]}</span>
                        {o}
                      </motion.button>
                    ))}
                  </div>
                </motion.section>
              ) : (
                <motion.section
                  key={answer + tries}
                  className={"note result " + answer}
                  initial={{ rotateY: -90, opacity: 0 }}
                  animate={answer === "wrong" ? { rotateY: 0, opacity: 1, x: [0, -9, 8, -6, 4, 0] } : { rotateY: 0, opacity: 1 }}
                  exit={{ rotateY: 90, opacity: 0 }}
                  transition={{ duration: 0.45, ease }}
                >
                  <figure className="note-photo">
                    <img src={r.img} alt={r.alt} />
                  </figure>
                  <h2 className="note-res">{r.text}</h2>
                  {answer === "right" ? (
                    <motion.button className="btn-lacquer" whileTap={{ scale: 0.97 }} onClick={onPass} disabled={opening} autoFocus>
                      Let me in
                    </motion.button>
                  ) : (
                    <motion.button className="btn-ghost" whileTap={{ scale: 0.97 }} onClick={() => setAnswer(null)} autoFocus>
                      Try again
                    </motion.button>
                  )}
                </motion.section>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      <div className="step" />
      <div className="snowbank" />
    </motion.div>
  );
}
