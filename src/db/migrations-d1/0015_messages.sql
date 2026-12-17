-- Contact page ka form (client, 17 Dec). Har message yahan save hota hai, email uske baad jaata hai:
-- email fail ho tab bhi message admin panel mein milta hai.
CREATE TABLE messages (
  id          INTEGER PRIMARY KEY,
  topic       TEXT NOT NULL,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  message     TEXT NOT NULL,
  -- IP ka hash, sirf spam rokne ke liye. Ek din baad NULL ho jaata hai (queries/messages.ts)
  sender_hash TEXT,
  status      TEXT NOT NULL DEFAULT 'new',
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT messages_topic_valid  CHECK (topic IN ('support', 'payment', 'business', 'partnership', 'creator', 'other')),
  CONSTRAINT messages_status_valid CHECK (status IN ('new', 'done'))
) STRICT;

CREATE INDEX messages_status_idx ON messages (status, id DESC);
CREATE INDEX messages_sender_idx ON messages (sender_hash, created_at);
CREATE INDEX messages_created_idx ON messages (created_at);
