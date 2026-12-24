---
name: database-change
description: Steps for changing the database safely. Use before editing prisma/schema.prisma, adding a table, column or index, renaming or removing one, or writing a migration.
---

# Database change

Read section 12 of `docs/DESIGN-GUIDE.md` first. A release runs new migrations on the live
database **before** the new website starts, and migrations only go forward: undoing a
release brings back the old website, not the old tables.

So every change must work with **both** the old and the new version of the website.

## 1. Decide: how many releases

| Change | How |
|---|---|
| New table, new optional column, new column with a default, new index | One release |
| New required column on a table with rows | Add it with a default, or add it, backfill it and then require it, in the same migration. Check the old website can still insert rows |
| Rename only in the code | One release, no migration: `@map` (or `@@map` for a table) in `schema.prisma`. Prefer this |
| Rename a column or table in the database | Three releases: add the new one and write both, then stop using the old one, then remove it. Worked example: `docs/infra/17-safe-releases.md` |
| Remove a column or table | Two releases: stop using it, release, then remove it in a later change |
| Change a column's type | Three releases, like a rename |

For a change in several releases, tell the owner, do only the first step now and note the
other steps in `docs/infra/TODO.md`. Each step must be live on `main` before the next one is
merged into `staging`.

CI runs `node scripts/check-migrations.js` and fails on a removal, a rename, a type change or a
newly required column. Only when the live version truly does not need it, add
`-- old-version-ok: <reason>` just above that statement.

## 2. Write it

1. Change `prisma/schema.prisma`, then run `npx prisma generate`.
2. Create a **new** folder `prisma/migrations/YYYYMMDDHHMMSS_what_it_does/` with a
   `migration.sql` in plain SQL. Never edit a migration that is already on `staging` or `main`.
3. Backfill existing rows in the same migration.
4. Seeds only insert missing rows (`ON CONFLICT ... DO NOTHING`).

## 3. Prove it on the local database

Always give the local address on the command, so no other database can be touched:

```bash
npm run docker:up
```

If that fails because port 5432 is taken, another project's database is using it. Stop and
ask the owner; do not run the commands below against it.

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/portfolio?schema=public" npx prisma migrate deploy
```

Check that the database now matches the schema (exit code 0 means no difference):

```bash
npx prisma migrate diff --from-url "postgresql://postgres:postgres@localhost:5432/portfolio?schema=public" --to-schema-datamodel prisma/schema.prisma --exit-code
```

Then run `npm run type-check` and `npm test`.

## 4. Before the pull request

- Say in the description what the migration does and whether the old website still works
  with it.
- If it removes or changes existing data, say so plainly and ask the owner first. A backup
  and restore are described in `docs/infra/07-postgres.md`.
- Ask the owner before opening or merging a pull request.
