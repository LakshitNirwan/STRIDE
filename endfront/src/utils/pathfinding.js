// Pure graph logic, independent of React and the database.
// Preserve existing route costs (map units + floor-transition penalties).
export function edgeWeight(a, b) {
  let distance = Math.sqrt(Math.pow(a.pos_x - b.pos_x, 2) + Math.pow(a.pos_y - b.pos_y, 2));
  if (String(a.floor).trim() !== String(b.floor).trim()) {
    const hasTransitionName = node => /elevator|stair|lobby/i.test(node.name || '') || node.floor === 'All';
    distance += hasTransitionName(a) || hasTransitionName(b) ? 50 : 10000;
  }
  return distance;
}

// Index endpoints once rather than searching the entire node array per edge.
export function buildRoutingGraph(mapData, blocked = new Set()) {
  const nodes = new Map((mapData?.nodes || []).map(node => [node.id, node]));
  const adjacency = new Map();
  const order = new Map();
  let rank = 0;
  for (const id of nodes.keys()) {
    order.set(id, rank++);
    if (!blocked.has(id)) adjacency.set(id, []);
  }
  for (const { source_node: source, target_node: target } of mapData?.edges || []) {
    if (!adjacency.has(source) || !adjacency.has(target)) continue;
    const weight = edgeWeight(nodes.get(source), nodes.get(target));
    if (!Number.isFinite(weight)) continue;
    adjacency.get(source).push({ node: target, weight });
    adjacency.get(target).push({ node: source, weight });
  }
  return { nodes, adjacency, order };
}

// Binary min-heap with insertion-order rank as a deterministic tie-breaker,
// matching the previous Set scan when two unvisited nodes have equal cost.
function less(a, b) {
  return a.distance < b.distance || (a.distance === b.distance && a.rank < b.rank);
}

class MinHeap {
  items = [];
  push(item) {
    const items = this.items;
    items.push(item);
    let i = items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(items[i], items[p])) break;
      [items[i], items[p]] = [items[p], items[i]];
      i = p;
    }
  }
  pop() {
    const items = this.items;
    const first = items[0];
    const last = items.pop();
    if (items.length) {
      items[0] = last;
      let i = 0;
      while (true) {
        const left = i * 2 + 1, right = left + 1;
        let smallest = i;
        if (left < items.length && less(items[left], items[smallest])) smallest = left;
        if (right < items.length && less(items[right], items[smallest])) smallest = right;
        if (smallest === i) break;
        [items[i], items[smallest]] = [items[smallest], items[i]];
        i = smallest;
      }
    }
    return first;
  }
  get size() { return this.items.length; }
}

/** Return the minimum-weight path, or [] when an endpoint is unavailable. */
export function shortestPath(graph, start, end) {
  const { adjacency, order } = graph;
  if (!adjacency.has(start) || !adjacency.has(end)) return [];
  if (start === end) return [start];

  const previous = new Map();
  const distances = new Map([[start, 0]]);
  const visited = new Set();
  const queue = new MinHeap();
  queue.push({ node: start, distance: 0, rank: order.get(start) });
  while (queue.size) {
    const { node, distance } = queue.pop();
    if (visited.has(node) || distance !== distances.get(node)) continue;
    if (node === end) {
      const path = [end];
      while (path.at(-1) !== start) path.push(previous.get(path.at(-1)));
      return path.reverse();
    }
    visited.add(node);
    for (const neighbor of adjacency.get(node)) {
      if (visited.has(neighbor.node)) continue;
      const nextDistance = distance + neighbor.weight;
      if (nextDistance < (distances.get(neighbor.node) ?? Infinity)) {
        distances.set(neighbor.node, nextDistance);
        previous.set(neighbor.node, node);
        queue.push({ node: neighbor.node, distance: nextDistance, rank: order.get(neighbor.node) });
      }
    }
  }
  return [];
}

export function floorTransitionBadges(nodes, path) {
  const transitions = {};
  const floorValue = f => String(f).trim() === 'G' ? 0 : parseInt(String(f).trim() || 0);
  let entryNode = null;
  for (let i = 0; i < path.length - 1; i++) {
    const curr = nodes.get(path[i]), next = nodes.get(path[i + 1]);
    if (!curr || !next) continue;
    if (String(curr.floor).trim() !== String(next.floor).trim()) {
      if (!entryNode) entryNode = curr;
      const nextNext = nodes.get(path[i + 2]);
      if (!nextNext || String(nextNext.floor).trim() === String(next.floor).trim()) {
        const direction = floorValue(next.floor) > floorValue(entryNode.floor) ? '⬆ UP' : '⬇ DOWN';
        transitions[entryNode.id] = { type: 'departure', text: `${direction} TO FL ${next.floor}`, targetFloor: String(entryNode.floor).trim(), actionFloor: String(next.floor).trim() };
        transitions[next.id] = { type: 'arrival', text: `ARRIVED FROM FL ${entryNode.floor}`, targetFloor: String(next.floor).trim(), actionFloor: String(entryNode.floor).trim() };
        entryNode = null;
      }
    }
  }
  return transitions;
}
