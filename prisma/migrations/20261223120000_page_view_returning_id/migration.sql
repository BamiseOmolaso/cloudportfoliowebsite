-- A scrambled form of the visitor cookie, so a later visit by the same browser can be recognised.
-- Only filled in when the visitor chose "Allow analytics"; empty for everyone else and for old rows.
ALTER TABLE "page_views" ADD COLUMN "returning_id" VARCHAR(32);
