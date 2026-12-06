import {
  ArrowUp, ArrowUpLeft, ArrowUpRight,
  CornerUpLeft, CornerUpRight, CornerDownLeft, CornerDownRight,
  RotateCcw, ArrowUpCircle, ArrowDownCircle, Flag, MapPin,
} from 'lucide-react';
import { TURN_META, TURN_TYPES } from '../../utils/turnInstructions';

const ICONS = {
  [TURN_TYPES.STRAIGHT]: ArrowUp,
  [TURN_TYPES.SLIGHT_LEFT]: ArrowUpLeft,
  [TURN_TYPES.SLIGHT_RIGHT]: ArrowUpRight,
  [TURN_TYPES.LEFT]: CornerUpLeft,
  [TURN_TYPES.RIGHT]: CornerUpRight,
  [TURN_TYPES.SHARP_LEFT]: CornerDownLeft,
  [TURN_TYPES.SHARP_RIGHT]: CornerDownRight,
  [TURN_TYPES.U_TURN]: RotateCcw,
  [TURN_TYPES.FLOOR_UP]: ArrowUpCircle,
  [TURN_TYPES.FLOOR_DOWN]: ArrowDownCircle,
  [TURN_TYPES.DESTINATION_AHEAD]: Flag,
  [TURN_TYPES.ARRIVED]: MapPin,
};

const formatDistance = (meters) => (meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`);

/**
 * TurnInstructionCard
 * Floating, glass-style overlay fixed near top-center of the map. Purely
 * presentational — all business logic lives in useTurnByTurn / turnInstructions.js.
 */
const TurnInstructionCard = ({ T, leg, distanceMeters, destinationLabel, currentStep, totalSteps }) => {
  if (!leg) return null;

  const meta = TURN_META[leg.type] || TURN_META.STRAIGHT;
  const Icon = ICONS[leg.type] || ArrowUp;
  const isArrived = leg.type === TURN_TYPES.ARRIVED;
  const isDestination = leg.type === TURN_TYPES.DESTINATION_AHEAD;
  const showProgress = Number.isFinite(currentStep) && Number.isFinite(totalSteps) && totalSteps > 0;
  const progressPct = showProgress ? Math.min(100, Math.max(0, (currentStep / totalSteps) * 100)) : 0;

  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: '12px 22px',
        borderRadius: 14,
        background: T.legendBg,
        border: `1px solid ${isArrived ? T.green : T.cyanDim}`,
        boxShadow: `0 8px 24px rgba(0,0,0,0.35), 0 0 20px ${isArrived ? 'rgba(16,185,129,0.15)' : T.cyanGlow}`,
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        maxWidth: '90%',
        pointerEvents: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 40, height: 40, flexShrink: 0, borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: isArrived ? 'rgba(16,185,129,0.15)' : T.cyanGlow,
            border: `1px solid ${isArrived ? T.green : T.cyanDim}`,
          }}
        >
          <Icon size={20} color={isArrived ? T.green : T.cyan} />
        </div>

        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: '1.05rem',
              color: T.text0, lineHeight: 1.15, whiteSpace: 'nowrap',
            }}
          >
            {meta.label}
          </div>

          {!isArrived && (
            <div
              style={{
                fontFamily: "'DM Mono', monospace", fontSize: '0.7rem',
                letterSpacing: '0.08em', color: isDestination ? T.amber : T.cyanDim, marginTop: 2,
              }}
            >
              {formatDistance(distanceMeters)}{isDestination ? ' to destination' : ' to next turn'}
            </div>
          )}

          {destinationLabel && (
            <div
              style={{
                fontFamily: "'DM Mono', monospace", fontSize: '0.6rem',
                color: T.text2, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {isArrived ? 'You have arrived at ' : 'To '}{destinationLabel}
            </div>
          )}
        </div>
      </div>

      {showProgress && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              flex: 1, height: 4, borderRadius: 2, overflow: 'hidden',
              background: 'rgba(255,255,255,0.12)',
            }}
          >
            <div
              style={{
                width: `${progressPct}%`, height: '100%', borderRadius: 2,
                background: isArrived ? T.green : T.cyan,
                transition: 'width 350ms ease-out',
              }}
            />
          </div>
          <div
            style={{
              fontFamily: "'DM Mono', monospace", fontSize: '0.62rem',
              letterSpacing: '0.06em', color: T.text2, whiteSpace: 'nowrap', flexShrink: 0,
            }}
          >
            STEP {currentStep} / {totalSteps}
          </div>
        </div>
      )}
    </div>
  );
};

export default TurnInstructionCard;