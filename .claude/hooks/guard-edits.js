#!/usr/bin/env node
// Claude Code runs this before it edits or writes a file (see .claude/settings.json).
// Exit code 2 stops the edit and shows the message to Claude; exit code 0 lets it through.
//
// It protects files that must only be changed by their own tools:
//   - database migrations that are already on staging or main (they may have run)
//   - Prisma's migration_lock.toml
//   - package-lock.json
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// Git variables from an outer git command would point at the wrong repository.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);
const git = (dir, ...args) =>
  spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", env });

function block(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

// Has this migration left this branch? Without any copy of GitHub's branches, assume that
// everything committed has.
function isShared(root, file) {
  const known = ["origin/staging", "origin/main"].filter(
    (ref) => git(root, "rev-parse", "--verify", "--quiet", ref).status === 0,
  );
  const refs = known.length ? known : ["HEAD"];
  return refs.some(
    (ref) => git(root, "cat-file", "-e", `${ref}:${file}`).status === 0,
  );
}

const call = JSON.parse(fs.readFileSync(0, "utf8"));
const target = call.tool_input && call.tool_input.file_path;
if (!target) process.exit(0);

const full = path.resolve(call.cwd || process.cwd(), target);
if (path.basename(full) === "package-lock.json") {
  block(
    "package-lock.json is written by npm. Change package.json, then run `npm install`, " +
      "instead of editing the lock file.",
  );
}

// Find the repository that holds the file (it may be a worktree). A new file's folder may not
// exist yet, so start from the nearest folder that does.
let folder = path.dirname(full);
while (!fs.existsSync(folder)) folder = path.dirname(folder);
const top = git(folder, "rev-parse", "--show-toplevel");
if (top.status !== 0) process.exit(0);
const root = top.stdout.trim();
const file = path
  .join(
    path.relative(root, fs.realpathSync(folder)),
    path.relative(folder, full),
  )
  .split(path.sep)
  .join("/");

if (file === "prisma/migrations/migration_lock.toml") {
  block(
    "prisma/migrations/migration_lock.toml is managed by Prisma. Do not edit it.",
  );
}
if (
  /^prisma\/migrations\/[^/]+\/migration\.sql$/.test(file) &&
  isShared(root, file)
) {
  block(
    `${file} is already on staging or main, so it may have run on a database. ` +
      "Leave it as it is and create a new migration folder (see the database-change skill).",
  );
}
