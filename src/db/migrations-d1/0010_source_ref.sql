-- Bahar ki ID: "tmdb:movie:155", "anilist:101348", "steam:1145350". Haath se bana source = NULL.
-- UNIQUE: wahi title dobara import na ho. (NULL kitne bhi ho sakte hain.)
ALTER TABLE sources ADD COLUMN external_ref TEXT;
CREATE UNIQUE INDEX sources_external_ref_unique ON sources (external_ref);
