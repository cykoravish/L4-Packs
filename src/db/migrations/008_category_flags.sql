-- Categories mein 3 naye columns. Table pehle se bani hai, isliye CREATE nahi, ALTER.
-- DEFAULT ki wajah se purani rows ko bhi value mil jaati hai, NOT NULL nahi tootta.
ALTER TABLE categories
  -- Packs kis cheez se group hote hain: "Characters", ya asli logon ke liye "Roles" / "Moments"
  ADD COLUMN group_label text NOT NULL DEFAULT 'Characters',
  -- Asli log (streamers, actors …): cards pe release year nahi dikhta
  ADD COLUMN people boolean NOT NULL DEFAULT false,
  -- Wide backdrop nahi hai (manga, log): blurred poster use hota hai
  ADD COLUMN ambient boolean NOT NULL DEFAULT false;
