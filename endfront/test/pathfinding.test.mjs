import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRoutingGraph, shortestPath, floorTransitionBadges, edgeWeight } from '../src/utils/pathfinding.js';
import { loadSeedFixture } from '../scripts/seed-fixture.mjs';
import { baselinePath, makeWorkload } from '../scripts/routing-baseline.mjs';

const n = (id, pos_x, pos_y, floor = 'G', name = id) => ({ id, pos_x, pos_y, floor, name });
const edge = (source_node, target_node) => ({ source_node, target_node });
const graph = {
  nodes: [n('A', 0, 0), n('B', 2, 0), n('C', 0, 10), n('D', 4, 0), n('E', 100, 100)],
  edges: [edge('A','B'), edge('B','D'), edge('A','C'), edge('C','D')],
};

test('chooses weighted shortest route, not arbitrary hop count', () => {
  assert.deepEqual(shortestPath(buildRoutingGraph(graph), 'A','D'), ['A','B','D']);
});
test('closures exclude blocked vertices and reroute', () => {
  assert.deepEqual(shortestPath(buildRoutingGraph(graph, new Set(['B'])), 'A','D'), ['A','C','D']);
  assert.deepEqual(shortestPath(buildRoutingGraph(graph, new Set(['B','C'])), 'A','D'), []);
});
test('unknown, blocked, or disconnected endpoints return no path', () => {
  assert.deepEqual(shortestPath(buildRoutingGraph(graph, new Set(['A'])), 'A','D'), []);
  assert.deepEqual(shortestPath(buildRoutingGraph(graph, new Set(['D'])), 'A','D'), []);
  for (const end of ['missing','E',null]) assert.deepEqual(shortestPath(buildRoutingGraph(graph), 'A',end), []);
});
test('same unblocked endpoint returns a one-node route', () => {
  assert.deepEqual(shortestPath(buildRoutingGraph(graph), 'A','A'), ['A']);
});
test('undirected edges and dangling edges are safe', () => {
  const map = { ...graph, edges: [...graph.edges, edge('D','missing')] };
  assert.deepEqual(shortestPath(buildRoutingGraph(map), 'D','A'), ['D','B','A']);
});
test('tie-breaking follows original node insertion ordering', () => {
  const map = { nodes:[n('A',0,0),n('C',1,-1),n('B',1,1),n('D',2,0)], edges:[edge('A','B'),edge('A','C'),edge('B','D'),edge('C','D')] };
  assert.deepEqual(shortestPath(buildRoutingGraph(map),'A','D'), ['A','C','D']);
});
test('floor transition penalties prefer recognized elevator/stair/lobby nodes', () => {
  const a = n('A',0,0,'G'), b = n('B',0,0,'1'), lift = n('L',0,0,'G','Main Elevator');
  assert.equal(edgeWeight(a,b),10000);
  assert.equal(edgeWeight(lift,b),50);
});
test('multi-floor routing produces departure and arrival badges', () => {
  const map = { nodes:[n('A',0,0,'G','Lobby'),n('B',0,0,'1','Lobby'),n('C',1,0,'1')], edges:[edge('A','B'),edge('B','C')] };
  const indexed = buildRoutingGraph(map);
  const path = shortestPath(indexed,'A','C');
  assert.deepEqual(path,['A','B','C']);
  assert.deepEqual(floorTransitionBadges(indexed.nodes,path), {
    A:{type:'departure',text:'⬆ UP TO FL 1',targetFloor:'G',actionFloor:'1'},
    B:{type:'arrival',text:'ARRIVED FROM FL G',targetFloor:'1',actionFloor:'G'}
  });
});
test('seed fixture counts and duplicate ID handling are explicit', () => {
  const fixture = loadSeedFixture();
  assert.equal(fixture.nodeRowCount,385);
  assert.equal(fixture.nodes.length,381);
  assert.equal(fixture.duplicateIds.length,4);
  assert.equal(fixture.edges.length,687);
  assert.equal(new Set(fixture.edges.map(e => JSON.stringify(e))).size,687);
  assert.equal(new Set(fixture.nodes.map(n => n.building)).size,4);
});
test('optimized routes match independent baseline on 256 seeded queries', () => {
  const workload = makeWorkload(loadSeedFixture());
  assert.equal(workload.length,256);
  for (const { map,start,end,blocked } of workload) {
    assert.deepEqual(shortestPath(buildRoutingGraph(map,blocked),start,end),baselinePath(map,start,end,blocked),map.building);
  }
});
