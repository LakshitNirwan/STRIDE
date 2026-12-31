import { loadSeedFixture } from './seed-fixture.mjs';
const fixture = loadSeedFixture();
console.error(`Local demo fixture only: ${fixture.nodeRowCount} node rows, ${fixture.nodes.length} distinct IDs, ${fixture.edges.length} edge records. ${fixture.duplicateIds.length} duplicate IDs normalized using last row per ID. Do not apply to the deployed database.`);
console.log(fixture.localSql);
