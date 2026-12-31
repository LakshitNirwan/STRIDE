// Reference implementation adapted from the pre-refactor usePathfinder:
// endpoint Array.find per edge, linear Set scan per shortest-path step.
// Kept independent of the optimized helper for regression/benchmark checks.
export function baselinePath(mapData, start, end, blocked = new Set()) {
  if (!mapData.nodes.some(n => n.id === start) || !mapData.nodes.some(n => n.id === end) || blocked.has(start) || blocked.has(end)) return [];
  const adjacency = new Map(mapData.nodes.map(n => [n.id, []]));
  for (const edge of mapData.edges) {
    const n1 = mapData.nodes.find(n => n.id === edge.source_node);
    const n2 = mapData.nodes.find(n => n.id === edge.target_node);
    if (!n1 || !n2 || blocked.has(n1.id) || blocked.has(n2.id)) continue;
    let dist = Math.sqrt(Math.pow(n1.pos_x - n2.pos_x, 2) + Math.pow(n1.pos_y - n2.pos_y, 2));
    if (String(n1.floor).trim() !== String(n2.floor).trim()) {
      const isElevatorOrStair =
        n1.name.toLowerCase().includes('elevator') || n2.name.toLowerCase().includes('elevator') ||
        n1.name.toLowerCase().includes('stair') || n2.name.toLowerCase().includes('stair') ||
        n1.name.toLowerCase().includes('lobby') || n2.name.toLowerCase().includes('lobby') ||
        n1.floor === 'All' || n2.floor === 'All';
      dist += isElevatorOrStair ? 50 : 10000;
    }
    adjacency.get(n1.id).push({ node: n2.id, weight: dist });
    adjacency.get(n2.id).push({ node: n1.id, weight: dist });
  }
  const distances = new Map(mapData.nodes.map(n => [n.id, Infinity]));
  const previous = new Map();
  const unvisited = new Set(mapData.nodes.map(n => n.id));
  distances.set(start, 0);
  while (unvisited.size) {
    let current = null, min = Infinity;
    unvisited.forEach(id => {
      if (distances.get(id) < min) { min = distances.get(id); current = id; }
    });
    if (current === null || current === end) break;
    unvisited.delete(current);
    for (const edge of adjacency.get(current)) {
      if (!unvisited.has(edge.node)) continue;
      const next = min + edge.weight;
      if (next < distances.get(edge.node)) {
        distances.set(edge.node, next);
        previous.set(edge.node, current);
      }
    }
  }
  if (distances.get(end) === Infinity) return [];
  const path = [end];
  while (path.at(-1) !== start) path.push(previous.get(path.at(-1)));
  return path.reverse();
}

export function makeWorkload(fixture) {
  // Route only within each building, as the application fetches one graph at a time.
  const buildings = [...new Set(fixture.nodes.map(n => n.building))].sort();
  const groups = buildings.map(building => {
    const nodes = fixture.nodes.filter(n => n.building === building);
    const ids = new Set(nodes.map(n => n.id));
    // Same source-node filtering as backend graph endpoint.
    const edges = fixture.edges.filter(e => ids.has(e.source_node));
    return { building, nodes, edges };
  });
  let state = 20261231;
  const next = max => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) % max);
  return groups.flatMap(map => Array.from({ length: 64 }, (_, i) => {
    const start = map.nodes[next(map.nodes.length)].id;
    const end = map.nodes[next(map.nodes.length)].id;
    const blocked = i % 4 === 0 ? new Set([map.nodes[next(map.nodes.length)].id]) : new Set();
    return { map, start, end, blocked };
  }));
}
