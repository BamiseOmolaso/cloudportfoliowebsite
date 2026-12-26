-- An optional Word copy of each CV. It has the PDF's name with .docx, so only its size and date
-- are kept; no date means there is no Word file. Existing CVs are untouched.
ALTER TABLE "cvs" ADD COLUMN "docx_size" INTEGER;
ALTER TABLE "cvs" ADD COLUMN "docx_updated_at" TIMESTAMPTZ;
