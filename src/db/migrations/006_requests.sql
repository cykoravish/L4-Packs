-- Visitors ki pack requests. Pack ban jaye toh pack_id lag jaata hai.
CREATE TABLE requests (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title       text NOT NULL,
  -- User wo title bhi maang sakta hai jo site pe abhi nahi hai, isliye FK nahi, sirf text
  source_name text NOT NULL DEFAULT '',
  category_id text REFERENCES categories (id) ON DELETE SET NULL,
  details     text NOT NULL DEFAULT '',
  -- Abhi simple counter. Ek banda ek hi vote de, yeh Phase C/E mein (request_votes table)
  votes       integer NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'open',
  -- Pack delete hua toh request ki history bachi rahe, bas link NULL ho jaye
  pack_id     bigint REFERENCES packs (id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT requests_status_valid CHECK (status IN ('open', 'in-progress', 'done', 'rejected')),
  CONSTRAINT requests_votes_positive CHECK (votes >= 0)
);

-- Request board: "status X wali requests, sabse zyada votes pehle"
CREATE INDEX requests_board_idx ON requests (status, votes DESC);
