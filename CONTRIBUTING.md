# Contributing

This repo is a hackathon entry moving on a fixed deadline (see
`docs/MILESTONES.md`). Keep changes small, docs-synchronized, and milestone-scoped.

## Ground rules

- **Never commit to `main`.** Branch per milestone/task:
  `m1/voice-pipe`, `fix/rate-limit-copy`, etc.
- **Docs and code change together.** `docs/SPEC.md` is the behavior
  authority; if code changes behavior, the spec changes in the same commit.
  Schema changes touch `docs/ARCHITECTURE.md` §9 and `src/db/schema.ts`
  together.
- **Product rules are absolute.** Read `.kiro/steering/product.md` before
  touching prompts, personas, UI copy, or anything user-facing.
- **No secrets.** `.env` stays local; only `.env.example` is committed. Raw
  phone numbers never appear in code, logs, tests, or fixtures.

## Workflow

1. Branch from `main`, keep commits conventional (`feat:`, `fix:`, `docs:`,
   `chore:`).
2. `npm run typecheck` must pass before pushing.
3. Open a PR into `main`; link the milestone (`docs/MILESTONES.md`) it serves.
4. Milestone work is done when its exit criteria in `docs/MILESTONES.md` are
   demonstrably green (AC numbers from `docs/SPEC.md` §8 where applicable).
