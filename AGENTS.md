# Study Buddy AI Guidance

## Operating Principles

- Keep the reading experience as the product, not the control panel.
- Keep PDF parsing, STT, TTS, and LLM reasoning as distinct capabilities with explicit fallbacks.
- Keep provider secrets in the main process only; never expose them directly to the renderer.
- Prefer small, reviewable diffs and fresh verification evidence before claiming completion.
- Preserve the three-zone Study Buddy workspace:
  - reader / playback
  - notes
  - Study Buddy actions

## OMX Workflow

Use the official `oh-my-codex` style of execution for non-trivial work:

1. `omx setup`
2. `omx doctor`
3. `$deep-interview --quick` only when the request is still ambiguous
4. `$ralplan --consensus --deliberate` to approve the spec, ADR, risks, and verification plan
5. `$team 3:executor` for coordinated implementation lanes
6. `$ralph` only when a later persistent completion / verification loop is still needed

Do not skip straight to broad execution modes on vague requests when a planning gate is clearly needed.

## TDD + Mutation Testing

- Write or tighten tests before changing behavior whenever practical.
- Treat `npm run test:e2e` as the primary proof that the app works.
- Run `npm test` after meaningful changes.
- Run `npm run test:e2e` after UI/runtime changes.
- Run `npm run test:mutation` on focused service slices and treat survivors as actionable coverage gaps.
- Do not weaken tests or delete them to make the suite pass.

## E2E Priority

- The whole point of release validation is to test the real Electron app through Playwright CLI.
- Do not rely on unit tests alone when the behavior is user-facing.
- For UI, provider, playback, reader, and note-taking work:
  1. run Playwright CLI
  2. debug from the failure
  3. implement the minimum fix
  4. rerun Playwright CLI
  5. then rerun unit and mutation checks

## Release Expectations

Before calling a release-ready change complete:
- unit/package tests must pass
- e2e tests must pass
- mutation tooling must still run
- provider setup / fallback behavior must be explicit
- docs and operator prompts must match the actual shipped behavior
