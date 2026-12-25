-- Phase 8: L4 Premium (Patreon) + account delete.
--
-- 1. patreon_links: website account ↔ Patreon account ("Connect Patreon"). Ek Patreon sirf ek website account se.
--    Member ke Patreon tokens save NAHI hote: connect ke baad sab kuch client ke page ke token se padha jaata hai.
CREATE TABLE patreon_links (
  user_id         TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  patreon_user_id TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL DEFAULT '',
  -- Client ke page pe membership ki id. NULL = abhi member nahi (join kare toh webhook bhar deta hai)
  member_id       TEXT,
  -- Patreon ka patron_status: active_patron / declined_patron / former_patron, '' = member nahi ya gift
  status          TEXT NOT NULL DEFAULT '',
  -- Jin tiers ka access abhi hai (Patreon tier ids, JSON) + dikhane ke liye pehle ka naam
  tier_ids        TEXT NOT NULL DEFAULT '[]',
  tier            TEXT NOT NULL DEFAULT '',
  -- 1 = admin ke chune Premium tiers mein se koi hai aur payment declined nahi
  active          INTEGER NOT NULL DEFAULT 0,
  -- Agla charge (UTC). valid_until = iske baad bhi naya jawab na mile toh Premium khud band
  next_charge     TEXT,
  valid_until     TEXT,
  -- Cron kab dobara pooche. NULL = zarurat nahi (Premium nahi hai, webhook bata dega)
  next_check      TEXT,
  checked_at      TEXT,
  created_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT patreon_links_active_bool CHECK (active IN (0, 1)),
  CONSTRAINT patreon_links_tiers_json  CHECK (json_valid(tier_ids) AND json_type(tier_ids) = 'array')
) STRICT;

CREATE INDEX patreon_links_member_idx ON patreon_links (member_id);
CREATE INDEX patreon_links_check_idx ON patreon_links (next_check) WHERE next_check IS NOT NULL;

-- 2. premium_grants: owner ne haath se diya Premium (gift, ya payment ki dikkat). until NULL = jab tak hataya na jaye
CREATE TABLE premium_grants (
  user_id    TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  until      TEXT,
  note       TEXT NOT NULL DEFAULT '',
  granted_by TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

-- 3. "Delete my account": is waqt ke baad raat ka cron account hata deta hai. Beech mein login = cancel.
ALTER TABLE users ADD COLUMN delete_after TEXT;
CREATE INDEX users_delete_idx ON users (delete_after) WHERE delete_after IS NOT NULL;
