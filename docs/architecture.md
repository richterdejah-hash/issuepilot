# Architecture

IssuePilot is a pnpm workspace with two applications and four shared packages.

## Applications

- `apps/api` hosts NestJS routes for OAuth, GitHub webhooks, Dashboard APIs, and template CRUD.
- `apps/web` hosts the React maintainer dashboard.

## Packages

- `packages/config` parses `.issuepilot.yml`, validates shape, and provides defaults.
- `packages/core` contains rule-based Issue analysis, PR checks, and template rendering.
- `packages/github` wraps GitHub App installation clients, REST API calls, and webhook signature verification.
- `packages/database` owns Prisma schema and the shared Prisma client.

## Event Flow

1. GitHub sends a webhook to `POST /webhooks/github`.
2. The API verifies `x-hub-signature-256`.
3. The payload is stored in `webhook_events`.
4. A BullMQ job processes the event.
5. The processor loads repository config, runs core rules, stores results, and writes labels or comments back to GitHub.

## Dashboard Flow

1. Maintainer signs in with GitHub OAuth.
2. API stores the GitHub user and access token.
3. Repository APIs verify `admin`, `maintain`, or `write` permission before returning data.
4. The dashboard reads repository metrics and automation results from PostgreSQL.

## Health Checks

- `GET /healthz` returns process health and does not require external dependencies.
- `GET /readyz` checks PostgreSQL and Redis readiness before reporting the API as ready for webhook processing.
