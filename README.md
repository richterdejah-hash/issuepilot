# IssuePilot

IssuePilot is an open-source GitHub maintainer assistant for Issue and Pull Request workflows. It helps maintainers classify new issues, assign priority labels, identify missing bug information, run basic PR checks, and review project activity from a lightweight dashboard.

## MVP Features

- GitHub App webhook receiver with signature verification.
- Rule-based Issue classification and priority labels.
- Missing bug information and duplicate-candidate replies.
- Pull Request checks for linked issues, tests, docs, sensitive files, commit messages, and change size.
- Repository-level `.issuepilot.yml` configuration with safe defaults.
- GitHub OAuth login for the maintainer dashboard.
- Dashboard views for repository health, Issues, Pull Requests, and reply templates.
- PostgreSQL + Redis local development stack through Docker Compose.

## Tech Stack

- Frontend: React, TypeScript, Tailwind CSS, Vite.
- Backend: Node.js, NestJS, BullMQ, GitHub REST API.
- Data: PostgreSQL, Prisma, Redis.
- Monorepo: pnpm workspaces.

## Getting Started

```bash
cd issuepilot
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm dev
```

The API starts on `http://localhost:4000` and the web dashboard starts on `http://localhost:5173`.

Health checks:

- `GET http://localhost:4000/healthz` confirms the API process is running.
- `GET http://localhost:4000/readyz` confirms PostgreSQL and Redis are reachable.

After Docker services and database migrations are ready, run `pnpm verify:runtime` to smoke-test the API readiness endpoint and web dashboard.

## GitHub App Setup

Create a GitHub App and copy its credentials into `.env`.

Required webhook URL:

```text
http://localhost:4000/webhooks/github
```

For local GitHub webhook delivery, expose the API with a tunnel such as `ngrok` and use the public URL.

Required permissions:

- Issues: read and write
- Pull requests: read and write
- Repository metadata: read
- Contents: read
- Checks or commit statuses: read

Webhook events:

- `issues`
- `pull_request`
- `issue_comment`
- `pull_request_review`
- `check_suite`

## Repository Configuration

Repositories can customize rules with `.issuepilot.yml`.

```yaml
issuepilot:
  auto_label: true
  auto_reply: true
  duplicate_detection: true

labels:
  bug:
    keywords:
      - crash
      - error
      - failed

priority:
  critical:
    keywords:
      - security
      - data loss
      - login broken

pr_checks:
  require_linked_issue: true
  require_tests: true
  require_docs_for_api_change: true

templates:
  missing_bug_info: |
    Thanks for reporting this issue.
    Please provide reproduction steps, expected behavior, actual behavior, and environment details.
```

If the file is missing or invalid, IssuePilot falls back to built-in defaults and keeps processing webhook events.

## Project Layout

```text
issuepilot/
├── apps/
│   ├── api/
│   └── web/
├── packages/
│   ├── config/
│   ├── core/
│   ├── database/
│   └── github/
├── docs/
├── docker-compose.yml
└── package.json
```

## Scripts

- `pnpm dev` starts all workspace dev servers.
- `pnpm verify` runs typecheck, tests, and production builds.
- `pnpm verify:runtime` starts API and web dev servers, checks API readiness, checks the dashboard root page, and then shuts them down.
- `pnpm build` builds all workspaces.
- `pnpm test` runs unit tests.
- `pnpm typecheck` checks TypeScript.
- `pnpm db:generate` generates Prisma Client.
- `pnpm db:migrate` runs local Prisma migrations.

## License

MIT
