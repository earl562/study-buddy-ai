# OMX Execution Prompts

These prompts are aligned with the official `oh-my-codex` workflow:

1. `omx setup`
2. `omx doctor`
3. `$deep-interview --quick` when ambiguity is still high
4. `$ralplan --consensus --deliberate`
5. `$team N:executor`
6. `$ralph` only for later persistent completion / verification follow-up

The goal is to avoid vague execution, preserve explicit planning artifacts, and keep verification evidence mandatory.

## Verification Priority

For this project, the verification order is explicit:

1. `npm run test:e2e`
   The primary release proof. This must validate the real Electron app through Playwright CLI.
2. `npm test`
   Unit/service contract proof.
3. `npm run test:mutation`
   Assertion-strength proof.

When the work touches playback, chaptering, notes, provider behavior, Study Buddy outputs, or visible UI, do not treat unit tests as sufficient without a passing Playwright CLI run.

## Setup / Health Prompt

```text
Before major work:
- run `omx doctor`
- confirm the repo has the right AGENTS.md and tracked OMX docs
- confirm `npm test`, `npm run test:e2e`, and `npm run test:mutation` are the active verification surfaces
```

## RALPLAN Prompt

```text
$ralplan --consensus --deliberate

Project: Study Buddy AI

Task:
Refresh and harden the existing PRD and Test Spec for the open-source release.

Source artifacts to update:
- .omx/plans/prd-study-buddy-open-source-release.md
- .omx/plans/test-spec-study-buddy-open-source-release.md

Requirements:
- reader-first product direction
- simplified interface:
  - left side = reading + playback + synchronized highlight
  - right side = user notes + Study Buddy notes + Study Buddy actions
- make the app feel like a true study companion, not an operator dashboard
- synchronized reading/highlighting requirements
- explicit provider contract:
  - ElevenLabs first for runtime TTS
  - local/native fallback
  - browser fallback only if necessary
- grounded OpenAI Study Buddy behavior
- public open-source release quality bar
- provider honesty and setup transparency
- TDD + mutation-testing guidance
- explicit ADR
- explicit pre-mortem
- explicit execution staffing guidance
```

## TEAM Prompt

```text
$team 3:executor

Execute the Study Buddy AI release PRD from .omx/plans/prd-study-buddy-open-source-release.md

Lane 1: reader UX + synchronized highlight
Lane 2: Study Buddy notes + OpenAI grounding
Lane 3: TTS/provider handling + verification

Rules:
- Playwright CLI is the main app-validation surface
- TDD first
- keep diffs reviewable
- rerun tests after each lane merge
- rerun `npm run test:e2e` after every user-facing or runtime change
- use mutation survivors to decide the next test additions
- keep one lane focused on verification evidence before shutdown
```

## RALPH Follow-up Prompt

Use only when the team lane still leaves unresolved completion or verification work:

```text
$ralph

Continue from the approved PRD and test spec.
Do not reopen planning.
Close the remaining implementation, verification, and release blockers with fresh evidence.
Playwright CLI remains the primary proof for user-facing behavior.
```

## Deep Interview Prompt

Use only when the request is still materially ambiguous:

```text
$deep-interview --quick

Clarify:
- what the user actually wants to ship
- what must stay out of scope
- what success looks like
- which decisions OMX may make without asking again
```
