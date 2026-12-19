-- Client (18 Dec): "shared network rule flags suspicious activity instead of automatically rejecting it".
-- Ek network se ek upload pe IP_LIMIT se zyada accounts → download seedha invalid nahi, "flagged": owner dekh ke tay kare.
-- Flagged row: valid = 0, reason = 'ip-limit', flagged = 1 (purana CHECK (valid = 1) = (reason IS NULL) wahi rehta hai).
-- Owner "count" kare → valid = 1, reason NULL; "don't count" → reason 'ip-limit' hi rehta hai. Dono mein flagged = 0.
ALTER TABLE download_events ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0 CHECK (flagged IN (0, 1));
ALTER TABLE download_events ADD COLUMN reviewed_by TEXT REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE download_events ADD COLUMN reviewed_at TEXT;

-- Repeat + network ki ginti mein flagged bhi aate hain (warna flag wala banda dobara download karke valid ho jaata)
DROP INDEX download_events_user_idx;
DROP INDEX download_events_ip_idx;
CREATE INDEX download_events_user_idx ON download_events (item_kind, item_id, user_id) WHERE valid = 1 OR flagged = 1;
CREATE INDEX download_events_ip_idx   ON download_events (item_kind, item_id, ip_hash, created_at) WHERE valid = 1 OR flagged = 1;
-- Owner ki review list (chhoti hi rehti hai)
CREATE INDEX download_events_flagged_idx ON download_events (item_kind, item_id, ip_hash, day) WHERE flagged = 1;
