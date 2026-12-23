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

## Rules that always apply

- The repository is public: no passwords, keys, server addresses or personal data in it.
- Change the database only through a Prisma migration, and test it locally first.
- New features come with tests. Never lower the coverage limits to make a check pass.
- Admin routes must go through `secureAdminRoute`; check what users send before saving it.
