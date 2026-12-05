-- CreateTable: CVs listed on /cv (the PDFs live in object storage under cv/).
CREATE TABLE "cvs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "key" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "size" INTEGER,
    "visible" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "file_updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cvs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cvs_key_key" ON "cvs"("key");
CREATE INDEX "cvs_position_idx" ON "cvs"("position");

-- The two CVs already in storage, so the site keeps showing them.
INSERT INTO "cvs" ("id", "name", "summary", "tags", "key", "url", "visible", "position", "file_updated_at")
VALUES
  ('cv-devops', 'DevOps and cloud',
   'Infrastructure as code, Kubernetes and CI/CD, built, run in production and written down.',
   ARRAY['Terraform', 'Kubernetes', 'AWS', 'Argo CD'],
   'cv/Oluwabamise_Omolaso_DevOps_CV.pdf',
   'https://media.oluwabamiseomolaso.com.ng/cv/Oluwabamise_Omolaso_DevOps_CV.pdf',
   true, 0, '2026-10-30T00:00:00Z'),
  ('cv-data', 'Data and analytics',
   'Dashboards, forecasting and machine-learning models that turn raw data into decisions.',
   ARRAY['Python', 'SQL', 'Power BI', 'Streamlit'],
   'cv/Oluwabamise_Omolaso_Data_and_Analytics_CV.pdf',
   'https://media.oluwabamiseomolaso.com.ng/cv/Oluwabamise_Omolaso_Data_and_Analytics_CV.pdf',
   true, 1, '2026-10-30T00:00:00Z')
ON CONFLICT ("key") DO NOTHING;
