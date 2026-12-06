import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigation, Map as MapIcon, Layers, PartyPopper, ZoomIn, ZoomOut, Maximize, Copy, Check, Play, Square, ArrowRight, Repeat, Locate } from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { CONFIG, FEST_EVENTS } from '../constants/theme';
import useTurnByTurn from '../hooks/useTurnByTurn';
import useGlidingPosition from '../hooks/useGlidingPosition';
import TurnInstructionCard from './NavigationInstruction/TurnInstructionCard';
import UserLocationMarker from './NavigationInstruction/UserLocationMarker';
import SharedLocationPin from './NavigationInstruction/SharedLocationPin';

const MapCanvas = ({
  T, isDarkMode,
  selectedBuilding, mapData,
  currentFloor, setCurrentFloor,
  availableFloors,
  isEventMode, setIsEventMode, setIsFestSidebarOpen,
  calculatedPath, routeStartId, routeEndId,
  hoveredNodeId, setHoveredNodeId,
  floorTransitions,
  onNodeClick,
  copiedLink, onCopyLink,
  pinnedNodeId, onShareLocation, copiedLocationLink,
  onWheresMyClass, onSurfJourney, onCloseJourney, scheduleJourney,
  liveIncidents = [],
}) => {
  const isMobileViewport = typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches;

  // ── Derived data ────────────────────────────────────────────────────────────
  const currentFloorNodes = mapData
    ? mapData.nodes.filter(n => String(n.floor).trim() === String(currentFloor).trim() || String(n.floor).trim() === 'All')
    : [];
  const currentFloorNodeIds = new Set(currentFloorNodes.map(n => n.id));
  const activeBlueprintEdges = mapData
    ? mapData.edges.filter(e => currentFloorNodeIds.has(e.source_node) && currentFloorNodeIds.has(e.target_node))
    : [];
  const renderNodes = mapData
    ? mapData.nodes.filter(n => currentFloorNodeIds.has(n.id) || calculatedPath.includes(n.id))
    : [];

  const pathEdgesToDraw = [];
  for (let i = 0; i < calculatedPath.length - 1; i++) {
    pathEdgesToDraw.push({ source: calculatedPath[i], target: calculatedPath[i + 1] });
  }

  const SPREAD_FACTOR = 4;
  const getX = (node) => Number(node.pos_x) * SPREAD_FACTOR;
  const getY = (node) => Number(node.pos_y) * SPREAD_FACTOR;

  const getViewBox = () => {
    if (!currentFloorNodes.length) return '0 0 100 100';
    const xs = currentFloorNodes.map(getX);
    const ys = currentFloorNodes.map(getY);
    const minX = Math.min(...xs); const maxX = Math.max(...xs);
    const minY = Math.min(...ys); const maxY = Math.max(...ys);
    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    const padding = isMobileViewport ? Math.max(70, Math.max(spanX, spanY) * 0.22) : Math.max(40, Math.max(spanX, spanY) * 0.12);
    return `${minX - padding} ${minY - padding} ${spanX + padding * 2} ${spanY + padding * 2}`;
  };

  const getRoomLabel = (node) => {
    if (selectedBuilding === 'CAMPUS') return node.name.toUpperCase();
    return `${node.id.split('_').pop()} - ${node.name}`;
  };

  const totalNodes = currentFloorNodes.length;
  const totalEdges = activeBlueprintEdges.length;
  const isCampusView = selectedBuilding === 'CAMPUS';
  const liveIncidentByNode = new Map(liveIncidents.map(i => [i.nodeId, i]));

  // ── Turn-by-turn navigation ──────────────────────────────────────────────
  // Reuses calculatedPath / floorTransitions as-is; never recalculates a route.
  const nav = useTurnByTurn(mapData, calculatedPath, floorTransitions, currentFloor, setCurrentFloor);
  const destinationNode = mapData && routeEndId ? mapData.nodes.find(n => n.id === routeEndId) : null;
  const destinationLabel = destinationNode ? getRoomLabel(destinationNode) : null;

  // Shared "Find Location" pin — independent of the route start/end pins.
  const pinnedNode = mapData && pinnedNodeId ? mapData.nodes.find(n => n.id === pinnedNodeId) : null;
  const pinnedNodeOnThisFloor = pinnedNode && String(pinnedNode.floor).trim() === String(currentFloor).trim()
    ? pinnedNode
    : null;

  // ── Follow camera ──────────────────────────────────────────────────────
  // While navigating, pan/zoom the map to keep the user-location marker
  // centered (a closer, walking-eye-level feel) instead of the static
  // full-floor birds-eye view. Re-centers on every start()/next() step
  // (i.e. whenever the marker teleports), and returns to the normal
  // birds-eye overview when navigation stops.
  // Kept deliberately gentle (moderate zoom, slower easing) rather than a
  // tight/aggressive snap-to-target, so each step's recenter feels like a
  // smooth adjustment rather than a jarring jump.
  const transformRef = useRef(null);
  const mapViewportRef = useRef(null);
  const [journeyPanelPos, setJourneyPanelPos] = useState(null);
  const journeyDragRef = useRef(null);
  const wasNavigatingRef = useRef(false);
  const FOLLOW_SCALE = isCampusView ? 1.4 : 2.2;
  const CAMERA_ANIMATION_MS = 550;
  const CAMERA_EASING = 'easeOutQuad';
  const GLIDE_DURATION_MS = 500;

  // Raw (instant) target for the current step — only meaningful while
  // navigating and while the marker's floor matches what's on screen.
  const rawTargetOnThisFloor = (nav.hasStarted && nav.userPosition
    && String(nav.userPosition.floor).trim() === String(currentFloor).trim())
    ? nav.userPosition
    : null;

  // Smoothly glides the marker (and, since it's derived from the same
  // value below, the map's follow-rotation) toward each new step instead
  // of teleporting instantly. Route/leg/distance data is untouched — this
  // only smooths the visual position shown on screen.
  const glidedPosition = useGlidingPosition(rawTargetOnThisFloor, GLIDE_DURATION_MS);
  const markerOnThisFloor = !!glidedPosition;

  useEffect(() => {
    if (nav.hasStarted && nav.userPosition && transformRef.current) {
      // Wait for the glide animation to finish before re-centering, so
      // zoomToElement measures the marker's settled final position rather
      // than a mid-glide frame. On the very first step (right after
      // Start), the glide hook snaps instantly with no animation, so we
      // skip the wait there. (Floor-change steps also snap instantly but
      // still use the full delay for simplicity — a harmless extra beat
      // before the camera catches up on those specific steps.)
      const delay = nav.currentStepNumber === 1 ? 0 : GLIDE_DURATION_MS;
      const timeout = setTimeout(() => {
        transformRef.current?.zoomToElement('user-location-marker', FOLLOW_SCALE, CAMERA_ANIMATION_MS, CAMERA_EASING);
      }, delay);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [nav.hasStarted, nav.userPosition, nav.currentStepNumber, FOLLOW_SCALE]);

  useEffect(() => {
    if (wasNavigatingRef.current && !nav.hasStarted) {
      transformRef.current?.resetTransform(400, CAMERA_EASING);
    }
    wasNavigatingRef.current = nav.hasStarted;
  }, [nav.hasStarted]);

  // ── Map rotation (Google-Maps-style "forward is up") ──────────────────
  // The arrow glyph itself always renders pointing along `heading` (see
  // UserLocationMarker). To make it look like the camera is positioned
  // behind the user facing forward, we instead rotate the WHOLE map
  // around the marker's own point so that the direction of travel always
  // ends up pointing straight up on screen — the arrow (being part of the
  // rotated content) then visually points up too, without needing any
  // change to its own rotation logic. Driven by the glided position, so
  // the rotation eases smoothly into each new heading along with the
  // marker instead of snapping.
  // Derivation: the marker's own local rotation is `heading`. After the
  // ancestor rotation R is applied, its apparent on-screen angle becomes
  // (heading + R). We want that to equal -90° (screen "up", using the same
  // convention already verified in turnInstructions.js). So R = -90 - heading.
  const mapRotationDeg = markerOnThisFloor
    ? (((-90 - glidedPosition.heading) % 360) + 360) % 360
    : 0;
  const mapRotationOriginX = markerOnThisFloor ? glidedPosition.x * SPREAD_FACTOR : 0;
  const mapRotationOriginY = markerOnThisFloor ? glidedPosition.y * SPREAD_FACTOR : 0;
  const mapRotationTransform = `rotate(${mapRotationDeg}, ${mapRotationOriginX}, ${mapRotationOriginY})`;

  const updateJourneyPanelPosition = () => {
    if (!mapViewportRef.current) return;
    const rect = mapViewportRef.current.getBoundingClientRect();
    // Schedule Path popup: keep it compact and leave a deliberate right margin
    // so the default placement does not hug the viewport edge. Change
    // DEFAULT_RIGHT_GAP below to move the default popup further left/right.
    const width = 300;
    const DEFAULT_RIGHT_GAP = 130;
    const left = Math.min(rect.right + 12, window.innerWidth - width - DEFAULT_RIGHT_GAP);
    setJourneyPanelPos({ left, top: rect.top + 16, width });
  };

  const startJourneyDrag = (e) => {
    if (e.button !== 0 || !journeyPanelPos || e.target.closest('button, input, textarea, select, a')) return;
    e.preventDefault();
    e.stopPropagation();
    journeyDragRef.current = {
      offsetX: e.clientX - journeyPanelPos.left,
      offsetY: e.clientY - journeyPanelPos.top,
    };
    const move = (event) => {
      const drag = journeyDragRef.current;
      if (!drag) return;
      const panelWidth = journeyPanelPos.width;
      const panelHeight = document.querySelector('.stride-where-class-panel')?.getBoundingClientRect().height || 180;
      const maxLeft = Math.max(8, window.innerWidth - panelWidth - 8);
      const maxTop = Math.max(8, window.innerHeight - panelHeight - 8);
      const left = Math.min(maxLeft, Math.max(8, event.clientX - drag.offsetX));
      const top = Math.min(maxTop, Math.max(8, event.clientY - drag.offsetY));
      setJourneyPanelPos(prev => prev ? { ...prev, left, top } : prev);
    };
    const stop = () => {
      journeyDragRef.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  useEffect(() => {
    if (!scheduleJourney?.panelOpen) return undefined;
    updateJourneyPanelPosition();
    const onResize = () => updateJourneyPanelPosition();
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); };
  }, [scheduleJourney?.panelOpen]);

  // Close the schedule-path panel with Escape. The path itself remains active;
  // only the floating panel is dismissed.
  useEffect(() => {
    if (!scheduleJourney?.panelOpen) return undefined;
    const onKeyDown = (e) => { if (e.key === 'Escape') onCloseJourney?.(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [scheduleJourney?.panelOpen, onCloseJourney]);

  return (
    <div className="stride-card" style={{ overflow: 'hidden' }}>
      <div className="corner-br" />

      {/* ── Map toolbar ── */}
      <div className="map-toolbar" style={{ padding: '12px 20px', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: T.bg1 }}>
        <div className="map-toolbar-title" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 30, height: 30, background: T.cyanGlow, border: `1px solid ${T.cyanDim}`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MapIcon size={14} color={T.cyan} />
          </div>
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '0.9rem', fontWeight: 700, color: T.text0, letterSpacing: '0.08em' }}>
              {selectedBuilding ? selectedBuilding.toUpperCase() : 'CAMPUS'}
            </div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.6rem', color: T.text2, letterSpacing: '0.15em' }}>FLOOR BLUEPRINT</div>
          </div>
        </div>

        {selectedBuilding && availableFloors.length > 0 && (
          <div className="map-toolbar-controls" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button
              className="map-fest-toggle"
              onClick={() => { const next = !isEventMode; setIsEventMode(next); setIsFestSidebarOpen(next); }}
              style={{ background: isEventMode ? T.cyanGlow2 : 'transparent', border: `1px solid ${isEventMode ? T.cyan : T.border}`, color: isEventMode ? T.cyan : T.text2, padding: '4px 10px', borderRadius: '3px', cursor: 'pointer', fontFamily: "'DM Mono', monospace", fontSize: '0.65rem', display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.2s', boxShadow: isEventMode ? `0 0 10px ${T.cyanGlow}` : 'none' }}
            >
              <PartyPopper size={12} /> <span className="fest-mode-label">{isEventMode ? 'FEST MODE : ON' : 'FEST MODE'}</span>
            </button>
            <div style={{ width: 1, height: 20, background: T.border }} />
            <Layers size={13} color={T.text2} />
            <div style={{ display: 'flex', gap: 4 }}>
              {availableFloors.map(floor => (
                <button key={floor} className={`floor-tab ${currentFloor === floor ? 'active' : ''}`} onClick={() => setCurrentFloor(floor)}>
                  {floor === 'G' ? 'FG' : `F${floor}`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Map canvas ── */}
      <div ref={mapViewportRef} className="map-viewport" style={{ height: 500, position: 'relative', background: T.mapBg, overflow: 'hidden' }}>
        {/* Grid overlay */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: `linear-gradient(${T.mapGrid} 1px, transparent 1px), linear-gradient(90deg, ${T.mapGrid} 1px, transparent 1px)`, backgroundSize: '40px 40px' }} />

        {!scheduleJourney?.panelOpen && (
          <button className="stride-where-class-btn" onClick={onWheresMyClass} title="Show the path from your current class to your next class">
            <Navigation size={13}/> WHERE'S MY CLASS
          </button>
        )}


        {/* Fest mode dimmer */}
        {isEventMode && (
          <div style={{ position: 'absolute', inset: 0, background: isDarkMode ? 'rgba(6,12,26,0.14)' : 'rgba(210,228,245,0.10)', pointerEvents: 'none', zIndex: 1 }} />
        )}

        {!selectedBuilding ? (
          <div className="empty-state">
            <div style={{ position: 'relative' }}>
              <Navigation size={48} color={T.cyanDim} style={{ opacity: 0.4 }} />
              <div style={{ position: 'absolute', inset: -8, border: `1px solid ${T.cyanDim}`, borderRadius: '50%', animation: 'pulse-ring 2s ease-out infinite', opacity: 0 }} />
            </div>
            <p style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.75rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: T.text2 }}>AWAITING BLOCK SELECTION</p>
          </div>
        ) : (
          <TransformWrapper key={`${selectedBuilding}-${currentFloor}-${isMobileViewport ? 'mobile' : 'desktop'}`} ref={transformRef} initialScale={isMobileViewport ? 0.72 : 1} minScale={isMobileViewport ? 0.35 : 0.5} maxScale={6} wheel={{ step: 0.35 }} panning={{ velocityMultiplier: 2 }} centerOnInit limitToBounds={false}>
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }} contentStyle={{ width: '100%', height: '100%' }}>
                  <svg width="100%" height="100%" viewBox={getViewBox()} style={{ display: 'block', overflow: 'visible' }}>
                    <defs>
                      <filter id="node-glow"><feGaussianBlur stdDeviation="2" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                      <filter id="path-glow"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                    </defs>

                    <g transform={mapRotationTransform}>
                    {/* Blueprint corridors */}
                    {activeBlueprintEdges.map(edge => {
                      const s = mapData.nodes.find(n => n.id === edge.source_node);
                      const t = mapData.nodes.find(n => n.id === edge.target_node);
                      if (!s || !t) return null;
                      return (
                        <line key={edge.id}
                          x1={getX(s)} y1={getY(s)} x2={getX(t)} y2={getY(t)}
                          stroke={isEventMode ? (isDarkMode ? '#8d8778' : '#6b665c') : T.corridorStroke}
                          strokeWidth={isCampusView ? '1.5' : (isEventMode ? '0.9' : '0.6')}
                          strokeLinecap="round"
                          opacity={isCampusView ? '0.82' : (isEventMode ? '0.82' : T.corridorOpacity)}
                        />
                      );
                    })}

                    {/* Dijkstra path polylines */}
                    {(() => {
                      const onFloorPts = [], otherFloorPts = [], transSegs = [];
                      pathEdgesToDraw.forEach((edge) => {
                        const s = mapData.nodes.find(n => n.id === edge.source);
                        const t = mapData.nodes.find(n => n.id === edge.target);
                        if (!s || !t) return;
                        const sOn = String(s.floor).trim() === String(currentFloor).trim();
                        const tOn = String(t.floor).trim() === String(currentFloor).trim();
                        const sx = getX(s), sy = getY(s), tx = getX(t), ty = getY(t);
                        if (sOn && tOn) {
                          if (onFloorPts.length === 0 || onFloorPts[onFloorPts.length - 2] !== sx || onFloorPts[onFloorPts.length - 1] !== sy) onFloorPts.push(sx, sy);
                          onFloorPts.push(tx, ty);
                        } else if (!sOn && !tOn) {
                          if (otherFloorPts.length === 0 || otherFloorPts[otherFloorPts.length - 2] !== sx || otherFloorPts[otherFloorPts.length - 1] !== sy) otherFloorPts.push(sx, sy);
                          otherFloorPts.push(tx, ty);
                        } else {
                          transSegs.push({ sx, sy, tx, ty });
                        }
                      });
                      const toPoints = (pts) => { const pairs = []; for (let i = 0; i < pts.length; i += 2) pairs.push(`${pts[i]},${pts[i + 1]}`); return pairs.join(' '); };
                      const onFloorWidth = isCampusView ? '8' : CONFIG.pathThickness;
                      const otherFloorWidth = isCampusView ? '4' : CONFIG.xrayThickness;
                      const transWidth = isCampusView ? '6' : '3';
                      const dashOn = isCampusView ? '16 12' : '6 4';
                      const dashOther = isCampusView ? '8 8' : '4 4';
                      return (
                        <>
                          {onFloorPts.length >= 4 && <polyline points={toPoints(onFloorPts)} fill="none" stroke={T.routePath || T.amber} strokeWidth={onFloorWidth} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashOn} opacity={CONFIG.pathOpacity} filter="url(#path-glow)" style={{ animation: 'dash 1s linear infinite' }} />}
                          {otherFloorPts.length >= 4 && <polyline points={toPoints(otherFloorPts)} fill="none" stroke={T.green} strokeWidth={otherFloorWidth} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashOther} opacity={CONFIG.xrayOpacity} style={{ animation: 'dash 1s linear infinite' }} />}
                          {transSegs.map(({ sx, sy, tx, ty }, i) => (
                            <line key={`trans-${i}`} x1={sx} y1={sy} x2={tx} y2={ty} stroke={T.green} strokeWidth={transWidth} strokeLinecap="round" strokeDasharray="6 4" opacity={1} filter="url(#path-glow)" style={{ animation: 'dash 1s linear infinite' }} />
                          ))}
                        </>
                      );
                    })()}

                    {/* Nodes */}
                    {renderNodes.map(node => {
                      const isCampus = isCampusView;
                      const name = node.name.toLowerCase();
                      const isMajorNode = isCampus || name.includes('entrance') || name.includes('corridor') || name.includes('elevator') || name.includes('lobby');
                      const isStart  = routeStartId === node.id;
                      const isEnd    = routeEndId === node.id;
                      const isInPath = calculatedPath.includes(node.id);
                      const isCurrentFloor = String(node.floor).trim() === String(currentFloor).trim();
                      const isXRay = !isCurrentFloor && isInPath;
                      const nodeOpacity = isXRay ? CONFIG.xrayOpacity : 1;

                      const transition = floorTransitions[node.id];
                      const showTransitionBadge = transition && isInPath && transition.targetFloor === String(currentFloor).trim();

                      let nodeColor = isMajorNode ? T.cyan : (isDarkMode ? `${T.cyan}99` : `${T.cyan}dd`);
                      let ringColor = null;
                      if (isStart)       { nodeColor = T.amber; ringColor = T.amber; }
                      else if (isEnd)    { nodeColor = T.red;   ringColor = T.red;   }
                      else if (isInPath) { nodeColor = T.amber; }

                      const isFestEvent = isEventMode && FEST_EVENTS[node.id];
                      const liveIncident = liveIncidentByNode.get(node.id);
                      const isLiveBlocked = liveIncident && ['blocked','entrance','elevator','construction'].includes(liveIncident.type);
                      const isLiveCrowd = liveIncident?.type === 'crowd';
                      const circleOpacity = isCampus ? '1' : T.nodeOpacity;

                      const rTerminal = isCampus ? 20 : 5;
                      const rMajor   = isCampus ? 11 : 3.2;
                      const rMinor   = isCampus ? 11 : 2.5;
                      const nodeRadius = (isStart || isEnd) ? rTerminal : (isMajorNode ? rMajor : rMinor);

                      const labelFontSize       = isCampus ? '22' : (isMajorNode ? '9' : '8.0');
                      const rectWidthMultiplier = isCampus ? 7.5 : 2.0;
                      const rectXOffset         = isCampus ? 3.75 : 1.0;
                      const rectHeight          = isCampus ? 20 : 7.0;
                      const yOffsetBox          = isCampus ? 35 : 10;
                      const yOffsetText         = isCampus ? 20 : 6.5;

                      return (
                        <g key={node.id} style={{ opacity: nodeOpacity }}>
                          <g className="map-node-interactive"
                            onClick={() => onNodeClick(node.id)}
                            onMouseEnter={() => setHoveredNodeId(node.id)}
                            onMouseLeave={() => setHoveredNodeId(null)}
                          >
                            {ringColor && (
                              <>
                                <circle cx={getX(node)} cy={getY(node)} r={isCampus ? '30' : '8'} fill="none" stroke={ringColor} strokeWidth={isCampus ? '2' : '0.5'} opacity="0.6" />
                                <circle cx={getX(node)} cy={getY(node)} r={isCampus ? '20' : '5'} fill={ringColor} opacity="0.3" filter="url(#node-glow)" />
                              </>
                            )}
                            {liveIncident && (
                              <circle cx={getX(node)} cy={getY(node)} r={isCampus ? '48' : '10'} fill="none" stroke={isLiveCrowd ? T.amber : T.red} strokeWidth={isCampus ? '3' : '1.2'} strokeDasharray={isLiveCrowd ? '4 4' : '2 2'} style={{ animation: 'festGlow 2s infinite' }} />
                            )}
                            {isFestEvent && (
                              <circle cx={getX(node)} cy={getY(node)} r={isCampus ? '40' : '12'} fill="none" stroke={FEST_EVENTS[node.id].color} strokeWidth={isCampus ? '3.5' : '1.4'} style={{ animation: 'festGlow 2s infinite' }} />
                            )}
                            <circle
                              cx={getX(node)} cy={getY(node)}
                              r={nodeRadius}
                              fill={liveIncident ? (isLiveCrowd ? T.amber : T.red) : (isFestEvent ? FEST_EVENTS[node.id].color : nodeColor)}
                              stroke={liveIncident ? (isLiveCrowd ? T.amber : T.red) : (isFestEvent ? FEST_EVENTS[node.id].color : (isDarkMode ? T.bg0 : T.bg1))}
                              strokeWidth={isCampus ? '2' : (isFestEvent ? '0.9' : '0.5')}
                              opacity={circleOpacity}
                              filter={isInPath || liveIncident ? 'url(#node-glow)' : undefined}
                            />

                            {/* Permanent labels (start/end/major/fest) */}
                            {(isStart || isEnd || isMajorNode || isFestEvent || liveIncident) && (
                              <>
                                <rect
                                  x={getX(node) - getRoomLabel(node).length * rectXOffset}
                                  y={getY(node) - yOffsetBox}
                                  width={getRoomLabel(node).length * rectWidthMultiplier}
                                  height={rectHeight}
                                  fill={T.labelBg}
                                  rx="1"
                                />
                                <text
                                  x={getX(node)} y={getY(node) - yOffsetText}
                                  fontSize={labelFontSize}
                                  fontWeight="700" textAnchor="middle"
                                  fill={isLiveBlocked ? T.red : isLiveCrowd ? T.amber : isStart ? T.amber : isEnd ? T.red : (isFestEvent ? FEST_EVENTS[node.id].color : T.cyan)}
                                  style={{ fontFamily: 'DM Mono, monospace' }}
                                >
                                  {liveIncident ? getRoomLabel(node) : (isFestEvent ? FEST_EVENTS[node.id].title : getRoomLabel(node))}
                                </text>
                                {liveIncident && (
                                  <text x={getX(node)} y={getY(node) + (isCampus ? 36 : 12)} fontSize={isCampus ? '8' : '2.4'} fontWeight="800" textAnchor="middle" fill={isLiveCrowd ? T.amber : T.red} style={{ fontFamily: 'DM Mono, monospace' }}>LIVE · {isLiveCrowd ? 'CROWD' : 'CLOSED'}</text>
                                )}
                              </>
                            )}

                            {/* Hover tooltip */}
                            {!isCampus && hoveredNodeId === node.id && (() => {
                              const roomNo = node.id.split('_').pop();
                              const pw = roomNo.length * 3.0 + 12;
                              return (
                                <g style={{ pointerEvents: 'none' }}>
                                  <rect x={getX(node) - pw / 2} y={getY(node) - 16} width={pw} height={9} fill={T.bg0} stroke={T.cyan} strokeWidth="0.5" rx="1.5" opacity="0.97" />
                                  <text x={getX(node)} y={getY(node) - 10.5} fontSize="4.2" fontWeight="800" textAnchor="middle" fill={T.cyan} style={{ fontFamily: 'DM Mono, monospace' }}>{roomNo}</text>
                                </g>
                              );
                            })()}
                          </g>

                          {/* Floor transition badge */}
                          {showTransitionBadge && (
                            <g className="transition-badge"
                              transform={`translate(${getX(node)}, ${getY(node) - (isCampus ? 60 : 16)})`}
                              onClick={() => setCurrentFloor(transition.actionFloor)}
                              style={{ cursor: 'pointer', pointerEvents: 'all' }}
                            >
                              <rect x={isCampus ? '-60' : '-18'} y={isCampus ? '-10' : '-3.5'} width={isCampus ? '120' : '36'} height={isCampus ? '20' : '7'} fill={T.cyanDim} rx={isCampus ? '2' : '1'} />
                              <text x="0" y="0" fontSize={isCampus ? '10' : '3'} fontWeight="800" textAnchor="middle" alignmentBaseline="middle" fill={isDarkMode ? T.bg0 : '#ffffff'} style={{ fontFamily: 'DM Mono, monospace' }}>
                                {transition.text}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}

                    {/* Turn-by-turn: moving user-location arrow (topmost so it's never hidden behind nodes/paths) */}
                    {markerOnThisFloor && (
                      <UserLocationMarker
                        T={T}
                        x={glidedPosition.x * SPREAD_FACTOR}
                        y={glidedPosition.y * SPREAD_FACTOR}
                        heading={glidedPosition.heading}
                        isCampusView={isCampusView}
                      />
                    )}

                    {/* Shared "Find Location" pin — a room someone shared via link/code */}
                    {pinnedNodeOnThisFloor && (
                      <SharedLocationPin
                        T={T}
                        x={getX(pinnedNodeOnThisFloor)}
                        y={getY(pinnedNodeOnThisFloor)}
                        label={getRoomLabel(pinnedNodeOnThisFloor)}
                        isCampusView={isCampusView}
                      />
                    )}
                    </g>
                  </svg>
                </TransformComponent>

                {/* Route legend overlay */}
                {calculatedPath.length > 0 && !isEventMode && (
                  <div className="route-legend" style={{ position: 'absolute', top: 12, left: 12, right: 'auto', zIndex: 10, background: T.legendBg, border: `1px solid ${T.border}`, borderRadius: 3, padding: '10px 14px', backdropFilter: 'blur(6px)', minWidth: 170 }}>
                    <div style={{ position: 'absolute', top: -1, left: -1, width: 10, height: 10, borderTop: `2px solid ${T.cyan}`, borderLeft: `2px solid ${T.cyan}` }} />
                    <div style={{ position: 'absolute', bottom: -1, right: -1, width: 10, height: 10, borderBottom: `2px solid ${T.cyanDim}`, borderRight: `2px solid ${T.cyanDim}` }} />
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.55rem', letterSpacing: '0.18em', color: T.cyanDim, marginBottom: 9, paddingBottom: 7, borderBottom: `1px solid ${T.border}` }}>
                      // ROUTE LEGEND
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 7 }}>
                      <svg width="30" height="8" style={{ flexShrink: 0, overflow: 'visible' }}>
                        <line x1="0" y1="4" x2="30" y2="4" stroke={T.amber} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="6 4" style={{ animation: 'dash 1s linear infinite' }} />
                      </svg>
                      <div>
                        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.8rem', fontWeight: 700, color: T.text0, lineHeight: 1 }}>Current floor</div>
                        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.55rem', color: T.text2, marginTop: 2 }}>Active floor path</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <svg width="30" height="8" style={{ flexShrink: 0, overflow: 'visible' }}>
                        <line x1="0" y1="4" x2="30" y2="4" stroke={T.green} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" style={{ animation: 'dash 1s linear infinite' }} />
                      </svg>
                      <div>
                        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.8rem', fontWeight: 700, color: T.text0, lineHeight: 1 }}>Other floors</div>
                        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.55rem', color: T.text2, marginTop: 2 }}>Route continues above/below</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Zoom controls */}
                <div style={{ position: 'absolute', right: 20, bottom: 20, display: 'flex', flexDirection: 'column', gap: 8, zIndex: 10 }}>
                  <button className="zoom-btn" onClick={() => zoomIn()} title="Zoom In"><ZoomIn size={16} /></button>
                  <button className="zoom-btn" onClick={() => zoomOut()} title="Zoom Out"><ZoomOut size={16} /></button>
                  <button className="zoom-btn" onClick={() => resetTransform()} title="Reset View"><Maximize size={16} /></button>
                </div>

                {/* Turn-by-turn: step controls */}
                {calculatedPath.length > 0 && !nav.hasStarted && (
                  <button
                    onClick={nav.start}
                    style={{
                      position: 'absolute', left: 12, bottom: 20, zIndex: 10,
                      background: T.cyanGlow2, border: `1px solid ${T.cyanDim}`, color: T.cyan,
                      padding: '6px 12px', borderRadius: '3px', cursor: 'pointer',
                      fontFamily: "'DM Mono', monospace", fontSize: '0.65rem',
                      display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold',
                    }}
                  >
                    <Play size={12} />
                    START NAVIGATION
                  </button>
                )}

                {nav.hasStarted && (
                  <div style={{ position: 'absolute', left: 12, bottom: 20, zIndex: 10, display: 'flex', gap: 8 }}>
                    <button
                      onClick={nav.stop}
                      title="Stop Navigation"
                      style={{
                        background: 'rgba(239,68,68,0.12)', border: `1px solid ${T.red}`, color: T.red,
                        padding: '6px 10px', borderRadius: '3px', cursor: 'pointer',
                        fontFamily: "'DM Mono', monospace", fontSize: '0.65rem',
                        display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold',
                      }}
                    >
                      <Square size={12} />
                    </button>

                    <button
                      onClick={nav.toggleAutoAdvance}
                      title={nav.autoAdvance ? 'Auto-advance: On (tap to switch to manual)' : 'Auto-advance: Off (tap to advance automatically)'}
                      style={{
                        background: nav.autoAdvance ? T.cyanGlow2 : 'transparent',
                        border: `1px solid ${nav.autoAdvance ? T.cyan : T.cyanDim}`,
                        color: nav.autoAdvance ? T.cyan : T.text2,
                        padding: '6px 10px', borderRadius: '3px', cursor: 'pointer',
                        fontFamily: "'DM Mono', monospace", fontSize: '0.65rem',
                        display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold',
                      }}
                    >
                      <Repeat size={12} />
                      AUTO
                    </button>

                    <button
                      onClick={nav.next}
                      disabled={nav.isFinished}
                      style={{
                        background: nav.isFinished ? 'rgba(16,185,129,0.12)' : T.cyanGlow2,
                        border: `1px solid ${nav.isFinished ? T.green : T.cyanDim}`,
                        color: nav.isFinished ? T.green : T.cyan,
                        padding: '6px 14px', borderRadius: '3px',
                        cursor: nav.isFinished ? 'default' : 'pointer',
                        opacity: nav.isFinished ? 0.75 : 1,
                        fontFamily: "'DM Mono', monospace", fontSize: '0.65rem',
                        display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold',
                      }}
                    >
                      {nav.isFinished ? 'ARRIVED' : 'NEXT'}
                      {!nav.isFinished && <ArrowRight size={12} />}
                    </button>
                  </div>
                )}

                {/* Turn-by-turn: floating instruction card */}
                {nav.hasStarted && (
                  <TurnInstructionCard
                    T={T}
                    leg={nav.activeLeg}
                    distanceMeters={nav.remainingToNextTurn}
                    destinationLabel={destinationLabel}
                    currentStep={nav.currentStepNumber}
                    totalSteps={nav.totalSteps}
                  />
                )}
              </>
            )}
          </TransformWrapper>
        )}
      </div>

      {scheduleJourney?.active && scheduleJourney?.panelOpen && journeyPanelPos && createPortal(
        <div
          className="stride-where-class-panel"
          onPointerDown={(e) => { e.stopPropagation(); startJourneyDrag(e); }}
          onClick={(e) => e.stopPropagation()}
          style={{ position: 'fixed', left: journeyPanelPos.left, top: journeyPanelPos.top, width: journeyPanelPos.width }}
        >
          <div className="journey-drag-handle" title="Drag this panel anywhere">
            <span>DRAG ANYWHERE</span>
          </div>
          <div className="journey-kicker">SCHEDULE PATH</div>
          {scheduleJourney.status === 'empty' ? (
            <div className="journey-title">NO CLASSES FOR TODAY</div>
          ) : scheduleJourney.status === 'upcoming' || scheduleJourney.status === 'complete' || scheduleJourney.status === 'cross-building' ? (
            <>
              <div className="journey-title">{scheduleJourney.message}</div>
              {scheduleJourney.status === 'cross-building' && <div className="journey-meta">Choose a building-level route manually for now. The current pathfinder operates inside one building graph.</div>}
            </>
          ) : scheduleJourney.pairs?.[scheduleJourney.index] ? (
            <>
              <div className="journey-title">{scheduleJourney.pairs[scheduleJourney.index].from.courseName || scheduleJourney.pairs[scheduleJourney.index].from.subject || scheduleJourney.pairs[scheduleJourney.index].from.courseCode} → {scheduleJourney.pairs[scheduleJourney.index].to.courseName || scheduleJourney.pairs[scheduleJourney.index].to.subject || scheduleJourney.pairs[scheduleJourney.index].to.courseCode}</div>
              <div className="journey-meta">{scheduleJourney.pairs[scheduleJourney.index].from.roomName || scheduleJourney.pairs[scheduleJourney.index].from.roomId} → {scheduleJourney.pairs[scheduleJourney.index].to.roomName || scheduleJourney.pairs[scheduleJourney.index].to.roomId}</div>
            </>
          ) : null}
          {scheduleJourney.pairs?.length > 0 && (
            <div className="stride-surf-row">
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onSurfJourney(-1); }} disabled={scheduleJourney.index <= 0}>← BACK</button>
              <div className="stride-surf-index">SURF · {Math.max(1, (scheduleJourney.index || 0) + 1)} / {scheduleJourney.pairs.length}</div>
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onSurfJourney(1); }} disabled={scheduleJourney.index >= scheduleJourney.pairs.length - 1}>NEXT →</button>
            </div>
          )}
        </div>, document.body
      )}

      {/* ── Status bar ── */}
      <div className="status-bar">
        <span>
          <span className="status-dot" style={{ background: calculatedPath.length > 0 ? T.amber : T.cyan }} />
          STRIDE v2.0 — {calculatedPath.length > 0 ? 'ROUTING ENGINE ACTIVE' : 'RENDER ENGINE ACTIVE'}
        </span>
        {selectedBuilding && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <span>NODES: <span style={{ color: T.cyan }}>{totalNodes}</span></span>
            <span>EDGES: <span style={{ color: T.cyan }}>{totalEdges}</span></span>
            <span>FLOOR: <span style={{ color: T.cyan }}>{currentFloor || '—'}</span></span>
            {calculatedPath.length > 0 && <span>WAYPOINTS: <span style={{ color: T.amber }}>{calculatedPath.length}</span></span>}
            {calculatedPath.length > 0 && (
              <button onClick={onCopyLink} style={{ background: copiedLink ? T.green : T.cyanGlow2, border: `1px solid ${copiedLink ? T.green : T.cyanDim}`, color: copiedLink ? (isDarkMode ? T.bg0 : '#ffffff') : T.cyan, padding: '4px 10px', borderRadius: '3px', cursor: 'pointer', fontFamily: "'DM Mono', monospace", fontSize: '0.6rem', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', marginLeft: '10px' }}>
                {copiedLink ? <Check size={12} /> : <Copy size={12} />} {copiedLink ? 'LINK COPIED' : 'SHARE ROUTE'}
              </button>
            )}
            {routeEndId && (
              <button onClick={onShareLocation} style={{ background: copiedLocationLink ? T.green : T.sharedGlow, border: `1px solid ${copiedLocationLink ? T.green : T.shared}`, color: copiedLocationLink ? (isDarkMode ? T.bg0 : '#ffffff') : T.shared, padding: '4px 10px', borderRadius: '3px', cursor: 'pointer', fontFamily: "'DM Mono', monospace", fontSize: '0.6rem', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', marginLeft: calculatedPath.length > 0 ? '6px' : '10px' }}>
                {copiedLocationLink ? <Check size={12} /> : <Locate size={12} />} {copiedLocationLink ? 'LINK COPIED' : 'SHARE LOCATION'}
              </button>
            )}
          </span>
        )}
      </div>
    </div>
  );
};

export default MapCanvas;