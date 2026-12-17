-- Stinettverk: the colours now tell whether there can be cattle on the path, not who marked it:
--   rod    cattle may be there in the grazing season
--   bla    no cattle
--   lilla  cattle grazing, not recommended in the grazing season (replaces morkebla)
--   gra    not a marked path
--
-- morkebla stays allowed until the new site is out everywhere; a later migration can drop it.
ALTER TABLE public.trail_network_segments DROP CONSTRAINT trail_network_segments_color_check;
ALTER TABLE public.trail_network_segments ADD CONSTRAINT trail_network_segments_color_check
  CHECK (color IN ('rod', 'bla', 'lilla', 'gra', 'morkebla'));

-- Red used to mean "red marked path", which says nothing about cattle. Those start out blue like the
-- rest, and the turlag goes over them by hand.
UPDATE public.trail_network_segments SET color = 'lilla' WHERE color = 'morkebla';
UPDATE public.trail_network_segments SET color = 'bla' WHERE color = 'rod';

-- Join stretches that now look the same
DO $$
DECLARE
  n record;
  src record;
BEGIN
  FOR n IN SELECT id, geom FROM public.trail_networks WHERE geom IS NOT NULL LOOP
    SELECT * INTO src FROM public.network_sources(n.id);
    PERFORM public.network_store(n.id, n.geom, src.geoms, src.colors, src.kinds);
  END LOOP;
END $$;
