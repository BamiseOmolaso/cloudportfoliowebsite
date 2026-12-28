# 17 · Safe releases: deployment styles and staged migrations

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

**Code to review** (click to open the real files):

- How the website is replaced: [30-deployment.yaml](../../infra/charts/portfolio/templates/30-deployment.yaml)
- What changes the database: [20-migrate-job.yaml](../../infra/charts/portfolio/templates/20-migrate-job.yaml)
- The automatic check: [check-migrations.js](../../scripts/check-migrations.js), run by [ci.yml](../../.github/workflows/ci.yml)

**After this page you can explain:** how a new version replaces the old one, why a database change can
break the old version, how to rename a column without breaking anything, and how phone apps differ.

## The words

| Word | In everyday words |
|---|---|
| **Deployment style** | How visitors are moved from the old version to the new one |
| **Migration** | A file of SQL that changes the database tables |
| **Rollback** | Going back to the version before |
| **Expand and contract** | Add the new thing first, remove the old thing in a later release. Also called a staged migration |
| **Backfill** | Copy existing data into a new column |
| **Continuous delivery** | Every change is made ready by itself, and a person decides when it goes live |

## Part 1. How a new version replaces the old one

We use a **rolling update**. Kubernetes starts one new copy, waits until it says it is ready, and only
then stops the old copy.

| Style | How it works | Good | Price |
|---|---|---|---|
| **Rolling** (ours) | Replace copies one at a time | Built into Kubernetes, needs one extra copy for a moment | Old and new run together for a moment |
| **Blue-green** | Run two full versions, then switch everybody at once | Going back is instant | Twice the memory while both run |
| **Canary** | Send a few visitors to the new version, then more | A mistake reaches few people | Needs enough visitors to notice a problem, and an extra tool |

**Why rolling here:** one server with 4 GB of memory and one copy of the website. Two settings make it
safe: `maxUnavailable: 0` (never stop the old copy early) and `maxSurge: 1` (one extra copy is allowed).

**Argo Rollouts** is an add-on for blue-green and canary. We do not use it. It is not the same as
**Argo CD**, which we do use, and which makes the server match git.

**A known gap:** "ready" means that `/api/health` answers, and that address never asks the database. A
version that cannot reach the database would still replace the old one.

We practise **continuous delivery**: the checks, the image and the pull request to `main` are automatic,
and a person approves the merge. Without that approval it would be continuous *deployment*.

## Part 2. Why a database change can break the old version

```mermaid
flowchart LR
  M["1. Migration job<br/>changes the tables"] --> N["2. New website starts"] --> O["3. Old website stops"]
```

Between 1 and 3, visitors still use the **old website on the new tables**. After a rollback it is the
same, for much longer: git brings back the old website, and **nothing brings back the old tables**.

So the rule is: **every migration must also work for the version that is live now.**

| Change | Releases needed |
|---|---|
| Add a table, an optional column, a column with a default, or an index | One |
| A nicer name in the code only | One, and no migration: use `@map`, see below |
| Remove a column or table | Two: stop using it, then remove it |
| Make an optional column required | Two: always fill it, then require it |
| Rename a column, change its type, or split it in two | Three, as below |

**To remember:** adding is safe, a rename can usually be avoided, and removing needs an extra release.
One release is one full trip: pull request, `staging`, image, `main`, live.

Removing needs its own release because Prisma asks for every column by name. The old website fails on a
missing column even if no page shows it.

## Often you do not need to rename

Prisma is an **ORM**: the library that connects our code to the database. It can use one name in the
code and another in the database:

```prisma
body String @map("message")
```

The code says `body`, and the database still says `message`. Nothing changes in the database, so there is
no migration, and going back is safe. We already do this: `createdAt` in the code is `created_at` in the
database.

`@map` only helps with **names**. Removing a column, changing its type, splitting it or making it
required changes the database itself, and then the old website meets the new tables again.

## Worked example: rename `message` to `body`

The contact form saves its text in `contact_messages.message`, and we want to call it `body`
in the database too. (If only the code should say `body`, use `@map`.)

**The tempting way** is one line: `RENAME COLUMN message TO body`. The old website then stops saving
contact messages at once, because `message` does not exist any more.

**The safe way.** Each release must be **live on `main` before the next one is merged into `staging`**.
Everything on `staging` goes live together, so two steps there become one.

### Release 1: expand

```sql
ALTER TABLE "contact_messages"
  ADD COLUMN "body" TEXT,
  ALTER COLUMN "message" DROP NOT NULL;

UPDATE "contact_messages" SET "body" = "message" WHERE "body" IS NULL;
```

- `schema.prisma`: `body String?`, and `message` becomes `String?`.
- The website **writes both** columns, and **reads** `body ?? message` (`body`, or `message` if it is
  empty).

### Release 2: switch

```sql
-- Messages saved by the old website while release 1 was starting.
UPDATE "contact_messages" SET "body" = "message" WHERE "body" IS NULL;
```

- `schema.prisma`: `message String? @ignore`. The column still exists, and Prisma no longer uses it.
- The website reads and writes only `body`.

### Release 3: contract

Wait until you are sure you will not go back to release 1.

```sql
-- old-version-ok: release 2 is live and never uses "message"
ALTER TABLE "contact_messages" DROP COLUMN "message";

-- old-version-ok: release 2 always fills "body"
ALTER TABLE "contact_messages" ALTER COLUMN "body" SET NOT NULL;
```

- `schema.prisma`: remove `message`, and `body` becomes `String`.

## Going back

**One release back is always safe. Two is not.** After release 2 new messages have no `message`, so the
website from before release 1 cannot read them. For a problem from two releases ago, fix it with a new release instead.

Dropping a column deletes its data. If you need it again, only a [backup](07-postgres.md) has it.

## The automatic check

On every pull request that touches the website, **Migration safety** reads the new migrations. It fails
when one of them:

- removes a table or column
- renames a table or column
- changes a column's type
- makes a column required, or adds a required column without a default

For the contract step, write the reason just above the statement, as in release 3:
`-- old-version-ok: <reason>`. It counts for that one statement only.

Try it before you push. It looks at committed files:

```bash
node scripts/check-migrations.js
```

**What it cannot see:** whether your reason is true, whether the website really writes both columns, a
removal hidden inside a text value (`EXECUTE 'DROP ...'`), and a slow change that locks a large table.

## Part 3. Versions, and how other teams release

A **release** on GitHub is a named snapshot of the code with a description. It is made from a **tag**, a
fixed name for one commit. Publishing one does **not** put anything live here: merging to `main` does.

Many teams number versions like this (**semantic versioning**):

| Part | Goes up when | Example |
|---|---|---|
| **Major** | Something big changes, or old uses stop working | 1.0.0 to **2**.0.0 |
| **Minor** | A feature is added | 2.0.0 to 2.**1**.0 |
| **Patch** | Something is fixed | 2.1.0 to 2.1.**1** |

Ours: `v1.0.0` is the AWS version and `v2.0.0` is the Kubernetes version. The website changes often, so not every
deployment gets a number. The image tag (`sha-...`) says exactly which code is live. Make a new release for a change
worth describing, once it is live:

```bash
gh release create v2.1.0 --target main --title "v2.1.0: short title" --notes-file notes.md
```

### Websites and phone apps

| | This website | App Store or Play Store |
|---|---|---|
| Who approves | The owner | The team, then Apple or Google reviews it |
| How people get it | They open the page | They download an update |
| Who has the new version | Everyone, soon after the release | Many people stay on old versions for a while |
| Testing first | Checks on `staging`, and a local copy | TestFlight (Apple) or test tracks (Google) |
| Undoing a mistake | Put the old version back | Stop the rollout, then send a new, fixed version |

Three habits follow from that:

- **Phased or staged rollout:** a few people get the update first, then more. It is the store's kind of canary.
- **Old versions must keep working:** the server cannot assume that everyone has updated. This is the same problem as
  Part 2, but it lasts for months.
- **Feature flags:** a switch that turns a feature on or off without a release. The show and hide buttons in our
  admin are a simple version.

## If something goes wrong

| What you see | Why | What to do |
|---|---|---|
| `Migration safety` is red | A new migration removes, renames or tightens something | Split it into steps. Add a reason only if the live version truly does not need it |
| `The column ... does not exist in the current database` in the website's log | It was removed too early | Add the column again in a new migration, or restore it from a backup |
| `found incompatible value of "null"` in the log | Rolled back two releases, or a required column is empty | Go forward to the newer release |
| The migration job fails | Often old rows that break the new rule | The old website keeps running. Read the job's log and fix it in a new pull request |

## What was tested

On 24 December 2026, with Prisma 6.19.3 on a temporary Postgres 17.11 (the live version). A small test
program saved and read messages in each situation, with a simplified table:

| Situation | Result |
|---|---|
| One-line rename, old website | **Breaks** |
| Release 1, 2 and 3: old website on the new tables | Works, every message readable |
| Release 1, 2 and 3: new website | Works, every message readable |
| Going back one release, from each of the three | Works |
| Going back two releases, from release 2 and from release 3 | **Breaks** |

The `@map` shortcut was checked on our own `schema.prisma`: Prisma found no difference to migrate.

Not tested: the live server. The example is not planned for the real site.

## Links

- [Kubernetes: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Prisma: expand and contract](https://www.prisma.io/docs/guides/database/data-migration)
- [Martin Fowler: Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)
- [Argo Rollouts](https://argo-rollouts.readthedocs.io/en/stable/)
- [Semantic versioning](https://semver.org/)
- [Apple: phased release](https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases)
- [Google Play: staged rollouts](https://support.google.com/googleplay/android-developer/answer/6346149)

**In an interview:** "Old and new code always overlap during a release, so I treat the database as shared
between two versions. I add first, move the code over, and remove in a later release. A check in CI stops
a migration that skips a step."

---

## Check yourself

1. Why does the old website meet the new tables, even in a release that goes well?
2. Why does undoing a release not undo its migration?
3. In release 1, why does the website write both columns?
4. What goes wrong if releases 1 and 2 are on `staging` together?
5. When is `@map` enough, and when is it not?
6. When would you choose canary, and what would you need first?
7. Why can a phone app not simply go back to the old version, as a website can?
