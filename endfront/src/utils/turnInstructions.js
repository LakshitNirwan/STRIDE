/**
 * turnInstructions.js
 *
 * Pure, UI-free logic for turn-by-turn navigation.
 * Consumes the ALREADY-COMPUTED Dijkstra path (`calculatedPath`) from
 * usePathfinder — it never recalculates a route, it only interprets one.
 *
 * Responsibilities:
 *  1. Classify the turn at a node given (previous -> current -> next).
 *  2. Collapse the path into "legs" — straight runs that end in a real
 *     maneuver (turn, floor change, or arrival) — mirroring how turn-by-turn
 *     apps group directions ("Continue straight for 120 m" rather than one
 *     instruction per graph node).
 *
 * NOTE ON UNITS: map_data node coordinates (pos_x/pos_y) have no explicit
 * unit. We treat 1 coordinate unit == 1 meter, consistent with how
 * usePathfinder already uses raw Euclidean distance for edge weights. If the
 * blueprints are ever recalibrated to a real-world scale, only the
 * `unitsToMeters` constant below needs to change.
 */

export const unitsToMeters = 1;

// ── Turn classification thresholds (degrees) ──────────────────────────────
// Tunable "sensible thresholds" per spec. Signed angle convention: because
// the map uses screen/SVG coordinates (y increases DOWNWARD), a NEGATIVE
// delta between the incoming and outgoing heading is a LEFT turn and a
// POSITIVE delta is RIGHT — the reverse of standard math (y-up) convention.
// Example: walking "up" (0,-1) then turning to walk "left" (-1,0) gives
// delta = -90°, which must classify as LEFT.
const THRESHOLDS = {
  straight: 20,   // |delta| <= 20°  -> Continue Straight
  slight: 45,     // <= 45°          -> Slight Left/Right
  turn: 120,      // <= 120°         -> Left/Right
  sharp: 160,     // <= 160°         -> Sharp Left/Right
  // > 160°                         -> U-Turn
};

export const TURN_TYPES = {
  STRAIGHT: 'STRAIGHT',
  SLIGHT_LEFT: 'SLIGHT_LEFT',
  SLIGHT_RIGHT: 'SLIGHT_RIGHT',
  LEFT: 'LEFT',
  RIGHT: 'RIGHT',
  SHARP_LEFT: 'SHARP_LEFT',
  SHARP_RIGHT: 'SHARP_RIGHT',
  U_TURN: 'U_TURN',
  FLOOR_UP: 'FLOOR_UP',
  FLOOR_DOWN: 'FLOOR_DOWN',
  DESTINATION_AHEAD: 'DESTINATION_AHEAD',
  ARRIVED: 'ARRIVED',
};

// Label text only — icon choice lives in the UI layer (TurnInstructionCard).
export const TURN_META = {
  STRAIGHT:           { label: 'Continue Straight' },
  SLIGHT_LEFT:        { label: 'Slight Left' },
  SLIGHT_RIGHT:       { label: 'Slight Right' },
  LEFT:               { label: 'Turn Left' },
  RIGHT:              { label: 'Turn Right' },
  SHARP_LEFT:         { label: 'Sharp Left' },
  SHARP_RIGHT:        { label: 'Sharp Right' },
  U_TURN:             { label: 'U-Turn' },
  FLOOR_UP:           { label: 'Take Elevator/Stairs Up' },
  FLOOR_DOWN:         { label: 'Take Elevator/Stairs Down' },
  DESTINATION_AHEAD:  { label: 'Destination Ahead' },
  ARRIVED:            { label: 'You have arrived' },
};

// Distance (in meters) within which we consider a maneuver "reached" and
// auto-advance to the next instruction. Spec asks for ~5-10 m; 7 m is the
// midpoint and works well against the walking speed used by the simulated
// progress hook.
export const ARRIVAL_TOLERANCE_M = 7;

const dist = (a, b) =>
  Math.hypot(a.pos_x - b.pos_x, a.pos_y - b.pos_y) * unitsToMeters;

const normalizeAngle = (deg) => ((deg + 180) % 360 + 360) % 360 - 180;

/**
 * Classifies the turn at `curr`, given the node walked from (`prev`) and the
 * node walked to next (`next`). All three nodes are assumed to be on the
 * same floor — floor changes are handled separately by the caller.
 */
export function classifyTurn(prev, curr, next) {
  const v1 = { x: curr.pos_x - prev.pos_x, y: curr.pos_y - prev.pos_y };
  const v2 = { x: next.pos_x - curr.pos_x, y: next.pos_y - curr.pos_y };

  // Degenerate segments (duplicate/overlapping nodes) can't produce a
  // meaningful heading — treat as straight rather than throwing off atan2.
  if ((v1.x === 0 && v1.y === 0) || (v2.x === 0 && v2.y === 0)) {
    return TURN_TYPES.STRAIGHT;
  }

  const heading1 = Math.atan2(v1.y, v1.x) * (180 / Math.PI);
  const heading2 = Math.atan2(v2.y, v2.x) * (180 / Math.PI);
  const delta = normalizeAngle(heading2 - heading1);
  const abs = Math.abs(delta);
  // Screen/SVG coordinates have y increasing DOWNWARD, which flips chirality
  // relative to standard math convention: a positive atan2-based delta here
  // is a RIGHT turn, not left. (Verified against a real route: walking "up"
  // then turning to walk "left" yields delta = -90, which must classify as
  // LEFT.)
  const isLeft = delta < 0;

  if (abs <= THRESHOLDS.straight) return TURN_TYPES.STRAIGHT;
  if (abs <= THRESHOLDS.slight) return isLeft ? TURN_TYPES.SLIGHT_LEFT : TURN_TYPES.SLIGHT_RIGHT;
  if (abs <= THRESHOLDS.turn) return isLeft ? TURN_TYPES.LEFT : TURN_TYPES.RIGHT;
  if (abs <= THRESHOLDS.sharp) return isLeft ? TURN_TYPES.SHARP_LEFT : TURN_TYPES.SHARP_RIGHT;
  return TURN_TYPES.U_TURN;
}

/**
 * Builds the ordered list of navigation "legs" for a computed path.
 *
 * @param {string[]} path             calculatedPath from usePathfinder
 * @param {object}   mapData          { nodes, edges } for the current building
 * @param {object}   floorTransitions floorTransitions from usePathfinder (keyed by node id)
 * @returns {Array<{id:string,type:string,distance:number,startDistance:number,
 *                  endDistance:number,nodeId:string,nodeIndex:number}>}
 */
export function buildNavigationLegs(path, mapData, floorTransitions = {}) {
  if (!path || path.length === 0 || !mapData) return [];

  const nodes = path
    .map((id) => mapData.nodes.find((n) => n.id === id))
    .filter(Boolean);

  // Start === destination, or a node went missing from mapData.
  if (nodes.length < 2) {
    return [{
      id: 'arrived', type: TURN_TYPES.ARRIVED, distance: 0,
      startDistance: 0, endDistance: 0,
      nodeId: nodes[0]?.id ?? null, nodeIndex: 0,
    }];
  }

  const legs = [];
  let currentType = TURN_TYPES.STRAIGHT;
  let currentDistance = 0;
  let cumulative = 0;

  const pushLeg = (type, nodeId, nodeIndex) => {
    const startDistance = cumulative;
    cumulative += currentDistance;
    legs.push({
      id: `leg-${legs.length}`,
      type,
      distance: currentDistance,
      startDistance,
      endDistance: cumulative,
      nodeId,
      nodeIndex,
    });
    currentDistance = 0;
  };

  for (let i = 1; i < nodes.length; i++) {
    currentDistance += dist(nodes[i - 1], nodes[i]);
    const isLastNode = i === nodes.length - 1;

    if (isLastNode) {
      // Final stretch is always "Destination Ahead", regardless of whether
      // it happens to run straight — matches standard nav-app phrasing.
      pushLeg(TURN_TYPES.DESTINATION_AHEAD, nodes[i].id, i);
      break;
    }

    const prev = nodes[i - 1];
    const curr = nodes[i];
    const next = nodes[i + 1];

    const floorChangeOut = String(curr.floor).trim() !== String(next.floor).trim();
    const floorChangeIn = String(prev.floor).trim() !== String(curr.floor).trim();

    let maneuver = null;

    if (floorChangeOut || floorChangeIn) {
      // Only emit a maneuver when the floor change is about to happen
      // (leaving this floor); arriving on a floor is a continuation, not a
      // fresh instruction — the badge/floor-tab logic already handles the
      // visual "ARRIVED FROM" indicator elsewhere.
      if (floorChangeOut) {
        const transition = floorTransitions?.[curr.id];
        maneuver = transition?.text?.includes('DOWN') ? TURN_TYPES.FLOOR_DOWN : TURN_TYPES.FLOOR_UP;
      }
    } else {
      const turn = classifyTurn(prev, curr, next);
      maneuver = turn === TURN_TYPES.STRAIGHT ? null : turn;
    }

    if (maneuver) {
      pushLeg(currentType, curr.id, i);
      currentType = maneuver;
    }
  }

  legs.push({
    id: 'arrived',
    type: TURN_TYPES.ARRIVED,
    distance: 0,
    startDistance: cumulative,
    endDistance: cumulative,
    nodeId: nodes[nodes.length - 1].id,
    nodeIndex: nodes.length - 1,
  });

  return legs;
}

/**
 * Builds a per-node (not merged-into-legs) list of path points with running
 * cumulative distance, used to interpolate the moving user-location marker's
 * exact x/y position and heading — independent of leg merging, so the arrow
 * follows the true polyline rather than cutting corners across merged
 * "straight" legs.
 *
 * @returns {Array<{id:string,x:number,y:number,floor:string,dist:number}>}
 */
export function buildPathPoints(path, mapData) {
  if (!path || path.length === 0 || !mapData) return [];

  const nodes = path
    .map((id) => mapData.nodes.find((n) => n.id === id))
    .filter(Boolean);

  let cumulative = 0;
  return nodes.map((node, i) => {
    if (i > 0) cumulative += dist(nodes[i - 1], node);
    return { id: node.id, x: node.pos_x, y: node.pos_y, floor: node.floor, dist: cumulative };
  });
}

/**
 * Given the per-node path points and a traveled distance (meters from the
 * route start), returns the interpolated position and facing heading for
 * the moving user-location arrow.
 *
 * `heading` is in the same screen/SVG (y-down) convention as classifyTurn:
 * an angle in degrees where 0° points along +x screen coordinate,
 * suitable for an SVG `rotate()` transform on an arrow glyph that points
 * along +x by default (rotate the glyph -90° extra if it points "up").
 *
 * @returns {{x:number,y:number,floor:string,heading:number}|null}
 */
export function getPositionAtDistance(pathPoints, traveled) {
  if (!pathPoints || pathPoints.length === 0) return null;
  if (pathPoints.length === 1) {
    return { x: pathPoints[0].x, y: pathPoints[0].y, floor: pathPoints[0].floor, heading: 0 };
  }

  const clamped = Math.max(0, Math.min(traveled, pathPoints[pathPoints.length - 1].dist));

  for (let i = 0; i < pathPoints.length - 1; i++) {
    const a = pathPoints[i];
    const b = pathPoints[i + 1];
    const isLastSegment = i === pathPoints.length - 2;
    // Strict "<" (not "<=") so that landing exactly on a junction node
    // (as happens every time with the step/teleport navigation model)
    // reports the heading of the UPCOMING segment rather than the one
    // just finished — otherwise the arrow would face the old direction
    // for the instant it's shown at the new turn.
    if (clamped < b.dist || isLastSegment) {
      const segLen = b.dist - a.dist;
      const t = segLen > 0 ? (clamped - a.dist) / segLen : 0;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const heading = Math.atan2(b.y - a.y, b.x - a.x) * (180 / Math.PI);
      // Use the arriving floor once we're at/past the midpoint of a
      // floor-change segment, so the marker switches floors mid-leg rather
      // than only at the very last pixel.
      const floor = t >= 0.5 ? b.floor : a.floor;
      return { x, y, floor, heading };
    }
  }

  const last = pathPoints[pathPoints.length - 1];
  return { x: last.x, y: last.y, floor: last.floor, heading: 0 };
}