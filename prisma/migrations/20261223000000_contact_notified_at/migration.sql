-- When the owner was emailed about a contact message. Empty means the email has not gone out.
-- Existing rows: whether their email went out was never recorded, so they are treated as sent
-- (every one of them is in Admin > Messages).
ALTER TABLE "contact_messages" ADD COLUMN "notified_at" TIMESTAMPTZ;

UPDATE "contact_messages" SET "notified_at" = "created_at";
