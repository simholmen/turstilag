-- Drop the old map_features table. Its data was copied into hubs/gjerdeklyvere/other_points
-- by the initial migration, and nothing uses it anymore. It was renamed by hand in production
-- and never existed in the migrations, so IF EXISTS keeps this a no-op locally.
-- Backup of its 2 rows: backups/DEPRICATEDmap_features-before-drop-2026-11-25.json
DROP TABLE IF EXISTS public."DEPRICATEDmap_features";
