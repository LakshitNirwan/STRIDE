import { useEffect, useMemo, useState } from 'react';
import {
  buildNavigationLegs, buildPathPoints, getPositionAtDistance, TURN_TYPES,
} from '../utils/turnInstructions';

/**
 * useTurnByTurn
 *
 * Step-by-step (button-driven) navigation. Reuses the existing computed
 * path (calculatedPath) and floor-transition data (floorTransitions) from
 * usePathfinder as-is — it never recalculates a route, and every distance
 * shown comes straight from buildNavigationLegs (unchanged from before).
 *
 * There is no automatic/timed movement: the marker sits at the start of the
 * route once start() is called, and only moves when next() is called, at
 * which point it teleports straight to the node where the CURRENT
 * instruction's maneuver happens and the instruction advances to the next
 * leg. This continues until the ARRIVED leg is reached.
 */
// Used only for auto-advance pacing (how long to wait on each leg before
// automatically moving on) — NOT used for any continuous motion/animation;
// the marker still teleports/glides between discrete steps exactly as in
// manual mode. An average walking pace, converted to a per-leg delay.
const AUTO_ADVANCE_WALK_SPEED_MPS = 1.4;
const AUTO_ADVANCE_MIN_MS = 1200;

const useTurnByTurn = (mapData, calculatedPath, floorTransitions, currentFloor, setCurrentFloor) => {
  const [hasStarted, setHasStarted] = useState(false);
  const [legIndex, setLegIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(false);

  const legs = useMemo(
    () => buildNavigationLegs(calculatedPath, mapData, floorTransitions),
    [calculatedPath, mapData, floorTransitions]
  );

  // Per-node points (not merged into legs) so the marker teleports to the
  // exact maneuver node rather than a merged leg's midpoint.
  const pathPoints = useMemo(
    () => buildPathPoints(calculatedPath, mapData),
    [calculatedPath, mapData]
  );

  const realLegs = useMemo(() => legs.filter((l) => l.type !== TURN_TYPES.ARRIVED), [legs]);
  const totalDistance = realLegs.length ? realLegs[realLegs.length - 1].endDistance : 0;

  // Reset whenever the route itself changes — covers a fresh search, a
  // building switch, or a route recalculation.
  useEffect(() => {
    setHasStarted(false);
    setLegIndex(0);
    setAutoAdvance(false);
  }, [calculatedPath]);

  const activeLeg = legs.length ? legs[Math.min(legIndex, legs.length - 1)] : null;
  const isFinished = activeLeg?.type === TURN_TYPES.ARRIVED;

  // The marker sits at the START of the current leg (i.e. where the
  // previous "Next" tap teleported it to), facing the direction it's about
  // to walk for this leg.
  const userPosition = useMemo(
    () => (activeLeg ? getPositionAtDistance(pathPoints, activeLeg.startDistance) : null),
    [pathPoints, activeLeg]
  );

  // Auto-switch the floor tab so the marker's floor is always the one on
  // screen (covers elevator/stairs legs automatically, generically — no
  // need to special-case FLOOR_UP/FLOOR_DOWN here).
  useEffect(() => {
    if (!userPosition || !setCurrentFloor) return;
    if (String(userPosition.floor).trim() !== String(currentFloor).trim()) {
      setCurrentFloor(userPosition.floor);
    }
  }, [userPosition, setCurrentFloor, currentFloor]);

  // Distance to next turn for the leg about to be walked — same numbers
  // buildNavigationLegs already computed, just shown statically instead of
  // counting down over time.
  const remainingToNextTurn = activeLeg ? Math.round(activeLeg.distance) : 0;

  // Step counter (e.g. "Step 3 of 7") — counts every leg the user will tap
  // through, including the final ARRIVED leg, since that's a real step in
  // the Next-button flow.
  const totalSteps = legs.length;
  const currentStepNumber = legs.length ? Math.min(legIndex, legs.length - 1) + 1 : 0;

  const start = () => {
    setLegIndex(0);
    setHasStarted(true);
  };

  const next = () => {
    if (!hasStarted || isFinished) return;
    setLegIndex((i) => Math.min(i + 1, legs.length - 1));
  };

  const stop = () => {
    setHasStarted(false);
    setLegIndex(0);
    setAutoAdvance(false);
  };

  const toggleAutoAdvance = () => setAutoAdvance((v) => !v);

  // When auto-advance is on, automatically calls next() after a delay
  // proportional to the current leg's distance (so a long straight
  // hallway gets more time than a short 2m turn), instead of requiring a
  // manual tap. Manual next() taps still work at any time — since this
  // effect is keyed on activeLeg, a manual tap simply cancels and
  // reschedules the timer for whatever leg comes next.
  useEffect(() => {
    if (!autoAdvance || !hasStarted || isFinished || !activeLeg) return undefined;
    const delay = Math.max(AUTO_ADVANCE_MIN_MS, (activeLeg.distance / AUTO_ADVANCE_WALK_SPEED_MPS) * 1000);
    const timer = setTimeout(() => {
      setLegIndex((i) => Math.min(i + 1, legs.length - 1));
    }, delay);
    return () => clearTimeout(timer);
  }, [autoAdvance, hasStarted, isFinished, activeLeg, legs.length]);

  return {
    hasStarted,
    isFinished,
    start,
    next,
    stop,
    activeLeg,
    remainingToNextTurn,
    legs,
    totalDistance,
    hasRoute: realLegs.length > 0 || legs.length > 0,
    userPosition,
    currentStepNumber,
    totalSteps,
    autoAdvance,
    toggleAutoAdvance,
  };
};

export default useTurnByTurn;