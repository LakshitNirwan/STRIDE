-- Bootstrap an EMPTY local development database only. Not a production migration.
CREATE TABLE IF NOT EXISTS public.map_nodes (
  id TEXT PRIMARY KEY,
  floor TEXT NOT NULL,
  building TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT,
  zone TEXT,
  pos_x DOUBLE PRECISION NOT NULL,
  pos_y DOUBLE PRECISION NOT NULL
);
CREATE TABLE IF NOT EXISTS public.map_edges (
  id BIGSERIAL PRIMARY KEY,
  source_node TEXT NOT NULL REFERENCES public.map_nodes(id),
  target_node TEXT NOT NULL REFERENCES public.map_nodes(id),
  UNIQUE (source_node, target_node)
);
CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  reg_no TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_map_nodes_building ON public.map_nodes (building);
CREATE INDEX IF NOT EXISTS idx_map_edges_source ON public.map_edges (source_node);
