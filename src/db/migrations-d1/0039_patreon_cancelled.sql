-- Patreon pe cancel kiya par paid waqt baaki hai (client, 2 Jan): "next payment" ki jagah "cancelled, access expires on ...".
ALTER TABLE patreon_links ADD COLUMN cancelled INTEGER NOT NULL DEFAULT 0 CHECK (cancelled IN (0, 1));

-- Column se pehle aaya cancel: aakhri webhook "members:pledge:delete" tha aur usi waqt yeh row likhi gayi
UPDATE patreon_links SET cancelled = 1, valid_until = coalesce(next_charge, valid_until)
WHERE active = 1 AND EXISTS (
  SELECT 1 FROM settings WHERE key = 'patreon' AND json_extract(value, '$.hookLast.event') = 'members:pledge:delete'
    AND json_extract(value, '$.hookLast.result') = 'updated'
    AND abs(json_extract(value, '$.hookLast.at') / 1000 - unixepoch(patreon_links.checked_at)) <= 60);
