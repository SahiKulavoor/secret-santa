// Magic UI <NumberTicker> (MIT), ported to JSX: springs from the old value to the new one.
import { useEffect, useRef } from "react";
import { useInView, useMotionValue, useSpring } from "motion/react";

export function NumberTicker({ value, startValue = 0, delay = 0, className = "" }) {
  const ref = useRef(null);
  const mv = useMotionValue(startValue);
  const spring = useSpring(mv, { damping: 60, stiffness: 100 });
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => mv.set(value), delay * 1000);
    return () => clearTimeout(t);
  }, [mv, inView, delay, value]);

  useEffect(
    () =>
      spring.on("change", (v) => {
        if (ref.current) ref.current.textContent = Math.round(v);
      }),
    [spring]
  );

  return (
    <span ref={ref} className={"tabular-nums " + className}>
      {startValue}
    </span>
  );
}
