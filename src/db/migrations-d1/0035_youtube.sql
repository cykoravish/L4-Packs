-- YouTube Clipper (client, 29 Dec): pack kis YouTube video se bana. Video hum YouTube se nahi lete, creator original file deta hai;
-- yahan sirf link, naam aur channel ka credit. NULL = YouTube se nahi. Sirf nayi columns, purani koi row nahi badalti.
ALTER TABLE packs ADD COLUMN youtube_id TEXT CHECK (youtube_id IS NULL OR length(youtube_id) = 11);
ALTER TABLE packs ADD COLUMN youtube_title TEXT;
ALTER TABLE packs ADD COLUMN youtube_channel TEXT;
ALTER TABLE packs ADD COLUMN youtube_channel_url TEXT;
