/**
 * SharedLocationPin
 *
 * Renders as a plain SVG fragment (<g>...</g>) — nested directly inside
 * MapCanvas's existing <svg>, in the same coordinate space as node circles
 * and the user-location arrow. Marks a location that was found via a
 * pasted "Share Location" link/code, visually distinct from the
 * start/destination pins (amber/red) and the turn-by-turn arrow (cyan) so
 * it's unambiguous this came from someone else's shared link.
 *
 * `x` / `y` are already-scaled canvas coordinates (caller applies
 * MapCanvas's getX/getY, same as node circles and UserLocationMarker).
 */
const SharedLocationPin = ({ T, x, y, label, isCampusView }) => {
  const scale = isCampusView ? 4 : 1;
  const r = 5 * scale;

  return (
    <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
      {/* Pulsing ring so a shared pin is easy to spot at a glance */}
      <circle r={r} fill="none" stroke={T.shared} strokeWidth={1 * scale} opacity="0.7">
        <animate attributeName="r" values={`${r};${r * 3};${r}`} dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.7;0;0.7" dur="2s" repeatCount="indefinite" />
      </circle>

      {/* Pin body: teardrop shape pointing down at the exact location */}
      <g transform={`translate(0, ${-r * 2.4})`}>
        <path
          d={`M0,${r * 2.4} C ${-r * 1.6},${r * 0.6} ${-r * 1.6},${-r * 1.6} 0,${-r * 1.6} C ${r * 1.6},${-r * 1.6} ${r * 1.6},${r * 0.6} 0,${r * 2.4} Z`}
          fill={T.shared}
          stroke={T.bg0}
          strokeWidth={0.5 * scale}
          filter="url(#node-glow)"
        />
        <circle cy={-r * 0.5} r={r * 0.5} fill={T.bg0} />
      </g>

      {label && (
        <text
          x={0}
          y={-r * 5.2}
          textAnchor="middle"
          style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: 4.5 * scale,
            fill: T.text0,
            paintOrder: 'stroke',
            stroke: T.bg0,
            strokeWidth: 1.2 * scale,
          }}
        >
          {label}
        </text>
      )}
    </g>
  );
};

export default SharedLocationPin;
