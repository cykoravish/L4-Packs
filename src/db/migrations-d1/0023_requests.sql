-- Phase 6: asli requests. Login ke saath request, ek member ek vote (request_votes), admin statuses.
-- Live pe requests khali hai (0019 ne seed hataya), phir bhi rows copy hoti hain.

CREATE TABLE requests_new (
  id            INTEGER PRIMARY KEY,
  -- Kaun chahiye: "Toji Fushiguro" (character / moment)
  title         TEXT NOT NULL,
  -- Kis title se: text, kyunki title site pe abhi na bhi ho
  source_name   TEXT NOT NULL DEFAULT '',
  category_id   TEXT REFERENCES categories (id) ON DELETE SET NULL,
  kind          TEXT NOT NULL DEFAULT 'either',
  details       TEXT NOT NULL DEFAULT '',
  -- request_votes ki ginti (list sasti rahe). Wahi batch dono badalta hai
  votes         INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'open',
  -- Premium / server booster ki request queue mein upar (client, 14 Dec)
  priority      INTEGER NOT NULL DEFAULT 0,
  reject_reason TEXT,
  pack_id       INTEGER REFERENCES packs (id) ON DELETE SET NULL,
  user_id       TEXT REFERENCES users (id) ON DELETE SET NULL,
  -- Discord bot (D4) se aayi
  from_discord  INTEGER NOT NULL DEFAULT 0,
  handled_by    TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Kab "done" hui (Just dropped lane sirf haal ki dikhata hai)
  done_at       TEXT,
  CONSTRAINT requests_status_valid   CHECK (status IN ('open', 'in-progress', 'done', 'rejected')),
  CONSTRAINT requests_kind_valid     CHECK (kind IN ('either', 'scenepack', 'clippack')),
  CONSTRAINT requests_votes_positive CHECK (votes >= 0),
  CONSTRAINT requests_priority_bool  CHECK (priority IN (0, 1)),
  CONSTRAINT requests_discord_bool   CHECK (from_discord IN (0, 1))
) STRICT;

INSERT INTO requests_new (id, title, source_name, category_id, details, votes, status, pack_id, created_at, updated_at)
SELECT id, title, source_name, category_id, details, votes, status, pack_id, created_at, updated_at FROM requests;

DROP TABLE requests;
ALTER TABLE requests_new RENAME TO requests;

CREATE INDEX requests_board_idx ON requests (status, priority DESC, votes DESC);
CREATE INDEX requests_user_idx  ON requests (user_id, created_at);

-- Ek member ek request pe ek hi vote (website + Discord dono yahi table)
CREATE TABLE request_votes (
  request_id INTEGER NOT NULL REFERENCES requests (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (request_id, user_id)
) STRICT;

CREATE INDEX request_votes_user_idx ON request_votes (user_id);
