-- Discord: review fixes + client ka 23 Dec round (Batch A).
--
-- 1. Request post kis forum mein bana (#requests ya #priority-requests). Tags usi forum ke lagte hain: priority baad mein
--    badle, ya layout 2 ka booster post #requests mein ho, toh dusre forum ke tags Discord 400 deta tha.
--    NULL = purana post: bot ek baar thread padh ke bhar deta hai.
ALTER TABLE discord_request_posts ADD COLUMN forum_id TEXT;

-- 2. Moderator applications (client, 23 Dec: "separate creator and moderator application options in the apply channel").
--    Same table, kind 'moderator'. Moderator ke jawab (timezone, experience, kyun) `answers` JSON mein; pace mein 'daily'
--    bhi. Approve = staff role + "Discord moderation" permission. CHECK badalna = table dobara banana (SQLite).
CREATE TABLE creator_applications_new (
  id           INTEGER PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  categories   TEXT NOT NULL DEFAULT '[]',
  links        TEXT NOT NULL DEFAULT '[]',
  -- Moderator application mein khaali
  sample       TEXT NOT NULL DEFAULT '',
  pace         TEXT NOT NULL,
  about        TEXT NOT NULL DEFAULT '',
  -- Moderator: { timezone, experience, why }
  answers      TEXT NOT NULL DEFAULT '{}',
  from_discord INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending',
  reason       TEXT,
  granted      TEXT,
  decided_by   TEXT REFERENCES users (id) ON DELETE SET NULL,
  decided_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT applications_kind_valid   CHECK (kind IN ('packs', 'music', 'sfx', 'voice-line', 'picture', 'tutorial', 'moderator')),
  CONSTRAINT applications_pace_valid   CHECK (pace IN ('daily', 'weekly', 'monthly', 'sometimes')),
  CONSTRAINT applications_status_valid CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT applications_discord_bool CHECK (from_discord IN (0, 1)),
  CONSTRAINT applications_reason       CHECK (status <> 'rejected' OR reason IS NOT NULL)
) STRICT;

INSERT INTO creator_applications_new (id, user_id, kind, categories, links, sample, pace, about, from_discord, status, reason, granted, decided_by, decided_at, created_at)
  SELECT id, user_id, kind, categories, links, sample, pace, about, from_discord, status, reason, granted, decided_by, decided_at, created_at FROM creator_applications;
DROP TABLE creator_applications;
ALTER TABLE creator_applications_new RENAME TO creator_applications;

CREATE UNIQUE INDEX applications_one_pending ON creator_applications (user_id) WHERE status = 'pending';
CREATE INDEX applications_status_idx ON creator_applications (status, id DESC);
CREATE INDEX applications_user_idx ON creator_applications (user_id, id DESC);

-- 3. Suggestions (client: "a simple suggestion form with voting"). #suggestions forum mein ek post, Up / Down buttons.
--    Discord member ki id (website account zaroori nahi). Ek member ka ek vote (badal sakta hai).
CREATE TABLE discord_suggestions (
  id          INTEGER PRIMARY KEY,
  guild_id    TEXT NOT NULL,
  author_id   TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  title       TEXT NOT NULL,
  details     TEXT NOT NULL DEFAULT '',
  up          INTEGER NOT NULL DEFAULT 0,
  down        INTEGER NOT NULL DEFAULT 0,
  thread_id   TEXT,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX discord_suggestions_author ON discord_suggestions (author_id, created_at);

CREATE TABLE discord_suggestion_votes (
  suggestion_id INTEGER NOT NULL REFERENCES discord_suggestions (id) ON DELETE CASCADE,
  member_id     TEXT NOT NULL,
  vote          INTEGER NOT NULL CHECK (vote IN (-1, 1)),
  PRIMARY KEY (suggestion_id, member_id)
) STRICT;

-- 4. #new-audios (client: "automatic notifications for new music uploads"). Ek row per track: ek run ke saare naye tracks
--    ek hi message mein (50 files ek saath upload hon toh bhi ek post).
CREATE TABLE discord_audio_posts (
  resource_id INTEGER PRIMARY KEY REFERENCES resources (id) ON DELETE CASCADE,
  -- skipped = switch on hone se pehle ka track
  status      TEXT NOT NULL,
  message_id  TEXT,
  attempts    INTEGER NOT NULL DEFAULT 0,
  error       TEXT,
  updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT discord_audio_posts_status_valid CHECK (status IN ('skipped', 'posting', 'posted', 'failed'))
) STRICT;
