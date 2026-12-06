import { useEffect, useRef, useState } from 'react';

const shortestAngleLerp = (from, to, t) => {
  // Interpolates via the shorter direction around the circle (e.g. 170° ->
  // -170° glides through 180°, a 20° turn, not the long way around through 0°).
  const diff = ((to - from + 540) % 360) - 180;
  return from + diff * t;
};

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

/**
 * useGlidingPosition
 *
 * Smoothly animates toward a `{ x, y, heading, floor }` target over
 * `durationMs` instead of jumping to it instantly — used so the
 * turn-by-turn user-location arrow (and the map's follow-rotation, which is
 * derived from this same animated value) glides between "Next" taps rather
 * than teleporting. The underlying route/leg/distance data itself is
 * completely unaffected by this — it's a purely visual animation layered on
 * top of the existing instant/discrete step model.
 *
 * The glide is skipped (snaps instantly) the first time a position appears,
 * or whenever the floor changes — animating x/y across two different
 * floors' coordinate spaces doesn't correspond to anything spatially real.
 */
export default function useGlidingPosition(target, durationMs = 450) {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!target) {
      setDisplay(null);
      fromRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return undefined;
    }

    const previous = fromRef.current;
    const shouldSnap = !previous || previous.floor !== target.floor;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    if (shouldSnap) {
      setDisplay(target);
      fromRef.current = target;
      return undefined;
    }

    const from = previous;
    let startTs = null;

    const step = (ts) => {
      if (startTs == null) startTs = ts;
      const t = Math.min(1, (ts - startTs) / durationMs);
      const eased = easeOutCubic(t);
      const next = {
        x: from.x + (target.x - from.x) * eased,
        y: from.y + (target.y - from.y) * eased,
        heading: shortestAngleLerp(from.heading, target.heading, eased),
        floor: target.floor,
      };
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, durationMs]);

  return display;
}
