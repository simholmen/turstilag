-- Fase A: a teig can have a name of its own (e.g. "Heiane"), shown before the eiendom's name, which
-- is often a person's. The number stays for teiger without a name.

ALTER TABLE public.parcels ADD COLUMN IF NOT EXISTS name text;

CREATE OR REPLACE VIEW public.parcels_geojson WITH (security_invoker = true) AS
SELECT
  p.id::text AS id,
  p.owner_id::text AS owner_id,
  p.teig,
  ST_Area(p.geom::geography) / 1000 AS daa,
  ST_AsGeoJSON(p.geom)::json AS geometry,
  p.name
FROM public.parcels p;
