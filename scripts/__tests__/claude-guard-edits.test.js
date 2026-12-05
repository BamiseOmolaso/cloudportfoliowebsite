/**
 * @jest-environment node
 */
/* eslint-disable @typescript-eslint/no-var-requires */
// The guard in .claude/hooks/guard-edits.js, run the way Claude Code runs it: a separate
// process that gets the tool call as JSON on stdin. Exit code 2 blocks the edit.
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const GUARD = path.join(ROOT, ".claude/hooks/guard-edits.js");

// Git variables from an outer git command must not leak into the throwaway repository.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

const made = [];
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guard-"));
  made.push(dir);
  const git = (...args) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@example.com",
        "-C",
        dir,
        ...args,
      ],
      { env, stdio: "pipe" },
    );
  const write = (file) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), "-- test\n");
  };
  const commit = (file) => {
    write(file);
    git("add", file);
    git("commit", "-qm", file);
  };
  git("init", "-q");
  commit("README.md");
  return { dir, git, write, commit };
}

function guard(filePath, cwd) {
  return spawnSync(process.execPath, [GUARD], {
    input: JSON.stringify({
      cwd,
      tool_name: "Edit",
      tool_input: { file_path: filePath },
    }),
    encoding: "utf8",
    env,
  });
}

afterAll(() =>
  made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })),
);

const OLD = "prisma/migrations/20260101000000_old/migration.sql";
const NEW = "prisma/migrations/20260202000000_new/migration.sql";

describe("migration files", () => {
  it.each(["staging", "main"])(
    "blocks editing a migration already on origin/%s",
    (branch) => {
      const r = repo();
      r.commit(OLD);
      r.git("update-ref", `refs/remotes/origin/${branch}`, "HEAD");
      const result = guard(path.join(r.dir, OLD), r.dir);
      expect(result.status).toBe(2);
      expect(result.stderr).toMatch(/new migration/i);
    },
  );

  it("allows creating a new migration", () => {
    const r = repo();
    r.git("update-ref", "refs/remotes/origin/staging", "HEAD");
    expect(guard(path.join(r.dir, NEW), r.dir).status).toBe(0);
  });

  it("allows fixing a migration that is only on this branch", () => {
    const r = repo();
    r.git("update-ref", "refs/remotes/origin/staging", "HEAD");
    r.commit(NEW);
    expect(guard(path.join(r.dir, NEW), r.dir).status).toBe(0);
  });

  it("treats committed migrations as applied when there is no copy of GitHub's branches", () => {
    const r = repo();
    r.commit(OLD);
    expect(guard(path.join(r.dir, OLD), r.dir).status).toBe(2);
  });

  it("understands a path relative to the working folder", () => {
    const r = repo();
    r.commit(OLD);
    expect(guard(OLD, r.dir).status).toBe(2);
  });

  it("blocks Prisma's migration lock file", () => {
    const r = repo();
    expect(
      guard(path.join(r.dir, "prisma/migrations/migration_lock.toml"), r.dir)
        .status,
    ).toBe(2);
  });
});

describe("other files", () => {
  it("blocks editing package-lock.json by hand", () => {
    const r = repo();
    const result = guard(path.join(r.dir, "package-lock.json"), r.dir);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/npm/);
  });

  it.each(["package.json", "prisma/schema.prisma", "src/app/page.tsx"])(
    "allows %s",
    (file) => {
      const r = repo();
      expect(guard(path.join(r.dir, file), r.dir).status).toBe(0);
    },
  );

  it("ignores a tool call without a file", () => {
    expect(guard(undefined, ROOT).status).toBe(0);
  });
});

describe("project settings", () => {
  it("runs the guard before file edits", () => {
    const settings = JSON.parse(
      fs.readFileSync(path.join(ROOT, ".claude/settings.json"), "utf8"),
    );
    const [entry] = settings.hooks.PreToolUse;
    expect(entry.matcher).toBe("Edit|Write");
    expect(entry.hooks[0]).toEqual({
      type: "command",
      command: "node",
      args: ["${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-edits.js"],
    });
  });
});
