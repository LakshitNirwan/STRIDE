// Parse the repository's checked-in SQL fixture without loading a database.
// Format is one tuple per line; SQL doubled quotes are decoded. Fail loudly if
// the source format changes rather than silently skipping rows.
import { readFileSync } from 'node:fs';

export function loadSeedFixture() {
  const sql = readFileSync(new URL('../../database_seed.sql', import.meta.url), 'utf8');
  const [nodeSql, edgeSql] = sql.split(/INSERT INTO map_edges\s*\(/);
  if (!edgeSql) throw new Error('Missing map_edges insert');
  const rows = part => part.split(/\r?\n/).filter(line => line.trim().startsWith("('")).map(line => line.trim());
  const parse = line => {
    const values = [...line.matchAll(/'((?:[^']|'')*)'|(-?\d+(?:\.\d+)?)/g)].map(m =>
      m[1] !== undefined ? m[1].replace(/''/g, "'") : Number(m[2]));
    return values;
  };
  const sourceNodeRows = rows(nodeSql);
  const sourceEdgeRows = rows(edgeSql);
  const nodes = new Map(), nodeLines = new Map(), duplicateIds = new Set();
  for (const line of sourceNodeRows) {
    const values = parse(line);
    if (values.length !== 8) throw new Error('Unexpected map node tuple');
    const [id, floor, building, name, type, zone, pos_x, pos_y] = values;
    if (nodes.has(id)) duplicateIds.add(id);
    nodes.set(id, { id, floor, building, name, type, zone, pos_x, pos_y });
    nodeLines.set(id, line.replace(/,\s*$/, ''));
  }
  const edges = sourceEdgeRows.map(line => {
    const values = parse(line);
    if (values.length !== 2) throw new Error('Unexpected map edge tuple');
    const [source_node, target_node] = values;
    if (!nodes.has(source_node) || !nodes.has(target_node)) throw new Error('Dangling seed edge');
    return { source_node, target_node };
  });
  const localSql = [
    'BEGIN;',
    'INSERT INTO public.map_nodes (id, floor, building, name, type, zone, pos_x, pos_y) VALUES',
    [...nodeLines.values()].join(',\n') + ' ON CONFLICT (id) DO NOTHING;',
    'INSERT INTO public.map_edges (source_node, target_node) VALUES',
    sourceEdgeRows.map(line => line.replace(/,\s*$/, '')).join(',\n') + ' ON CONFLICT DO NOTHING;',
    'COMMIT;',
  ].join('\n');
  return { nodes: [...nodes.values()], edges, nodeRowCount: sourceNodeRows.length, duplicateIds: [...duplicateIds], localSql };
}
