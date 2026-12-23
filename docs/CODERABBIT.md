# CodeRabbit: a second pair of eyes

> **Kind: Look up.** Where this fits: [map of all the docs](README.md).

**After this page you can explain:** what CodeRabbit does, when it runs, and what to do with
its comments.

CodeRabbit is an outside service that uses AI to read a pull request and comment on possible
mistakes. It gives advice. It does not replace the tests, and it does not stop a merge.

## When it runs

**You ask for each review.** CodeRabbit does not review by itself on free public projects with
fewer than 10 stars, and this is one. It leaves a "Review skipped" comment instead.

To ask, open the pull request and either tick **Trigger review** in that comment, or write:

```text
@coderabbitai review
```

| Pull request                                     | Ask for a review?                                          |
| ------------------------------------------------ | ---------------------------------------------------------- |
| A change to code, into `staging`                 | Yes, before merging                                        |
| Small wording changes                            | Not needed                                                 |
| Release pull requests, and `staging` into `main` | No. The changes were looked at on their way into `staging` |
| Dependabot updates                               | Not usually. The tests and security checks run on them     |

The file [`.coderabbit.yaml`](../.coderabbit.yaml) adds `staging` to the branches CodeRabbit
covers, because by default it only covers `main`. If the project reaches 10 stars,
automatic reviews into `staging` should start without another change.

## What to do with a comment

1. **Read it and look at the lines it points to.** It can be wrong.
2. **Is it a real problem?** Fix it on the same branch, push, and ask for a review again.
3. **Is it wrong, or not worth doing?** Reply saying why, then press **Resolve conversation**.
4. **Not sure?** Ask someone you trust to explain it. Do not change working
   code only to make a comment go away.

Never paste a password, key or token into a comment. This repository is public.

## Commands

Write one of these as a comment on the pull request:

| Comment                     | What it does                               |
| --------------------------- | ------------------------------------------ |
| `@coderabbitai review`      | Reviews what changed since its last review |
| `@coderabbitai full review` | Reviews everything again from the start    |
| `@coderabbitai resolve`     | Closes the comment thread you write it in  |

## Is it working?

Open a pull request into `staging` and look at the **CodeRabbit** line in the checks list.

| You see                                                          | Meaning                                                                                |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Review completed                                                 | It has reviewed the pull request                                                       |
| `Review skipped: manual review required for this OSS repository` | Normal here. Ask for the review yourself                                               |
| `Review skipped: reviews are disabled for this base branch`      | The target branch is missing from `base_branches`                                      |
| `Review skipped: bot user not eligible for review`               | Normal for release and Dependabot pull requests                                        |
| Nothing at all                                                   | Check that the CodeRabbit app still has access: GitHub, **Settings**, **Applications** |

A skipped review does not turn the checks red, so it is easy to miss.

## Words used here

- **Pull request:** a proposal to add changes to a branch, where they are checked first.
- **Base branch:** the branch a pull request wants to change, such as `staging`.
- **Bot:** an account run by a program, not a person.
- **YAML:** a plain text format for settings, where the indentation matters.
