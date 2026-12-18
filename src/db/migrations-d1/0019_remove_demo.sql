-- Phase 4: public site ab D1 se chalti hai, isliye seed wala demo content hatao.
-- Demo ki pehchaan: uploaded_by NULL (admin se aaye har asli upload me uploader hota hai).
-- Downloads, views, clips: ON DELETE CASCADE se apne aap chale jaate hain.
DELETE FROM packs WHERE uploaded_by IS NULL;
DELETE FROM resources WHERE uploaded_by IS NULL;

-- Seed ki 10 bani-banayi requests (request form abhi sirf browser demo hai, asli koi nahi)
DELETE FROM requests WHERE created_at < '2026-12-05';

-- Seed titles ke description me mock pack count likha tha ("133 packs of …").
-- Khali karne par page live numbers se apna line banata hai. Titles + characters rehte hain,
-- taaki uploads unhi pe ho sakein (bina packs ke site pe dikhte nahi).
UPDATE sources SET description = ''
WHERE created_by IS NULL AND description LIKE '% — cut clean and ready to edit.';
