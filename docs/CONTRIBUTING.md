# How to make a change

> **Kind: Look up.** Where this fits: [map of all the docs](README.md).

## 1. Set up

Follow [README-LOCAL-DEV.md](README-LOCAL-DEV.md). Before changing anything you can see on the
site, read the [design and build guide](DESIGN-GUIDE.md).

## 2. Make a branch from `staging`

```bash
git fetch origin
```

```bash
git switch -c feat/short-name origin/staging
```

Use `feat/` for something new, `fix/` for a repair and `docs/` for documents. Never work on
`main`.

## 3. Check your work

| Check | Command |
|---|---|
| Style rules | `npm run lint` |
| Types (TypeScript) | `npm run type-check` |
| Tests | `npm test` |
| The site still builds | `npm run build` |

Then look at your change in a browser, and update any document it makes wrong.

When you commit, a hook checks the changed files for secrets (if `gitleaks` is installed) and
formats the code.

## 4. Write a short commit message

Say what changed and why, starting with the kind of change: `feat:`, `fix:`, `docs:`, `test:` or
`chore:`. Example: `fix: show an error when the contact form fails`.

## 5. Open a pull request into `staging`

A **pull request** asks for your branch to be added to another one. Open it into `staging`, not
`main`, and wait for the checks to pass. What happens after the merge is described in the
[release runbook](infra/runbooks/03-release-and-rollback.md).

## 6. Keep the laptop and GitHub in step

Work starts on the laptop but finishes on GitHub, because that is where pull requests are merged.
GitHub does not tell the laptop. **Pull** brings the merged result back.

```mermaid
flowchart LR
  W["1. Write<br/>on a branch, laptop"] -->|"push"| P["2. Pull request<br/>GitHub"]
  P -->|"checks pass"| S["3. staging"] -->|"approve and merge"| M["4. main, live"]
  M -->|"pull"| L["5. main folder<br/>laptop"]
```

Some changes never start on the laptop: Dependabot updates, the release bot's commits, and the merge
itself. So pull after every merge, and before starting something new:

```bash
git -C ~/coding_projects/cloudportfoliowebsite pull
```

| Command | What it does |
|---|---|
| `git push` | Sends your commits to GitHub |
| `git fetch` | Looks at what is new on GitHub. Your files do not change |
| `git pull` | Fetches, then updates the files in this folder |

**A new file is missing on the laptop?** Check that the pull request reached `main`, not only `staging`.
Then check that the folder is on `main` (`git branch --show-current`), and pull.

## 7. Branch, worktree, clone or fork?

| Word | What it is | Everyday example |
|---|---|---|
| **Repository** | The project and its full history | The master file |
| **Branch** | A separate line of changes | A draft with its own name |
| **Worktree** | An extra folder with one branch open in it. It shares the same history | A second desk, so two drafts can be open at once |
| **Clone** | A full copy, usually on another computer | Taking the file home |
| **Fork** | Your own copy, on GitHub, of a project that is usually someone else's | Photocopying their file to suggest changes |

A folder can have only one branch open. A worktree lets you, or an AI helper, work on another branch
without touching the main folder. Ours live in `.claude/worktrees/`, which git ignores.

| Task | Command, from the main folder |
|---|---|
| Make one | `git worktree add -b fix/short-name .claude/worktrees/short-name origin/staging` |
| List them | `git worktree list` |
| Remove one | `git worktree remove .claude/worktrees/short-name` |

**Remove each one when its change is live.** The code is small, but every worktree needs its own
`node_modules` and build files, about 1 GB or more. In December 2026, 17 finished ones were using about
14 GB.

- Removing a worktree does **not** delete its branch or its commits.
- Git refuses if there are changes you have not committed. Do not add `--force`: look at them first.
- Files that git ignores, such as `.env.local`, are deleted **without a warning**. Copy them first.
- Never delete the folder by hand. If you did, run `git worktree prune`.

## Rules that always apply

- The repository is public: no passwords, keys, server addresses or personal data in it.
- Change the database only through a Prisma migration, and test it locally first.
- New features come with tests. Never lower the coverage limits to make a check pass.
- Admin routes must go through `secureAdminRoute`; check what users send before saving it.
