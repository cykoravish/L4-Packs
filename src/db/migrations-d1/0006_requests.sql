-- Visitors ki pack requests. Pack ban jaye toh pack_id lag jaata hai.
CREATE TABLE requests (
  id          INTEGER PRIMARY KEY,
  title       TEXT NOT NULL,
  -- User wo title bhi maang sakta hai jo site pe abhi nahi hai, isliye FK nahi, sirf text
  source_name TEXT NOT NULL DEFAULT '',
  category_id TEXT REFERENCES categories (id) ON DELETE SET NULL,
  details     TEXT NOT NULL DEFAULT '',
  -- Abhi simple counter. Ek banda ek hi vote de, yeh login (Discord) aane ke baad request_votes table se
  votes       INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'open',
  -- Pack delete hua toh request ki history bachi rahe, bas link NULL ho jaye
  pack_id     INTEGER REFERENCES packs (id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT requests_status_valid   CHECK (status IN ('open', 'in-progress', 'done', 'rejected')),
  CONSTRAINT requests_votes_positive CHECK (votes >= 0)
) STRICT;

-- Request board: "status X wali requests, sabse zyada votes pehle"
CREATE INDEX requests_board_idx ON requests (status, votes DESC);
