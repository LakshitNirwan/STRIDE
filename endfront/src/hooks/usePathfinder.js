import { useState, useEffect, useMemo } from 'react';
import { buildRoutingGraph, shortestPath, floorTransitionBadges } from '../utils/pathfinding';

const NO_BLOCKED_NODES = new Set();

/** Recompute routes for endpoint changes, caching the index until map or closures change. */
const usePathfinder = (mapData, routeStartId, routeEndId, setCurrentFloor, blockedNodeIds = NO_BLOCKED_NODES) => {
  const [calculatedPath, setCalculatedPath] = useState([]);
  const graph = useMemo(() => buildRoutingGraph(mapData, blockedNodeIds), [mapData, blockedNodeIds]);

  useEffect(() => {
    const path = shortestPath(graph, routeStartId, routeEndId);
    // Keep the existing externally writable path state and start-floor behavior.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCalculatedPath(path);
    const startNode = path.length && graph.nodes.get(routeStartId);
    if (startNode?.floor) setCurrentFloor(String(startNode.floor).trim());
  }, [graph, routeStartId, routeEndId, setCurrentFloor]);

  const floorTransitions = useMemo(() => floorTransitionBadges(graph.nodes, calculatedPath), [graph, calculatedPath]);
  return { calculatedPath, setCalculatedPath, floorTransitions };
};

export default usePathfinder;
