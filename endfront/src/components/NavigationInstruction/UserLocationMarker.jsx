/**
 * UserLocationMarker
 *
 * Renders as a plain SVG fragment (<g>...</g>) — it is meant to be nested
 * directly inside MapCanvas's existing <svg>, in the same coordinate space
 * as the node circles and path polylines, NOT as a standalone component
 * with its own <svg> root.
 *
 * `x` / `y` are already-scaled canvas coordinates (i.e. the caller has
 * already applied MapCanvas's getX/getY, matching how node circles are
 * positioned). `heading` is in degrees using the screen/SVG (y-down)
 * convention described in utils/turnInstructions.js: 0° points along +x.
 * The glyph below is drawn pointing along +x by default so no extra
 * rotation offset is needed.
 */
const UserLocationMarker = ({ T, x, y, heading, isCampusView }) => {
  const scale = isCampusView ? 4 : 1;
  const arrowLen = 7 * scale;
  const arrowHalfWidth = 4.5 * scale;
  const notch = 1.5 * scale;
  const dotR = 3 * scale;

  // Glyph points along +x (screen "right") by default: tip at (arrowLen, 0),
  // back corners swept, small inward notch for a chevron look.
  const points = [
    [arrowLen, 0],
    [-notch, arrowHalfWidth],
    [-arrowLen * 0.35, 0],
    [-notch, -arrowHalfWidth],
  ].map(([px, py]) => `${px},${py}`).join(' ');

  return (
    <g id="user-location-marker" transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
      {/* Pulsing "you are here" ring */}
      <circle r={dotR} fill="none" stroke={T.amber} strokeWidth={0.8 * scale} opacity="0.6">
        <animate attributeName="r" values={`${dotR};${dotR * 2.6};${dotR}`} dur="1.8s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.6;0;0.6" dur="1.8s" repeatCount="indefinite" />
      </circle>

      {/* Base dot for contrast under the arrow */}
      <circle r={dotR} fill={T.bg0} stroke={T.amber} strokeWidth={0.6 * scale} opacity="0.95" />

      {/* Directional arrow, rotated to current heading of travel */}
      <g transform={`rotate(${heading})`} filter="url(#node-glow)">
        <polygon points={points} fill={T.cyan} stroke={T.bg0} strokeWidth={0.4 * scale} strokeLinejoin="round" />
      </g>
    </g>
  );
};

export default UserLocationMarker;