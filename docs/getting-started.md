# Getting Started

## Prerequisites

- Node.js 22 or newer
- pnpm 10 or newer
- Docker and Docker Compose
- A GitHub App for real repository testing

## Local Development

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm dev
```

Open `http://localhost:5173` for the dashboard.

Check the API before connecting GitHub:

```bash
curl http://localhost:4000/healthz
curl http://localhost:4000/readyz
```

`/healthz` should return `ok: true` when the API process is running. `/readyz` returns `ok: true` only after PostgreSQL and Redis are reachable.

Before opening a PR or handing the project off, run:

```bash
pnpm verify
pnpm verify:runtime
```

## Environment

The API requires GitHub App credentials for webhook processing and GitHub OAuth credentials for dashboard login.

Use `GITHUB_WEBHOOK_SECRET` as the same secret configured in the GitHub App webhook settings.

## First Repository Test

1. Install the GitHub App on a test repository.
2. Add `.issuepilot.yml` or use the built-in defaults.
3. Create an Issue with a clear bug report.
4. Confirm labels are added and missing information comments are posted when needed.
5. Open a PR without `Fixes #123` and confirm the PR check feedback appears.
