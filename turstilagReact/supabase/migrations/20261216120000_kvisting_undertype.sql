-- New stiforbedring subtype: kvisting, a stretch where branches and scrub are cleared away.
-- Only widens the CHECK, so it works with the site already in production. No rows are changed.
-- To undo: give rows with subtype 'kvisting' another one, then put the old CHECK back.
ALTER TABLE public.other_points DROP CONSTRAINT other_points_subtype_chk;
ALTER TABLE public.other_points ADD CONSTRAINT other_points_subtype_chk CHECK (
  subtype IS NULL
  OR (kind = 'stiforbedring' AND subtype IN ('bru', 'klopp', 'trapp', 'kjetting', 'naturstein', 'stikkror', 'grus', 'treflis', 'steinstov', 'kvisting'))
  OR (kind = 'benk' AND subtype IN ('kvilebenk', 'bordbenk', 'enkel'))
  OR (kind = 'gjerdeklyver' AND subtype IN ('turstitrapp', 'turstiport', 'hundeluke', 'ombygd'))
);
