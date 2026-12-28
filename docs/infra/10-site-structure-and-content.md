# 10 · How the site is organised, where each piece of content lives, and why

**Code to review** (click to open the real files):

- Content: [portfolio.ts](../../src/content/portfolio.ts) · [sections.ts](../../src/content/sections.ts) · [editable.ts](../../src/content/editable.ts) · [project-views.ts](../../src/content/project-views.ts) · [brand-icons.ts](../../src/content/brand-icons.ts) · [architecture.ts](../../src/content/architecture.ts) · [site-content.ts](../../src/lib/site-content.ts)
- Layout and components: [Navbar.tsx](../../src/components/layout/Navbar.tsx) · [Footer.tsx](../../src/components/layout/Footer.tsx) · [FlowStrip.tsx](../../src/components/portfolio/FlowStrip.tsx) · [ProjectView.tsx](../../src/components/portfolio/ProjectView.tsx) · [globals.css](../../src/app/globals.css)
- Admin panel: [admin/layout.tsx](../../src/app/admin/layout.tsx) · [projects/](../../src/app/admin/projects) · [blog/](../../src/app/admin/blog) · [newsletters/](../../src/app/admin/newsletters) · [subscribers/](../../src/app/admin/subscribers) · [analytics/](../../src/app/admin/analytics) · [cvs/](../../src/app/admin/cvs) · [admin/](../../src/app/api/admin)
- Analytics: [analytics.ts](../../src/lib/analytics.ts) · [PageViewTracker.tsx](../../src/components/PageViewTracker.tsx) · [collect/route.ts](../../src/app/api/analytics/collect/route.ts)
- Newsletter and abuse protection: [newsletter-send.ts](../../src/lib/newsletter-send.ts) · [rate-limit.ts](../../src/lib/rate-limit.ts) · [api-security.ts](../../src/lib/api-security.ts) · [resend/route.ts](../../src/app/api/webhooks/resend/route.ts) · [newsletter/](../../src/app/api/newsletter)
- Database and seed: [schema.prisma](../../prisma/schema.prisma) · [seed.ts](../../prisma/seed.ts) · [seed-projects.sql](../../prisma/seed-projects.sql) · [seed-content.yaml](../../infra/k8s/ops/seed-content.yaml) · [middleware.ts](../../src/middleware.ts)

> **Kind: Learn.** Where this fits: [map of all the docs](../README.md).

After the cut-over the home page had grown to about seventeen sections and said some
things twice. This doc explains the new shape: a short **landing page** that persuades,
and full pages that hold the detail. It also records the design rules we followed, and
where the logos, diagrams and copy come from.

> **Status: live.** This describes the site as it is released.

---

## 1. The site map

```mermaid
flowchart TD
  H["Home /<br/>the landing page"]
  H -->|"the platform, drawn"| PS
  H -->|"3 featured, then See all"| P["/projects<br/>the full list"]
  H -->|"3 latest, then All posts"| B["/blog<br/>the full list"]
  H -->|"Choose a path: data"| DT["/data<br/>data projects"]
  H -->|"Choose a path: cloud"| CL["/cloud<br/>cloud projects"]
  H -->|"nav: Learning"| LR["/learning<br/>active projects, the timeline, Terraform"]
  H -->|"nav: About"| AB["/about<br/>record and why a doctor"]
  H -->|"Send a message"| CF["/contact<br/>the full form"]
  P --> PS["/projects/slug<br/>one project, with its diagram"]
  PS --> PL["/projects/production-platform-on-hetzner<br/>the platform in full, with its diagram"]
  B --> L["/blog<br/>posts, then lessons learnt"]
  B --> BS["/blog/slug"]
```

The menu is **Home, Projects, Data, Cloud, CV, Blog, Learning, About, Contact**. "How it's built" is not in the menu:
it is a **project** (the platform this site runs on). The home page draws that platform
with its tabs and a "Read how I built it" link; the case study itself lives on the
project's page under Projects. The old `/architecture` address redirects there (308,
permanent). What broke and what I learnt is a set of blog posts.

| Page | Job | Content comes from |
|---|---|---|
| `/` | Persuade: hero and moving tool logos, numbers, featured work, the platform drawn, how a change ships, the patterns I use, latest posts, one way to get in touch | The content file, plus the database for posts |
| `/projects`, `/projects/slug` | Every project; a project page shows its architecture diagram | The **database**, plus the content file for the diagrams |
| `/projects/production-platform-on-hetzner` | The platform in full: its diagram, explained in three steps | The content file, below the project's own text |
| `/data`, `/cloud` | The two tracks. The home page's "Choose a path" section offers one door into each; each page lists that track's projects as cards (title, status, flow, tools, public links). `/cloud` shows the curated `projects`; `/data` shows `dataProjects`. They are static content, not database rows, so they do not appear on `/projects` yet | The content file (`dataProjects`, `tracks`). Each page has a button to the CV page, `/cv` (the CVs are managed at Admin > CVs, doc 11) |
| `/learning` | Learning: active projects, how this site moved from Vercel to AWS to Kubernetes, how the labs are built, the timeline (the home page shows its newest three entries), the Terraform journey, then every infrastructure pattern (the home page shows two) | The content file |
| `/blog` | Every post, including the six "lessons learnt" write-ups (seeded as real posts so you can edit them); the long-form write-up cards sit at the foot | The **database**, plus the content file for the cards |
| `/cv` | The current CVs, as a PDF or a Word file | The **database** and image storage; managed at Admin > CVs (doc 11) |
| `/about` | Where I've worked, what I hold, why a doctor | The content file |
| `/contact` | The full contact form | Code (posts to `/api/contact`) |

## 2. Design rules we followed (and where they come from)

Three skill collections in the project folders were read for ideas: the
`taste-skill` set (landing pages and portfolios), `impeccable` (critique, distill,
clarify) and the `frontend-design` skill from the Upper Spring project. The rules that
changed this site:

| Rule | What it changed |
|---|---|
| **AIDA**: Attention, Interest, Desire, Action | The home page order: hero and tools, then numbers and projects and posts, then the teaching channel, then one contact action. "Why a doctor" lives only on `/about` |
| **The hero headline fits on two lines**, the text under it is simple and focused, one main button | The hero was four lines of headline plus a long paragraph and three actions |
| **Say each idea once** (impeccable "distill") | Removed the "how it's built" teaser (it is a project now), the skills chips on the home page (the logo strip replaces them), the writing cards on `/about` (moved to the case study) and the repeated idle-cost claim |
| **Few eyebrows** (the small uppercase label above a heading) | Removed from the home sections; kept on the career pages |
| **One call to action per intent** | Hero: *See my work*. Contact: *Send a message*. Footer: the newsletter. No second "Work with me" |
| **Proof sits directly under the hero, never inside it** | The logo strip |
| **Real logos, not text wordmarks** | Section 4 |
| **Plain words**; a list of banned stock phrases | A test fails if "seamless", "leverage", "game-changer" and friends appear |

The brief still wins over the skills: the violet colour, which one skill calls an "AI
gradient" cliché, stays because it is the look you chose.

## 3. Two kinds of content, and why

| | Content file (`src/content/portfolio.ts`) | Database (admin panel) |
|---|---|---|
| Good for | Curated text that rarely changes and is reviewed in a pull request | Things you add often, without a code change |
| Changing it | Edit, open a PR, release | Log in to `/admin`, edit, save: live immediately |
| Examples | Results, the diagrams, links, logos | Blog posts, projects, and (since the Pages screen) the wording of Home, About, Learning and Contact, laid over the text in the code |

**The seven curated projects live in both places, on purpose.** The home page shows three
*featured* ones straight from the content file, so it never looks empty and never depends
on the database. `/projects` reads the database. A script copies the curated projects
into the database (section 5).

The home page cards use a short `blurb`; the project's own page uses the full `body`.

## 4. Logos

Logos come from two open collections and are **copied into the repository**
(`src/content/brand-icons.ts`), so there is no request to another site, no tracking and
no hotlinking:

| Source | Licence | Used for |
|---|---|---|
| Simple Icons (simpleicons.org) | CC0 (public domain) | Terraform, Ansible, Kubernetes, k3s, Argo CD, PostgreSQL, Cloudflare, Docker, GitHub Actions, Next.js, Hetzner and more |
| gilbarbara/logos (via `@iconify-json/logos`) | CC0 | AWS and OpenAI, which Simple Icons does not carry |

The logos belong to their owners; they appear only to name the tools used.

**How they are drawn.** `BrandIcon` draws each in the surrounding text colour, so it works
on both the dark and the light theme. Simple Icons gives a single path, drawn directly as
an SVG. The full-colour AWS and OpenAI art is drawn as a *mask*: the shape of the logo is
cut out of a block of the text colour (CSS `mask-image`), which turns any logo into a
one-colour silhouette.

| Piece | Job |
|---|---|
| `brandKey("Argo CD")` | Turns the name as written on the site into a logo key. A name with no logo returns nothing and is shown as plain text |
| `BrandIcon` | Draws one logo |
| `ToolChip` | A tool name with its logo, used on project cards |
| `ToolsStrip` | The "Technical tools" row (moving logos) under the hero |

To add a logo: find it at simpleicons.org, copy its path into `brand-icons.ts`, and add an
alias in `BrandIcon.tsx`.

## 5. Projects, the database, and the seed

Two scripts turn the content file into SQL: `generate-projects-seed.ts` (the seven projects) and `generate-posts-seed.ts` (the six "found and fixed" write-ups, as published blog posts). Both work the same way; the projects one is shown:

```bash
npx tsx scripts/generate-projects-seed.ts      # writes prisma/seed-projects.sql
```

| Part of the SQL | Meaning |
|---|---|
| `INSERT INTO "projects" (...) VALUES (...)` | Add rows |
| `gen_random_uuid()::text` | The database makes each row's id (the column has no default of its own) |
| `ARRAY['AWS', 'Terraform']::TEXT[]` | A list of technologies, in Postgres's array form |
| `ON CONFLICT ("slug") DO NOTHING` | If a project with that address exists, **skip it**, so running it again never overwrites one you edited in the admin panel |

A test fails if the committed SQL drifts from the content file. Run it locally with
`npx prisma db execute --file prisma/seed-projects.sql --schema prisma/schema.prisma`
(without `--schema` it only prints its help). On the cluster, use the one-off Job in
`infra/k8s/ops/seed-content.yaml` (the commands are in its header). It was tried through
the real migrator image against a local database: empty table, seven rows, seven again on
the second run.

## 6. Diagrams on the projects

A project shows an **architecture view** if its slug is in `projectViews`
(`src/content/project-views.ts`): a diagram plus tabs that explain the parts of it.

| Project | Diagram | Tabs |
|---|---|---|
| Production platform on Hetzner | `hetznerStack` (new, drawn from the real infrastructure code) | 1. A visitor arrives, 2. I ship a change, 3. The data stays safe |
| Cloud portfolio on AWS | `awsStack`, drawn as paused | Overview, then the five steps of the story |
| Self-hosted automation on a VPS | `vpsStack` | Request path, Backups, Hardening |
| The other four | Not drawn yet | |

To give another project a diagram: draw a `Diagram` in `architecture.ts`, write its tabs
in `project-views.ts`, and add its slug. The diagrams are our own SVG engine, so there is
no drawing tool to learn. The tests check that nothing is drawn outside the canvas,
that every step points at things that exist, and that the Hetzner diagram makes only
claims we verified (a Cloudflare-only firewall, backups kept 30 days) and none we did not
(no encryption, no autoscaling, no managed database).

**One rule was relaxed.** The tests used to ban the word "Hetzner" from the page, to avoid
naming the host. The platform is now a featured project, so the word is allowed. Still
banned: IP addresses, host names, key paths and secrets.

## 7. Making the older pages match the redesign

The blog, projects, contact, login and admin pages were written with Tailwind's default
grey, purple and indigo. Instead of editing each page, the theme is changed **once** in
`tailwind.config.js`:

| Change | Effect |
|---|---|
| `gray` redefined to the redesign's palette | Every `bg-gray-*`, `text-gray-*`, `border-gray-*` changes together |
| `purple` and `indigo` set to the redesign's violet | Accents and the admin's buttons match the home page |
| `fontFamily.sans` starts with the redesign's body font; `h1`, `h2` use the display font | Text matches |
| The font variables are on `<body>` | Fonts are available on every page |

The home page does not use Tailwind's colours (it has its own `.pf` variables), so it is
unaffected. The values are copied from `app/portfolio.css`; change one, change both.

## 8. Cloudflare Access and the admin paths

Access gates `/admin`, `/login`, `/api/admin`, `/api/auth`, `/api/email-auth`,
`/api/subscribers` and `/api/newsletters`. The unused duplicate `/api/subscribers/export`
was deleted (the Subscribers screen has *Export CSV*), so the `api/subscribers` entry is
harmless and can be removed.

**What happens when you sign in**

1. You open `/admin`. Cloudflare Access emails you a code and checks it.
2. The site checks Cloudflare's signed note, so nobody can skip step 1.
3. The site checks the two limits: 10 tries per address and 20 for the account, in 15 minutes.
4. It compares the email and the password. The answer is the same whichever one is wrong.
5. It signs you in for 7 days, and emails you that someone signed in.

**How step 2 works.** Cloudflare adds a signed note to each request it lets through (a
**JWT**, a short text whose signature proves who wrote it). `src/lib/access-gate.ts` checks
that note at sign-in, on every admin page and on every admin API call: signed by Cloudflare,
made for our application, still in date. Without it, the right password is refused.

It needs two settings. Neither is a password, but they stay out of this public repository:

| Setting | Where to find it (Cloudflare, Zero Trust, Access) |
|---|---|
| `CF_ACCESS_TEAM_DOMAIN` | The team name, ending in `.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Applications, the admin application, **Application Audience (AUD) Tag** |

**Turn it on** (once, after the release that contains it is live). With both settings blank the
check is off, which is how it runs on a laptop.

1. Save the two values. The script asks Cloudflare whether the team exists before it saves:

   ```bash
   bash infra/scripts/create-access-secret.sh
   ```

2. Restart the site so it reads them:

   ```bash
   kubectl -n portfolio rollout restart deployment/portfolio
   ```

3. In a private window, open `/admin`, enter the emailed code and sign in. Open **Messages** to
   be sure the admin still loads.

**If you cannot sign in afterwards**, the reason is in the log:

```bash
kubectl -n portfolio logs deployment/portfolio --since=15m | grep "Cloudflare Access"
```

| The log says | Do this |
|---|---|
| `missing or wrong` | Run the script again and check both values |
| `jwt audience invalid` | The application was made again in Cloudflare and has a new AUD tag: run the script again |
| `could not get the public keys` | The server cannot reach Cloudflare. Wait a few minutes |
| nothing | No note arrived. The address you used is not covered by the Access application |

To switch the check off: `kubectl -n portfolio delete secret portfolio-access`, then restart.
Do this **before** you remove Cloudflare Access, or you lock yourself out.

## 9. Verified results

The pages above are live. Release checks are recorded in the
[troubleshooting log](runbooks/02-troubleshooting-log.md).

## 10. The admin panel

The admin panel (`/admin`) has its own sidebar layout, in three groups:

| Group | Screens |
|---|---|
| Content | **Overview**, **Pages**, **Blog**, **Projects** |
| Audience | **Messages** (contact-form inbox), **Subscribers**, **Newsletters** |
| Site | **Analytics** |

**Blog and Projects** share one list (`ContentList`): tabs for All, Published, Drafts and
Scheduled with counts, a search box, and on each row Edit, View (published items), Publish
or Unpublish, and Delete. Before, the projects list asked the public API, which only
returns published projects, so a draft project could not be seen in the admin; there is
now an admin-only `GET /api/admin/projects` that returns every status.

**Pages** edits the wording of Home, About, Learning and Contact:

| Piece | Job |
|---|---|
| `src/content/editable.ts` | The list of editable text, found by walking the content file. Links, addresses, logos and the patterns' drawing data are not in the list, so they cannot be edited |
| `site_content` table | One row per edited field: `key` (a dotted path such as `homeHero.intro`) and `value`. No row means "use the text in the code" |
| `withOverrides(root, defaults, edits)` | Returns a copy of the defaults with the edits laid over. It only replaces text at listed paths, so an edit can never change the shape of a page |
| `getOverrides()` | Reads all edits once per request; if the database is down it returns none, and the page shows the text in the code |
| `GET/PUT /api/admin/pages/[page]` | Read a page's fields (default and current text); save changes. Saving the original text, or an empty box, deletes the edit ("Reset to original") |

The four public pages are now rendered on each request (`dynamic = "force-dynamic"`), so a
saved edit is live at once and the image build needs no database.

**Lists** on a page (`src/content/lists.ts`) can be added to, edited, hidden, moved and trimmed:

| Page in the admin | Lists |
|---|---|
| Learning | Timeline entries, Active projects, Hosting steps, How the labs are built, DevOps lab figures |
| About | Jobs, Certifications |
| Production platform | Figures, How a change goes live, What I built, Kubernetes decisions, Incidents |

- Saving a list keeps the **whole list** in one row, `list.<id>`, and the page then uses it in place
  of the list in the code. A later change to that list in the code does not show until
  **Reset to original**.
- Every item is checked when it is saved and again when it is read. Links must start with `/` or
  `https://`; pictures must come from this site or Media. One wrong item stops the whole save.
- At least one item must stay shown. To hide them all, turn the section off.

**Messages** lists what the contact form saved: open one to read it (it is marked read),
reply by email (marks it replied), or delete it.

### Sending a newsletter

Open a saved newsletter: the **Send** box on the right has two buttons.

| Button | What it does |
|---|---|
| **Send me a test copy** | One email to your own admin address, subject starting `[Test]`. Nothing is recorded, so you can do it as often as you like. If it fails, the screen shows Resend's reason (for example "API key is invalid") |
| **Choose recipients & send** | Opens a list of everyone currently subscribed. **Nothing is ticked at first**, so a send is always a decision. Search, tick people, or *Select all*; people who already received this issue are greyed out. Then a second confirmation, then it goes |

| Piece | Job |
|---|---|
| `GET /api/admin/newsletters/[id]/recipients` | Active subscribers, and whether each already got this issue |
| `POST /api/admin/newsletters/[id]/send` | `{ test: true }` or `{ subscriberIds: [...] }`. First claims the newsletter (marks it `sending` if no live send has it, else answers `409`), then skips anyone unsubscribed or already sent, answers `202` at once and carries on in the background |
| `src/lib/newsletter-send.ts` | Builds one email per person (their own unsubscribe link, `{name}` filled in, picture addresses made absolute, message sanitised) and sends them one at a time, 0.6 s apart, because Resend allows about two requests a second. Every attempt is saved in `newsletter_sends`, which the database keeps to one row per newsletter and person. It waits at most 30 seconds for Resend to answer about one email, then records a failure and moves on |
| `src/lib/timeout.ts` | `withTimeout`: stops waiting for something that does not answer |

Why in the background: Cloudflare gives up on a web request after 100 seconds, and a long
list takes longer than that. The screen shows a progress bar (it polls every five seconds)
and you can leave the page. When it finishes the newsletter is **Sent** if anyone received
it; if every email failed it goes back to **Draft** so you can retry (failed people can be
chosen again; successful ones cannot be sent a duplicate). While sending, editing and
deleting are blocked.

**Making sure nobody gets it twice, and nothing gets stuck.** A send can be asked for twice
at the same moment, the server can restart half way, and Resend can fail to answer.

| Problem | What the site does |
|---|---|
| Two requests arrive together (a **race condition**). If each first reads the status and then writes `sending`, both can read "not sending" and both send | `claimSend` checks and marks in **one** database statement, so only one request wins. The other gets `409`. The list of people still to email is read only after winning, so it is up to date |
| The server restarts mid-send | After every email the send updates the newsletter's `updated_at` (a **heartbeat**). If a newsletter says `sending` but has had no heartbeat for 5 minutes, it has **stopped part-way** |
| The server dies after Resend accepts an email but before it is recorded | Each email carries an **idempotency key** made from the newsletter and the person. Resend remembers it for 24 hours, so trying again does not send a second email. After 24 hours that protection is gone for any email that was never recorded |
| Resend does not answer | The send stops waiting after 30 seconds, records that person as failed and carries on. Trying them again uses the same key |

**When a send has stopped part-way** there is nothing to fix by hand. The list shows
*stopped part-way*, and the Send box says how many received it. Choose recipients and send
again: the people who already have it are greyed out. You can also edit it first. Within
the 24 hours, if the message has changed since the first try, Resend may refuse an email it
already accepted under that key; it is then recorded as failed rather than sent again.
Deleting stays blocked until it has been sent again or edited and saved.

Sending still runs inside the website's own server process. Running it from a **job
queue** (a list of work that a separate process takes from, and picks up again after a
restart) is a later step, kept as a learning exercise for the owner.

Unsubscribe links in newsletters no longer expire (the old 30-day limit would have broken
the link in older emails). Scheduling a newsletter for later was removed from the form:
nothing sent it at the chosen time, so the option would have been misleading.

### Repeat submissions and abuse (newsletter sign-up and contact form)

Both forms are public, so each has layers. A request must pass all of them.

| Layer | Newsletter sign-up | Contact form |
|---|---|---|
| Per visitor (by real IP) | 10 an hour (`subscribeLimiter`) | 5 an hour (`contactFormLimiter`) |
| Per **address**, from any number of visitors | 3 an hour (`perEmailLimiter`), so one inbox cannot be hammered from many places | 3 an hour, same limiter |
| The same thing twice | An address already on the list gets **"You're already subscribed. Nothing more to do."** and nothing else happens: no second email, no new tokens | An identical message from the same address within 24 hours gets "We already have this message" and is **not saved or emailed again**, once my email about it has gone out. If that email failed (`contact_messages.notified_at` is empty), sending the message again retries the email without saving a second copy |
| Mail the site sends to a stranger | One welcome email per sign-up, never a repeat | The auto-reply goes only to an address's **first** message of the day |
| Bots | A repeated-failure tracker, then a CAPTCHA step (existing) | A hidden "website" field that people never see (a bot that fills it gets a fake success and nothing is stored) **and** Google's "I'm not a robot" tick on every message, checked on the server |
| Capital letters | `Ada@X.com` and `ada@x.com` are the same inbox (one row, not two) | Matched without regard to case |
| Errors | Plain messages | The real reason stays in the log, never sent to the visitor |

Trade-off to know about: saying "you're already subscribed" tells anyone who asks that an
address is on the list. For a public newsletter that is a fair price for being clear to real
visitors, and the limits above (10 tries an hour per visitor, 3 per address) slow down
anyone trying to check a list of addresses.

**The contact form's CAPTCHA.** The "I'm not a robot" tick appears on `/contact`, the Send
button stays off until it is ticked, and the server asks Google to confirm the answer
(`captchaGate` and `verifyCaptcha` in `src/lib/security.ts`). It uses the same two keys as
the newsletter page: `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` (a repository variable, built into the
page) and `RECAPTCHA_SECRET_KEY` (in the `portfolio-secrets` Secret), so there is nothing new
to set up. Three states: **secret set**, every message must pass; **no secret in local
development**, the check is skipped so you can work; **no secret in production**, the form
refuses everything rather than run unprotected. Two fixes came with it:

- The site's content-security policy did not allow Google's script or frame, so the tick
  could not appear anywhere (the newsletter page's escalation step could never have worked
  either). `src/middleware.ts` now allows Google's `recaptcha` paths only, in `script-src`
  and `frame-src`, and a test guards that nothing wider is opened.
- The call to Google put the visitor's answer into the request unescaped, so a crafted
  answer could add fields to it. It is now encoded.

**Double opt-in** (below) closes the last gap: nobody can sign up, or re-subscribe,
an address that is not theirs.

### Double opt-in (confirming a newsletter sign-up)

Signing up no longer subscribes anyone. It asks the address to confirm.

```mermaid
flowchart LR
  A["Visitor enters their email"] --> B["Site saves a pending row<br/>and emails a link"]
  B --> C["Visitor opens the link<br/>(/newsletter/confirm)"]
  C --> D["Presses 'Confirm my subscription'"]
  D --> E["Subscribed: welcome email sent,<br/>owner notified"]
  B -. "nobody clicks" .-> F["Stays pending, then expires<br/>after 48 hours"]
```

| Piece | Job |
|---|---|
| `POST /api/newsletter/subscribe` | Same protections as before (limits, CAPTCHA step, duplicate answers). Then: creates or updates the row **without** switching it on, stores a **hash** of a fresh 64-character token, and emails the link. A repeat within 5 minutes does not email again. If the email cannot be sent the visitor is told so (it is the only way to finish), and the 5 minute wait is lifted so the next try really sends |
| `sendConfirmationEmail` (`src/lib/resend.ts`) | The email: a "Confirm my subscription" button, a plain-text copy, and the line "If you did not ask for this, ignore this email: nothing happens" |
| `/newsletter/confirm?token=...` | A page with a button. **The link does not confirm by itself**: some mail scanners open every link in a message, which would subscribe people who never clicked. The button sends the `POST` |
| `POST /api/newsletter/confirm` | Looks the person up by the token's hash, checks it has not expired (48 hours), then sets subscribed, records `confirmed_at`, clears the token, creates fresh unsubscribe and preferences links, sends the welcome email and notifies you. The change and its audit row are saved in one transaction, and two presses at once confirm only once. A wrong, used or missing token all get the same answer; an expired one says so |
| `src/lib/subscription.ts` | Token and hash helpers, the 48-hour and 5-minute limits, and `stateOf` (subscribed, pending or unsubscribed) |
| Columns | `confirmed_at`, `confirmation_token_hash` (unique), `confirmation_expires_at`, `confirmation_sent_at` on `newsletter_subscribers` |

**Three states** show on the Subscribers screen: **Subscribed**, **Waiting to confirm**
(with the date the email was sent) and **Unsubscribed**, each with its own tab and count.
Only **Subscribed** people appear in the recipient chooser, so a newsletter can never reach
someone who has not confirmed. Someone who unsubscribed and signs up again becomes *pending*
and must confirm again.

**Existing subscribers** signed up under the old rules, so the migration treats them as
already confirmed (their sign-up date becomes `confirmed_at`). You do not need to email them.

Two more fixes made on the way: the unsubscribe link in newsletters never expires now (links
created by the old flow expired after 30 days, which would have broken them in older emails),
and "rejoined" on the Subscribers screen now means they really joined more than once.

Not done, deliberately: pending sign-ups are not deleted automatically. A stale one is harmless
(it is not on the list and its link has expired), but a clean-up job is easy to add later.

### Unsubscribing

Every newsletter and welcome email offers two ways out. Both end in the same code
(`unsubscribeByToken` in `src/lib/unsubscribe.ts`).

| Way out | What happens |
|---|---|
| The **Unsubscribe** link in the message | Opens `/unsubscribe?token=...`, a page with a button and an optional reason. Opening the link changes nothing; pressing the button sends `POST /api/newsletter/unsubscribe` |
| The mail app's own **Unsubscribe** button | The email's `List-Unsubscribe` header names `/api/newsletter/unsubscribe/one-click?token=...`, and `List-Unsubscribe-Post` tells the app it may send a `POST` there (**one-click unsubscribe**). The person is unsubscribed without visiting the site. An app that opens the address instead is sent to the page, and nothing changes, because mail scanners open links too |

- The change and its audit row are saved in one **transaction**: both or neither.
- Unsubscribing twice succeeds and changes nothing, so the first date and reason are kept.
- A reason or comment never blocks leaving: long text is cut (50 and 2,000 characters) and
  anything that is not text is ignored.
- The page's address is rate limited. The one-click address is not: its requests come from
  mail companies' shared addresses, so a per-visitor limit would refuse real people, and
  the 64-character token cannot be guessed.

### Showing, hiding and moving sections

On **Pages → Home / About / Learning / Production platform**, the first card is **Sections on this page**: every
section in its current order, with a switch (shown / hidden) and up / down arrows. Change
them and press **Save changes** (the same button as for text). The look of each section is
not touched: only which ones appear and in what order. This follows the wedding site's
"page section order" idea.

| Page | Sections you can arrange |
|---|---|
| Home | Shown: Choose a path, The platform, Projects, Timeline, Contact. **Off** unless you switch them on: Technical tools, Numbers, Commit to production, Infrastructure patterns, Latest posts, YouTube, and sections of other pages (Active projects, Hosting, How the labs are built, Terraform journey, Experience and certifications, Why a doctor, How a change goes live, What I built, Kubernetes decisions, Incidents). The **Hero** is always first and always shown |
| About | Experience and certifications, Why a doctor, Contact. The GMC registration line is **off** unless you switch it on; it then also shows on the CV page |
| Learning | Active projects, Hosting, How the labs are built, Timeline, Terraform journey, Infrastructure patterns |
| Production platform | Figures, How a change goes live, Run the pipeline, What I built, Kubernetes decisions, Incidents |
| Contact | Client work line: **off** unless you switch it on |

The newsletter box and footer stay at the bottom of every page, and the footer has no
sections.

| Piece | Job |
|---|---|
| `src/content/sections.ts` | The sections of each page in their default order, and `resolveSections`, which applies a saved choice: pinned first, unknown or repeated ids dropped, a section added to the site later appears at the end, shown |
| `site_content` row `layout.<page>` | The choice, as JSON: `[{"id":"work","visible":false}, ...]`. No row means the default; arranging back to the default deletes the row |
| `GET/PUT /api/admin/pages/[page]` | Return the sections with their labels, and save `layout` along with any text edits in one transaction. Unknown ids are refused |
| The three public pages | Build every section, then render only the visible ones in the saved order, so the markup and styles are exactly what they were |

Links that would break are handled: if **Projects** is hidden the hero's main button goes to
`/projects` instead of `#work`; if **Contact** is hidden on Home, the menu's Contact link
goes to the `/contact` page. One limit: the older pages (blog, projects, contact) draw
their own menu bar, which cannot read the saved choice, so there the Contact link still
points at `/#contact` and does nothing if the Home contact section is hidden.

### First names and subscriber dates

| What | How |
|---|---|
| **First name** | The sign-up form (footer on every page, and `/newsletter`) asks for it. It is optional, so it never costs a sign-up. A blank name on a re-sign-up does not erase one we already have |
| **Greeting** | `{name}` in a newsletter becomes the first word of the name ("Ada Obi" gives "Ada"), or "there" if none. Names are escaped before going into the email |
| **Adding names later** | Most existing subscribers signed up before names were asked. On **Subscribers**, click a name (or "Add name") to type one in; `PATCH /api/admin/subscribers/[id]` saves it (no `<` or `>`, up to 100 characters) |
| **Joined** | `created_at`: the first time they signed up (never changes) |
| **Last subscribed** | `subscribed_at`: set on every sign-up, including coming back after unsubscribing; the list shows "rejoined" when it is later than Joined |
| **Unsubscribed** | `unsubscribed_at`: set when they use the unsubscribe link, when an address bounces permanently, or when they report spam; cleared if they sign up again. The reason is shown beneath it ("Too many emails", "Address does not exist", "Reported as spam") |
| **CSV export** | First name, status, location, joined, last subscribed, unsubscribed on, reason and feedback, with exact times |

For subscribers who already existed, the migration set "last subscribed" to their sign-up
date, and for people already unsubscribed it used the last time their record changed,
which is the closest record there is. Unsubscribes from now on are exact.

### Tracking what happened to each email

The **Newsletters** list works like the Blog list: tabs (All, Drafts, Sending, Sent) with
counts, a search box, and on each row **Edit**, **Send** (opens the recipient chooser
straight from the list; *Send to more* once it has gone out), **Report** and **Delete**.
A sent newsletter shows its results under the title, and **Report** opens the full table.

| Count | Meaning |
|---|---|
| **Delivered** | Reached the inbox (Resend's `email.delivered`) |
| **Opened** | The picture Resend adds was loaded (`email.opened`), so it counts as read |
| **Not opened** | Delivered, not opened yet |
| **Bounced** | Sent but could not be delivered: wrong or dead address (`email.bounced`) |
| **Failed** | Resend refused it when we tried to send (for example a malformed address) |
| **Waiting** | Resend has accepted it but has not reported back yet |

Two honest limits. **"Opened" is an estimate**: mail apps that block pictures hide real
reads, and some (Apple Mail) load them automatically, which counts as a read when nobody
looked. And results arrive from Resend after the send, usually within minutes.

Two automatic actions protect your sender reputation: a **permanent bounce** (the address
does not exist) and a **spam report** both unsubscribe that person (shown in Subscribers
as unsubscribed, with the reason), so you never write to them again. A temporary bounce
(a full mailbox) does not.

How the reports reach the site:

| Piece | Job |
|---|---|
| `newsletter_sends` columns `resend_id`, `delivered_at`, `opened_at`, `bounced_at`, `bounce_reason`, `complained_at` | The email's id at Resend (saved when it is sent) and the times Resend reports |
| `POST /api/webhooks/resend` | Resend calls this. It is public (Resend cannot sign in), so the **signature is the gate**: a Svix-style HMAC over `id.timestamp.body` with your signing secret, refused if wrong or older than 5 minutes. Without the secret set it answers 503 and reads nothing |
| `src/lib/resend-webhook.ts` | `verifySignature` and `applyEvent` (matches the event to a send by `resend_id`; ignores other emails such as contact-form mail; never overwrites an earlier time) |
| `src/lib/newsletter-stats.ts` | Turns the records into the counts above |
| `GET /api/admin/newsletters/[id]/report` | The per-person table behind **Report** |

**Turning it on (once):**

1. Resend dashboard → *Domains* → your domain → switch **Open tracking** on (it is off by
   default; without it there are no "Opened" results).
2. Resend dashboard → *Webhooks* → *Add webhook*: address
   `https://oluwabamiseomolaso.com.ng/api/webhooks/resend`, events **email.delivered,
   email.opened, email.bounced, email.complained**. Copy the *Signing secret* (`whsec_…`).
3. ```bash
   export KUBECONFIG=~/.kube/hetzner-portfolio.yaml
   bash infra/scripts/create-webhook-secret.sh
   kubectl -n portfolio rollout restart deployment/portfolio
   ```
4. Send a test newsletter to yourself and watch it go from *Waiting* to *Delivered* in
   the report. Resend's webhook page also has a *Send test event* button.

Cloudflare Access protects `/api/admin` but not `/api/webhooks`, which is what lets Resend
reach it. Check that no Access rule covers `/api/webhooks`.

### Finding a piece of text

At the top of **Admin → Pages**, type words you see on the site under **Find text to edit**. Each
result opens the page editor at the right box, with its card open. It searches the current text
(your edits included), section names, projects and blog posts, drafts too.

Patterns, Terraform steps and the "Why a doctor" habits are cards, like jobs and the timeline: open
one to edit it, or add, hide, move and remove them. Words inside drawings, menu names and a few
headings are still changed in the code.

### Undoing an edit (History)

Each save at **Admin → Pages** and **Site focus** keeps what it replaced (`site_content_history`).
**Admin → History**, or the **History** button on a page, lists the saves with the text before and
after. **Restore** puts back what was there before that save, and is itself a save, so it can be
undone too. The last 200 saves are kept.

It does not cover projects, blog posts, CVs, media or newsletters: for those, use the nightly backup
([doc 07](07-postgres.md)). It starts empty, because earlier saves were not recorded.

### Showing one side of the work (Site focus)

At **Admin → Site focus**, choose what everyone sees:

| Choice | What happens |
|---|---|
| Both | The whole site |
| DevOps only | Data projects, the Data page, data certifications, data timeline entries and data CVs are hidden |
| Data only | The Cloud, Learning, Projects and Blog pages and everything else about DevOps are hidden. Home shows the whole timeline |

Nothing is deleted. A hidden page's address leads to Home, or to the Data page for the project list.

**Links for a CV.** `/for/devops` and `/for/data` show one side to the person who opens them, until
they close the browser, whatever the choice above is. `/for/all` goes back to the normal site. The
link sets one cookie, `site_view`, that holds only the word "cloud" or "data".

**Which side something is on** can be changed: projects, posts and CVs on the same screen; sections,
project cards and list items under **Pages**. Jobs are shown in both versions unless you change
them, so the work history has no gaps.

## 11. Analytics (replaces "Performance")

The old Performance screen held two things that were already covered elsewhere or never
worked: newsletter results (now each newsletter's **Report**) and website speed numbers
that **nothing was collecting** (the code that sent them was never switched on, and the
Google Analytics snippet was never loaded either, so there was no data). Both were removed;
`/admin/performance` redirects to **Analytics**.

**Analytics** counts visits itself, without Google. Counting needs no cookie. Recognising a
visitor who comes back does, so the cookie banner asks first:

| Piece | Job |
|---|---|
| `src/components/PageViewTracker.tsx` | In the public pages. Sends one small message per page view (the page, the referring site; the first view also carries load time, TTFB and LCP). Skips the admin panel and browsers set to Do Not Track |
| `POST /api/analytics/collect` | Public. Ignores crawlers and link previews, the signed-in admin (so your own visits do not count), the admin and API paths, and anything malformed. Always answers 204, so analytics can never slow or break a page. Rate limited |
| `page_views` table | path, referring site (name only), country (from Cloudflare's `CF-IPCountry`), device type, a daily visitor hash, and the three timings. **No IP address.** `returning_id` is filled in only for people who allowed analytics, and emptied after 180 days by the nightly clean-up job |
| `src/components/CookieConsent.tsx`, `src/lib/cookie-choice.ts` | The banner, and what its two answers do. **Allow analytics** sets `visitor_id` (a random number, 180 days). **Essential only** deletes it. The server stores a scrambled form, and only when the choice cookie says yes |
| `src/lib/analytics.ts` | `visitorHash` (HMAC of address + browser + date with the site secret: stable for a day, then a new stranger, and not reversible), bot, device, path and referrer helpers |
| `GET /api/admin/analytics?days=7|30|90` | Totals, per-day series, top pages, referrers, countries, devices |

The page shows: visitors (one per person per day), page views, **LCP** (how long the main
content takes to appear: under 2.5 s is *Good*, over 4 s is *Slow*, measured on the slowest
quarter of visits), the typical full load time, a visits-per-day chart, a per-page table
with a speed verdict, and where visitors come from.

What it cannot tell you, honestly: it only sees visitors whose browsers run scripts; a
visitor is "new" every day, so returning visitors are only known among **people who allowed
analytics cookies**, which is a small part of the visitors, not all of them; **country needs
the site to be behind Cloudflare** (it is on the live site; locally the list stays empty);
and old rows in `performance_metrics` and `lcp_metrics` (always empty) were left in the
database rather than dropped. The privacy policy now explains this counting.

## 12. Flow strips

Each curated project has a `flow` (in `portfolio.ts`): a short chain of named steps such
as Visitor, Cloudflare, Traefik, Next.js, PostgreSQL. `FlowStrip` draws it with a logo
where a step is a known tool, on the home cards, `/projects` and each project page. It is
a one-line version of the full diagram, not a replacement for it.

## 13. Glossary

- **Cloudflare Access:** a login Cloudflare puts in front of chosen addresses. It emails a code.
- **JWT** (JSON Web Token): a short signed text. Changing one letter breaks the signature.
- **AUD tag:** the ID of our application in Cloudflare Access, so a note made for another
  application is refused.
- **Public key:** the half of a key pair anyone may have. It checks a signature but cannot make one.
- **Landing page:** the page most visitors see first; its job is to get them to act.
- **AIDA:** Attention, Interest, Desire, Action: the order a persuasive page follows.
- **Eyebrow:** the small label above a heading.
- **Case study:** the full story of one project: what, why, how, what broke.
- **Seed:** loading starting data into a database. **Idempotent:** safe to run twice.
- **Slug:** the URL-safe name of an item (`cloud-portfolio-on-aws`).
- **Mask (CSS):** using a shape as a stencil, so a block of colour shows only through it.
- **Override:** text saved in the database that replaces the default text in the code.
- **Inbox:** here, the Messages screen listing what the contact form saved.
- **Polling:** asking the server again every few seconds to see whether anything changed.
- **Rate limit:** the most requests one visitor may make in a set time; more are refused
  until the time passes.
- **Race condition:** two things happening at once, where the result depends on which gets
  there first.
- **Heartbeat:** a regular "still alive" signal; when it stops, we assume the work stopped.
- **Idempotency key:** a label sent with a request so that repeating the request does not
  repeat the action.
- **One-click unsubscribe:** the unsubscribe button a mail app shows itself. The app sends
  the request for you; the standard is called RFC 8058.
- **Transaction:** several database changes treated as one: all are saved, or none.
