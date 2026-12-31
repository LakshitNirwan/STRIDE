import assert from 'node:assert/strict';
import os from 'node:os';
import { performance } from 'node:perf_hooks';
import { buildRoutingGraph, shortestPath } from '../src/utils/pathfinding.js';
import { loadSeedFixture } from './seed-fixture.mjs';
import { baselinePath, makeWorkload } from './routing-baseline.mjs';

const fixture = loadSeedFixture();
const workload = makeWorkload(fixture);
const oldRoute = x => baselinePath(x.map, x.start, x.end, x.blocked);
const newRoute = x => shortestPath(buildRoutingGraph(x.map, x.blocked), x.start, x.end);
for (const item of workload) assert.deepEqual(newRoute(item), oldRoute(item));
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
function round(fn) {
  const begin = performance.now();
  for (const item of workload) fn(item);
  return performance.now() - begin;
}
for (let i = 0; i < 3; i++) { round(oldRoute); round(newRoute); }
const before = [], after = [];
for (let i = 0; i < 9; i++) {
  // Alternate order to reduce simple warm-up/order bias.
  if (i % 2) { after.push(round(newRoute)); before.push(round(oldRoute)); }
  else { before.push(round(oldRoute)); after.push(round(newRoute)); }
}
const oldMs = median(before), newMs = median(after);
console.log(JSON.stringify({
  runtime: process.version, platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model,
  seedNodeRows: fixture.nodeRowCount, uniqueNodeIds: fixture.nodes.length, edgeRecords: fixture.edges.length,
  duplicateIds: fixture.duplicateIds.length, workload: workload.length,
  warmups: 3, measuredRounds: 9, exactPathMatches: workload.length,
  baselineMedianMsPerWorkload: Number(oldMs.toFixed(3)),
  indexedHeapMedianMsPerWorkload: Number(newMs.toFixed(3)),
  baselineMedianMsPerQuery: Number((oldMs / workload.length).toFixed(3)),
  indexedHeapMedianMsPerQuery: Number((newMs / workload.length).toFixed(3)),
  speedup: Number((oldMs / newMs).toFixed(2)),
  scope: 'Graph construction + route computation only. No browser rendering, network or live database.'
}, null, 2));
