-- Discord D2: website ↔ Discord server.
-- 1. discord_members: har member ke Discord roles ki sync ki halat (queue bhi yahi hai).
--    Role / permission / ban badle → row 'pending', phir bot roles theek karta hai. Fail → thodi der baad dobara (cron).
-- 2. discord_announcements: kaunse titles #new-sources mein ja chuke. Har title ek hi baar (source_id PRIMARY KEY).

CREATE TABLE discord_members (
  user_id    TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  -- pending = karna hai, done = roles theek hain, failed = 5 baar fail (admin "Retry"), away = server mein nahi hai
  sync       TEXT NOT NULL DEFAULT 'pending',
  attempts   INTEGER NOT NULL DEFAULT 0,
  error      TEXT,
  -- Agli koshish kab (UTC, CURRENT_TIMESTAMP format)
  next_try   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Aakhri baar jo hamare roles diye (role keys, JSON): admin page dikhata hai
  roles      TEXT NOT NULL DEFAULT '[]',
  -- Website ne server mein kab joda (login pe auto-join)
  joined_at  TEXT,
  synced_at  TEXT,
  -- Jo run abhi ise sync kar raha hai (random). Beech mein role badla (row dobara pending) toh purana run apna result nahi likhta
  claim      TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT discord_members_sync_valid CHECK (sync IN ('pending', 'done', 'failed', 'away')),
  CONSTRAINT discord_members_roles_json CHECK (json_valid(roles) AND json_type(roles) = 'array')
) STRICT;

CREATE INDEX discord_members_queue_idx ON discord_members (next_try) WHERE sync = 'pending';

CREATE TABLE discord_announcements (
  source_id  INTEGER PRIMARY KEY REFERENCES sources (id) ON DELETE CASCADE,
  -- skipped = announcements chalu hone se pehle ka title (kabhi post nahi hota), posting = abhi bhej rahe
  status     TEXT NOT NULL,
  message_id TEXT,
  attempts   INTEGER NOT NULL DEFAULT 0,
  error      TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT discord_announcements_status_valid CHECK (status IN ('skipped', 'posting', 'posted', 'failed'))
) STRICT;

CREATE INDEX discord_announcements_recent_idx ON discord_announcements (updated_at) WHERE status <> 'skipped';
