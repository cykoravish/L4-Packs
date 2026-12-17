-- Creator applications (Phase 3, client spec §3). Site ka /creators/apply form yahan likhta hai; baad mein
-- Discord bot ka "Apply" bhi (from_discord = 1). Owner /admin/applications mein approve / reject karta hai.
-- Ek application = ek main type (client: "a single primary contribution type per application").
CREATE TABLE creator_applications (
  id           INTEGER PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Kya banata hai. Packs = scenepacks + clip packs (dono ek hi permission)
  kind         TEXT NOT NULL,
  -- Sirf packs ke liye: category ids ki JSON list, baaki ke liye '[]'
  categories   TEXT NOT NULL DEFAULT '[]',
  -- Kahan post karta hai: 1-3 links, JSON list
  links        TEXT NOT NULL DEFAULT '[]',
  -- Ek sample (Mega / Drive / YouTube link)
  sample       TEXT NOT NULL,
  pace         TEXT NOT NULL,
  about        TEXT NOT NULL DEFAULT '',
  from_discord INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending',
  -- Reject ki wajah, applicant ko dikhti hai
  reason       TEXT,
  -- Approve pe kya permissions di (JSON list), history ke liye
  granted      TEXT,
  decided_by   TEXT REFERENCES users (id) ON DELETE SET NULL,
  decided_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT applications_kind_valid   CHECK (kind IN ('packs', 'music', 'sfx', 'voice-line', 'picture', 'tutorial')),
  CONSTRAINT applications_pace_valid   CHECK (pace IN ('weekly', 'monthly', 'sometimes')),
  CONSTRAINT applications_status_valid CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT applications_discord_bool CHECK (from_discord IN (0, 1)),
  CONSTRAINT applications_reason       CHECK (status <> 'rejected' OR reason IS NOT NULL)
) STRICT;

-- Ek user ki ek hi waiting application (do baar bhejne ki race bhi yahin rukti hai)
CREATE UNIQUE INDEX applications_one_pending ON creator_applications (user_id) WHERE status = 'pending';
CREATE INDEX applications_status_idx ON creator_applications (status, id DESC);
CREATE INDEX applications_user_idx ON creator_applications (user_id, id DESC);
