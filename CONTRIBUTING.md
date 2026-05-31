# Contributing

Thanks for helping improve IssuePilot.

## Local Setup

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm dev
```

## Workflow

1. Find or open an Issue.
2. Fork the repository.
3. Create a feature branch.
4. Add focused tests for behavioral changes.
5. Run `pnpm typecheck` and `pnpm test`.
6. Open a Pull Request and link the related Issue.

## Pull Request Expectations

- Keep changes focused and easy to review.
- Update docs when behavior, setup, or public interfaces change.
- Include tests for rule logic, webhook behavior, and UI states when relevant.
- Avoid introducing LLM-dependent behavior in the MVP path unless it is explicitly configured and optional.

## Maintainer Notes

Maintainers should review GitHub App permission changes carefully, because they affect every installed repository.
