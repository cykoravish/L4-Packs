-- 1. Source credit (client, 30 Dec): kisi aur ka content, uski ijazat se. Kis platform pe mila, asli creator ka naam, link (ho toh).
--    Uploader ka credit alag rehta hai. YouTube Clipper ke youtube_* alag hain, unse yeh kabhi saath nahi aata. NULL = apna content.
--    Sirf nayi columns, purani koi row nahi badalti.
ALTER TABLE packs ADD COLUMN origin_platform TEXT CHECK (origin_platform IS NULL OR origin_platform IN ('instagram', 'discord', 'telegram', 'youtube', 'other'));
ALTER TABLE packs ADD COLUMN origin_creator TEXT CHECK ((origin_creator IS NULL) = (origin_platform IS NULL));
ALTER TABLE packs ADD COLUMN origin_link TEXT CHECK (origin_link IS NULL OR (origin_platform IS NOT NULL AND origin_link LIKE 'https://%'));

-- 2. Delete ho chuki id dobara na mile. Pehle naya pack max(id) + 1 leta tha, toh sabse naya pack hamesha ke liye delete hote hi
--    agla pack usi number pe aata tha aur purane download_events us pe lag jaate the. Ab "delete for good" yahan sabse badi id likhta hai.
CREATE TABLE last_ids (
  item_kind TEXT PRIMARY KEY CHECK (item_kind IN ('pack', 'resource')),
  id        INTEGER NOT NULL CHECK (id >= 0)
) STRICT;
INSERT INTO last_ids (item_kind, id) VALUES
  ('pack',     max(coalesce((SELECT max(id) FROM packs), 0),     coalesce((SELECT max(item_id) FROM download_events WHERE item_kind = 'pack'), 0))),
  ('resource', max(coalesce((SELECT max(id) FROM resources), 0), coalesce((SELECT max(item_id) FROM download_events WHERE item_kind = 'resource'), 0)));

-- Jo downloads us pack / file ke banne se pehle ke hain woh kisi delete ho chuke upload ke hain: ulta number, taaki naye pe na lagein
UPDATE download_events SET item_id = -item_id WHERE item_kind = 'pack'     AND item_id > 0 AND created_at < (SELECT p.created_at FROM packs p WHERE p.id = item_id);
UPDATE download_events SET item_id = -item_id WHERE item_kind = 'resource' AND item_id > 0 AND created_at < (SELECT r.created_at FROM resources r WHERE r.id = item_id);
