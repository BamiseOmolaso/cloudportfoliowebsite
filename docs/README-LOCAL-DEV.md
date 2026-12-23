# Run the website on your laptop

> **Kind: Do.** Where this fits: [map of all the docs](README.md).

This gives you a private copy of the site at `http://localhost:3000`. Nothing here touches the
live site.

## You need

- **Node.js 20** (the version the live site uses)
- **Docker Desktop**, to run a database. A PostgreSQL you installed yourself also works.

## First time

Run these in the project folder, one at a time.

```bash
npm install
```

```bash
cp .env.example .env
```

Open `.env` and choose a local admin email and password. Then start the database:

```bash
npm run docker:up
```

Create the tables:

```bash
npx prisma migrate deploy
```

Start the site:

```bash
npm run dev
```

Sign in to the admin at `http://localhost:3000/login`. A new database is empty, so there are no
blog posts or projects until you add them.

## Every day

| To | Run |
|---|---|
| Start the database | `npm run docker:up` |
| Start the site | `npm run dev` |
| Look inside the database | `npm run db:studio` |
| Stop the database | `npm run docker:down` |
| Delete the local database and start again | `npm run docker:clean`, then the first-time steps from `npm run docker:up` |

## If something goes wrong

| You see | Try |
|---|---|
| "Port 5432 is already in use" | Another database is running. Stop it, or change the port in `docker-compose.yml` and in `DATABASE_URL` |
| "Cannot connect to database" | Check Docker Desktop is open, then `npm run docker:up` |
| A table "does not exist" | `npx prisma migrate deploy` |

## Older helper scripts

`npm run setup:docker`, `npm run setup:native` and `npm run db:reset` also exist. They write a
second settings file (`.env.local`) and use `prisma migrate dev`, which can create new migration
files. Prefer the steps above.
