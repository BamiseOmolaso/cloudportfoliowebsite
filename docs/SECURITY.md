# Security

> **Kind: Look up.** Where this fits: [map of all the docs](README.md).

## Report a problem

Please do not describe a security problem in a public GitHub issue. Email
[davidbams3@gmail.com](mailto:davidbams3@gmail.com) with `[SECURITY]` in the subject, and say what
you found, how to see it happen and what it could allow.

## What protects the site

| Area | Protection |
|---|---|
| Reaching the server | Web traffic is accepted from Cloudflare only. Server access is by SSH key, through a private tunnel (WireGuard) or an allowed address |
| Admin pages | A Cloudflare Access login in front, then the site's own sign-in: one admin account, a signed cookie that scripts cannot read, valid for 7 days. The site can also check Cloudflare's signed note itself, on sign-in and on every admin request. The owner gets an email at each sign-in |
| Guessing passwords and spam | Limits on how often one visitor can try sign-in, and on sign-in tries for the account from all addresses together. Limits on admin actions and public forms. The newsletter form can also block listed addresses and ask for a "not a robot" check |
| Forged requests to the admin | Changes are refused when the browser says they came from another website |
| Text people send | Checked on arrival; HTML is cleaned before it is shown; names are escaped in emails |
| Browser rules | Security headers, including a Content-Security-Policy that limits where the page may load things from |
| Uploads | The file's real contents are checked, not only its name |
| Secrets | Kept in the cluster, never in git. A scan for secrets runs on every pull request |
| Weaknesses in code and packages | CodeQL reads our code, Dependabot proposes updates, and an image with a fixable critical weakness fails its check |

## When changing the code

- Never commit `.env` files, passwords or keys.
- Check input with a schema before using it.
- Protect admin routes with `secureAdminRoute`.
- Do not show internal error details to visitors.

The older AWS version of this site had different protections. Its notes are in
[`archive/aws/`](../archive/README.md).
