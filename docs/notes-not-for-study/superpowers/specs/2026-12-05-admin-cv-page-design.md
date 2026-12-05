# CV page managed from the admin, and an editable footer location

## Why
Replacing a CV meant using a terminal. The owner wants to add CVs, replace their PDF and
switch each one on or off from the admin panel, and to change the footer location there.

## Approaches
| Option | Trade-off | Picked |
|---|---|---|
| Two fixed CV slots | Smallest; cannot add new CVs | no |
| CV list in the database with a `/cv` page | A migration and a new page | **yes** |
| A page per CV, like `/cloud` | Much more work and writing | no |

## Design
- `cvs` table: name, summary, tags, file key and address, size, shown or hidden, order.
- Admin > CVs: add, edit, replace PDF, show or hide, move up or down, delete.
- New CVs start hidden. Files are PDF only (checked by first bytes), up to 5 MB.
- A CV keeps one file address when replaced. Public links add `?v=<time>` so the new file shows.
- Hiding removes a CV from the site; its file stays reachable to anyone who has the address.
- `/cv` lists shown CVs, then certifications and a contact button, then the usual footer.
  With none shown it says CVs are available on request.
- Existing "View CV" buttons and a new menu item lead to `/cv`.
- The two CVs already in storage are added by the migration, shown.
- Footer location defaults to "London, United Kingdom"; edited at Admin > Pages > Footer.

## Non-goals
No version history, no per-CV pages, no private downloads.
