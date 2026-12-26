-- CreateTable: what each save in Admin > Pages and Site focus replaced, so it can be put back.
CREATE TABLE "site_content_history" (
    "id" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_content_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "site_content_history_created_at_idx" ON "site_content_history"("created_at");
