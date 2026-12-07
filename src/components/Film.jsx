// The camera move (room → straight down onto the parchment). One scroll gesture plays it
// all the way through: native playback with an eased playback rate (smoother than seeking),
// and a seek-tween to rewind. Progress is published as --p for the stills and backdrop.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { reducedMotion } from "../lib/event.js";

const SRC = "./assets/sw/film-m.mp4";
const FLY_S = 3.6; // seconds for the whole camera move
const BACK_S = 2.1;

const setP = (p) => document.documentElement.style.setProperty("--p", p.toFixed(4));
const easeInOut = (u) => -(Math.cos(Math.PI * u) - 1) / 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const Film = forwardRef(function Film(_, ref) {
  const video = useRef(null);
  const [live, setLive] = useState(false); // video has painted over the start still
  const busy = useRef(false);

  // Load the clip as a blob: every frame seekable, no range requests needed.
  useEffect(() => {
    setP(0);
    let url;
    fetch(SRC)
      .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
      .then((b) => {
        url = URL.createObjectURL(b);
        if (video.current) video.current.src = url;
      })
      .catch(() => {});
    return () => url && URL.revokeObjectURL(url);
  }, []);

  const ok = () => {
    const v = video.current;
    return v && v.readyState >= 2 && isFinite(v.duration) && !reducedMotion();
  };

  // Stills-only fallback (no video yet, or reduced motion): crossfade over `s` seconds.
  const fade = (from, to, s) =>
    new Promise((done) => {
      const t0 = performance.now();
      const step = (now) => {
        const u = clamp((now - t0) / 1000 / s, 0, 1);
        setP(from + (to - from) * easeInOut(u));
        u < 1 ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });

  useImperativeHandle(ref, () => ({
    // Call inside a user gesture (the "Let me in" tap) so iOS lets us play later.
    prime() {
      const v = video.current;
      if (!v) return;
      const p = v.play();
      p?.then(() => {
        v.pause();
        v.currentTime = 0;
      }).catch(() => {});
    },

    fly() {
      if (busy.current) return Promise.resolve();
      busy.current = true;
      if (!ok()) return fade(0, 1, reducedMotion() ? 0.3 : 1.6).finally(() => (busy.current = false));
      const v = video.current;
      const D = v.duration;
      return new Promise((done) => {
        v.currentTime = 0;
        v.playbackRate = 0.4;
        v.addEventListener("playing", () => setLive(true), { once: true });
        v.play().catch(() => {});
        const t0 = performance.now();
        let last = 0;
        const step = (now) => {
          const u = clamp((now - t0) / 1000 / FLY_S, 0, 1);
          const cur = v.currentTime;
          setP(cur / D);
          if (u >= 1 || cur >= D - 0.06 || v.ended) {
            v.pause();
            v.currentTime = D - 0.04;
            setP(1);
            busy.current = false;
            return done();
          }
          // Speed follows an ease-in-out curve, nudged back onto schedule if it drifts.
          const target = D * easeInOut(u);
          let rate = (D / FLY_S) * (Math.PI / 2) * Math.sin(Math.PI * u) + (target - cur) * 1.6;
          rate = clamp(rate, 0.35, 4);
          if (Math.abs(rate - last) > 0.04) v.playbackRate = last = rate;
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },

    rewind() {
      if (busy.current) return Promise.resolve();
      busy.current = true;
      if (!ok()) return fade(1, 0, reducedMotion() ? 0.3 : 1.2).finally(() => (busy.current = false));
      const v = video.current;
      const D = v.duration;
      v.pause();
      const from = v.currentTime || D;
      return new Promise((done) => {
        const t0 = performance.now();
        const step = (now) => {
          const u = clamp((now - t0) / 1000 / BACK_S, 0, 1);
          const t = from * (1 - easeInOut(u));
          if (!v.seeking) v.currentTime = t; // coalesce: never stack seeks on a busy decoder
          setP(t / D);
          if (u < 1) return requestAnimationFrame(step);
          v.currentTime = 0;
          setP(0);
          busy.current = false;
          done();
        };
        requestAnimationFrame(step);
      });
    },
  }));

  return (
    <div className="film" aria-hidden="true">
      <video ref={video} className="film-media" muted playsInline preload="auto" disablePictureInPicture />
      <img className={"film-media film-start" + (live ? " gone" : "")} src="./assets/sw/start.jpg" alt="" />
      <img className="film-media film-end" src="./assets/sw/end.jpg" alt="" />
      <div className="film-vignette" />
    </div>
  );
});
