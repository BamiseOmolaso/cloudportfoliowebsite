#!/usr/bin/env node
// Finds database changes that would break the website version that is still running.
//
// A release changes the database first and replaces the website second. For a moment the OLD
// website runs on the NEW tables, and after a rollback it does so for much longer. So a new
// migration may add things, but must not remove, rename or tighten what the old version uses.
//
// A planned removal passes with a comment just above that statement:
//   -- old-version-ok: <why the version that is live now no longer needs it>
//
// Run it:  node scripts/check-migrations.js [branch to compare with, default origin/staging]
// Guide:   docs/infra/17-safe-releases.md
/* eslint-disable @typescript-eslint/no-var-requires */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const NAME = String.raw`(?:"[^"]+"|\w+)`;
const TABLE = String.raw`(?:${NAME}\.)?${NAME}`;
const rx = (source) => new RegExp(source, "i");

// The parts of SQL that can hold a `;` or a keyword without meaning it.
const TOKENS =
  /(\bE'(?:[^'\\]|\\[\s\S]|'')*'|'(?:[^']|'')*')|(--[^\n]*|\/\*[\s\S]*?\*\/)|("[^"]*")|(;)/gi;

// Cuts a file into statements, each with its line number, its comments, and its text without
// comments or quoted values.
function statements(sql) {
  const found = [];
  let text = "";
  let comments = [];
  let start = null;
  let last = 0;

  const add = (piece, at) => {
    if (start === null && piece.trim()) start = at + piece.search(/\S/);
    text += piece;
  };
  const finish = () => {
    if (text.trim()) {
      const line = sql.slice(0, start).split("\n").length;
      found.push({ line, comments, text: text.replace(/\s+/g, " ").trim() });
    }
    text = "";
    comments = [];
    start = null;
  };

  for (const match of sql.matchAll(TOKENS)) {
    const [whole, value, comment, name] = match;
    add(sql.slice(last, match.index), last);
    last = match.index + whole.length;
    if (value) add("''", match.index);
    else if (comment) {
      comments.push(comment);
      text += " ";
    } else if (name) add(name, match.index);
    else finish();
  }
  add(sql.slice(last), last);
  finish();
  return found;
}

// `a INT, b DECIMAL(10, 2)` has one comma that separates actions, and one that does not.
function splitActions(text) {
  const parts = [""];
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim());
}

function actionProblem(action) {
  if (rx(String.raw`^RENAME\s+CONSTRAINT\b`).test(action)) return null;
  if (/^RENAME\b/i.test(action)) return "renames a table or column";
  if (
    /^DROP\b/i.test(action) &&
    !/^DROP\s+CONSTRAINT\b/i.test(action) // removing a rule only loosens
  ) {
    return "removes a column";
  }
  if (
    rx(
      String.raw`^ALTER\s+(?:COLUMN\s+)?${NAME}\s+(?:SET\s+DATA\s+)?TYPE\b`,
    ).test(action)
  ) {
    return "changes the type of a column";
  }
  if (
    rx(String.raw`^ALTER\s+(?:COLUMN\s+)?${NAME}\s+SET\s+NOT\s+NULL\b`).test(
      action,
    )
  ) {
    return "makes an existing column required";
  }
  if (
    /^ADD\b/i.test(action) &&
    !/^ADD\s+(?:CONSTRAINT|PRIMARY|UNIQUE|FOREIGN|CHECK|EXCLUDE)\b/i.test(
      action,
    ) &&
    /\bNOT\s+NULL\b/i.test(action) &&
    !/\b(?:DEFAULT|GENERATED|(?:SMALL|BIG)?SERIAL)\b/i.test(action)
  ) {
    return "adds a required column without a default";
  }
  return null;
}

function problemsIn(text, newTables) {
  const drop = text.match(
    /\bDROP\s+(TABLE|SCHEMA|TYPE|VIEW|MATERIALIZED\s+VIEW|SEQUENCE)\b/i,
  );
  if (drop) return [`removes a ${drop[1].toLowerCase()}`];
  if (/\bALTER\s+TYPE\b.*\bRENAME\b/i.test(text))
    return ["renames a type or value"];

  const alter = text.match(
    rx(
      String.raw`\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(${TABLE})\s+(.*)$`,
    ),
  );
  // Nobody uses a table that this same file has just made.
  if (!alter || newTables.has(plain(alter[1]))) return [];
  return splitActions(alter[2]).map(actionProblem).filter(Boolean);
}

const plain = (table) =>
  table
    .replace(/"/g, "")
    .replace(/^public\./i, "")
    .toLowerCase();

function hasReason(comments) {
  return comments.some((comment) => /old-version-ok:\s*\S.{9,}/i.test(comment));
}

function findProblems(sql) {
  const newTables = new Set();
  const problems = [];
  for (const { line, comments, text } of statements(sql)) {
    if (!hasReason(comments)) {
      for (const problem of problemsIn(text, newTables)) {
        problems.push({ line, problem });
      }
    }
    // With IF NOT EXISTS the table may be an old one, so it does not count as new.
    const made = text.match(
      rx(String.raw`\bCREATE\s+TABLE\s+(?!IF\b)(${TABLE})`),
    );
    if (made) newTables.add(plain(made[1]));
  }
  return problems;
}

function main() {
  const base = process.argv[2] || "origin/staging";
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  const root = git("rev-parse", "--show-toplevel").trim();
  const files = git(
    "-C",
    root,
    "diff",
    "--name-only",
    "--no-renames",
    "--diff-filter=AM",
    `${base}...HEAD`,
    "--",
    "prisma/migrations",
  )
    .split("\n")
    .filter((file) => file.endsWith("/migration.sql"));

  let count = 0;
  for (const file of files) {
    const sql = fs.readFileSync(path.join(root, file), "utf8");
    for (const { line, problem } of findProblems(sql)) {
      count += 1;
      console.log(`${file}:${line}: ${problem}`);
      if (process.env.GITHUB_ACTIONS) {
        console.log(
          `::error file=${file},line=${line}::This migration ${problem}`,
        );
      }
    }
  }

  if (count === 0) {
    console.log(
      `Checked ${files.length} new migration(s): safe for the running website.`,
    );
    return;
  }
  console.log(
    "\nThe website that is live now would run on these changed tables until it is replaced, and" +
      "\nagain after a rollback. Do it in steps instead: docs/infra/17-safe-releases.md" +
      "\nIf the live version no longer needs it, say why in a comment just above the statement:" +
      "\n  -- old-version-ok: <reason>",
  );
  process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { findProblems };
