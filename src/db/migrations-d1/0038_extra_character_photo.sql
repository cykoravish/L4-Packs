-- Upload form mein TMDB / AniList se chune characters photo ke saath aate hain (client, 1 Jan). Main character ki photo
-- packs.new_character_image mein thi; "Add another character" wale ki yahan, approve hone pe characters.image_url banti hai.
ALTER TABLE pack_characters ADD COLUMN new_character_image TEXT;
