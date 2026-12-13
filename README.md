# stats-web

Static site for college sports computer rankings. Built with Eleventy and
vanilla TypeScript islands for client-side interactivity. Data is written to
PostgreSQL by [stats-go](https://github.com/robby-barton/stats-go).

## Sports

- **NCAAF** (College Football) — FBS and FCS divisions
- **NCAAM** (College Basketball) — D1
- **NCAAW** (Women's College Basketball) — D1 (optional: pages are generated
  only when women's ranking rows exist in the database)

Team pages aggregate ranking history across all sports and provide tabs to switch
between them. Ranking links include a `#sport` hash (e.g.
`/team/123#ncaam`) so the correct tab opens by default.

## Local Dev

Prereqs:
- Node `>=24.13.0 <25.0.0` (use `nvm use` to read `.nvmrc`)
- Yarn `1.22.19` (via Corepack)

Install dependencies:

```sh
yarn
```

Build assets + Eleventy:

```sh
yarn build
```

Run dev watcher (assets + Eleventy serve):

```sh
yarn dev
```

Lint and test:

```sh
yarn lint
yarn test
```

Check rendered artifacts (also runs in CI after the asset build):

```sh
yarn build:assets && yarn test:artifacts
```

This renders the real Eleventy templates with in-memory data and checks ranking
routes, the sitemap, island props, and copied assets. It needs no database or
credentials; use `yarn build` against the dev database to validate SQL and
schema compatibility.

## Environment

Provide a `.env` file with `DATABASE_URL` or `DEV_DATABASE_URL` for build-time
data.

### Optional: build all years per division

By default, rankings are fetched per division per year. To fetch all years per
division in one query (fewer DB round trips, more memory), set:

```sh
ELEVENTY_ALL_YEARS=1
```

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed data flow, component
hierarchy, and database schema information.
