/**
 * @jest-environment node
 */
/* eslint-disable @typescript-eslint/no-var-requires */
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { findProblems } = require("../check-migrations");

const SCRIPT = path.resolve(__dirname, "../check-migrations.js");
const MIGRATIONS = path.resolve(__dirname, "../../prisma/migrations");
const problems = (sql) => findProblems(sql).map((found) => found.problem);

describe("changes that break the running website", () => {
  test.each([
    ['DROP TABLE "posts";', "removes a table"],
    ['ALTER TABLE "posts" DROP COLUMN "title";', "removes a column"],
    ["alter table posts drop title;", "removes a column"],
    ['ALTER TABLE "public"."posts" DROP COLUMN "a";', "removes a column"],
    [
      'ALTER TABLE "posts" RENAME COLUMN "a" TO "b";',
      "renames a table or column",
    ],
    ['ALTER TABLE "posts" RENAME TO "p";', "renames a table or column"],
    [
      'ALTER TABLE "posts" ALTER COLUMN "a" SET DATA TYPE INTEGER;',
      "changes the type of a column",
    ],
    [
      'ALTER TABLE "posts" ALTER "a" TYPE TEXT;',
      "changes the type of a column",
    ],
    [
      'ALTER TABLE "posts" ALTER COLUMN "a" SET NOT NULL;',
      "makes an existing column required",
    ],
    [
      'ALTER TABLE "posts" ADD COLUMN "a" TEXT NOT NULL;',
      "adds a required column without a default",
    ],
    [`ALTER TYPE "s" RENAME VALUE 'a' TO 'b';`, "renames a type or value"],
    [
      'DO $$ BEGIN ALTER TABLE "posts" DROP COLUMN "a"; END $$;',
      "removes a column",
    ],
  ])("%s", (sql, expected) => {
    expect(problems(sql)).toEqual([expected]);
  });

  test("finds each problem in one statement, and gives the line", () => {
    const sql =
      '-- a note\n\nALTER TABLE "posts"\n  ADD COLUMN "p" DECIMAL(10, 2),\n  DROP COLUMN "a",\n  DROP COLUMN "b";';
    expect(findProblems(sql)).toEqual([
      { line: 3, problem: "removes a column" },
      { line: 3, problem: "removes a column" },
    ]);
  });

  test("a value with an escaped quote does not hide what follows", () => {
    expect(
      problems(`UPDATE posts SET a = E'it\\'s'; DROP TABLE posts; SELECT '';`),
    ).toEqual(["removes a table"]);
  });
});

describe("changes that are safe", () => {
  test.each([
    'CREATE TABLE "a" ("id" TEXT NOT NULL);',
    'ALTER TABLE "a" ADD COLUMN "b" TEXT;',
    `ALTER TABLE "a" ADD COLUMN "b" TEXT NOT NULL DEFAULT 'x';`,
    'ALTER TABLE "a" ALTER COLUMN "b" DROP NOT NULL;',
    'ALTER TABLE "a" DROP CONSTRAINT "c";',
    'ALTER TABLE "a" RENAME CONSTRAINT "c" TO "d";',
    'ALTER TABLE "a" ADD CONSTRAINT "c" CHECK ("b" IS NOT NULL);',
    'DROP INDEX "a_idx";',
    "-- DROP TABLE a;\nSELECT 1;",
    "INSERT INTO a VALUES ('DROP TABLE a; it''s only text');",
    'CREATE TABLE "a" ("id" TEXT); ALTER TABLE "a" ALTER COLUMN "id" SET NOT NULL;',
  ])("%s", (sql) => {
    expect(problems(sql)).toEqual([]);
  });

  test("every migration already in the repository", () => {
    const folders = fs
      .readdirSync(MIGRATIONS)
      .map((name) => path.join(MIGRATIONS, name, "migration.sql"))
      .filter((file) => fs.existsSync(file));
    expect(folders.length).toBeGreaterThan(5);
    for (const file of folders) {
      expect(problems(fs.readFileSync(file, "utf8"))).toEqual([]);
    }
  });
});

describe("the written reason", () => {
  const drop = 'ALTER TABLE "posts" DROP COLUMN "a";';

  test("lets that statement through, and only that one", () => {
    const reason = "-- old-version-ok: unused since the release of 3 January\n";
    expect(problems(reason + drop)).toEqual([]);
    expect(problems(`${reason}${drop}\nDROP TABLE "tags";`)).toEqual([
      "removes a table",
    ]);
  });

  test("does not count when it is empty", () => {
    expect(problems(`-- old-version-ok:\n${drop}`)).toHaveLength(1);
    expect(problems(`-- old-version-ok: ok\n${drop}`)).toHaveLength(1);
  });

  test("does not count inside a value", () => {
    expect(
      problems(
        `UPDATE posts SET a = '-- old-version-ok: a long reason'; ${drop}`,
      ),
    ).toHaveLength(1);
  });
});

describe("the command", () => {
  // Git variables from an outer git command must not leak into the throwaway repository.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith("GIT_") && name !== "GITHUB_ACTIONS",
    ),
  );
  let dir;
  const git = (...args) =>
    execFileSync(
      "git",
      ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args],
      { cwd: dir, env, stdio: "pipe" },
    );
  const migration = (name, sql) => {
    const folder = path.join(dir, "prisma/migrations", name);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "migration.sql"), sql);
    git("add", ".");
    git("commit", "-q", "-m", name);
  };
  const run = (base) =>
    spawnSync("node", [SCRIPT, base], { cwd: dir, env, encoding: "utf8" });

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "migrations-"));
    git("init", "-q", "-b", "staging");
    migration("1_old", 'DROP TABLE "before_the_check";');
    git("checkout", "-q", "-b", "feature");
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test("looks at new migrations only", () => {
    migration("2_new", 'ALTER TABLE "a" ADD COLUMN "b" TEXT;');
    const result = run("staging");
    expect(result.stdout).toContain("Checked 1 new migration(s)");
    expect(result.status).toBe(0);
  });

  test("fails and names the file and line", () => {
    migration("2_new", '\nDROP TABLE "a";');
    const result = run("staging");
    expect(result.stdout).toContain(
      "prisma/migrations/2_new/migration.sql:2: removes a table",
    );
    expect(result.status).toBe(1);
  });

  test("fails when the branch to compare with is unknown", () => {
    expect(run("no-such-branch").status).not.toBe(0);
  });
});
