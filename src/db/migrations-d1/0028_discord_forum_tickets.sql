-- Discord: requests forum + support tickets (client, 21 Dec: "request forums with relevant tags", "support ticket system
-- with different options").

-- Har request ka forum post (#requests forum). FK jaan-boojh ke nahi: request delete ho toh row bachti hai, bot uska
-- post bhi hata deta hai (cron), phir row.
-- synced = "<status>:<votes>:<priority>" jo Discord pe dikh raha hai. Request se alag ho toh bot post update karta hai.
CREATE TABLE discord_request_posts (
  request_id INTEGER PRIMARY KEY,
  thread_id  TEXT,
  synced     TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'posting' CHECK (status IN ('posting', 'posted', 'failed')),
  attempts   INTEGER NOT NULL DEFAULT 0,
  error      TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE INDEX discord_request_posts_thread ON discord_request_posts (thread_id);

-- Support tickets: har ticket ek private channel (Tickets category). Band hone pe transcript R2 (FILES) mein,
-- channel delete. Website account zaroori nahi (login ki dikkat wale bhi ticket khol sakein).
CREATE TABLE tickets (
  id              INTEGER PRIMARY KEY,
  discord_user_id TEXT NOT NULL CHECK (discord_user_id <> ''),
  discord_name    TEXT NOT NULL DEFAULT '',
  user_id         TEXT REFERENCES users (id) ON DELETE SET NULL,
  topic           TEXT NOT NULL,
  subject         TEXT NOT NULL,
  details         TEXT NOT NULL DEFAULT '',
  link            TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  channel_id      TEXT,
  claimed_by      TEXT NOT NULL DEFAULT '',
  closed_by       TEXT NOT NULL DEFAULT '',
  -- R2 FILES key: tickets/<id>.json
  transcript_key  TEXT,
  messages        INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at       TEXT
) STRICT;

-- Ek member ka ek hi khula ticket (do click ek saath bhi)
CREATE UNIQUE INDEX tickets_one_open ON tickets (discord_user_id) WHERE status = 'open';
CREATE INDEX tickets_status ON tickets (status, id DESC);
