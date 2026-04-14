# Test Spec: Study Buddy AI Open-Source Release

## Summary

The release follows a TDD-first workflow, with mutation testing used to reveal weak assertions in core services.

Core rule:
- write or tighten a failing test before changing behavior
- implement the minimum change to pass
- rerun package tests
- rerun e2e when relevant
- use mutation survivors to choose the next test additions

## Test Layers

### Unit

Priority targets:
- `section-splitter`
- `study-pipeline`
- `speech-service`
- `study-buddy-service`
- `provider-status`
- `docx-export`
- `reader-progress` (new)
- `buddy-notes-service` (new)

### Integration

Focus:
- provider resolution
- chapter inspection → chapter open → recap generation
- Study Buddy action grounding

### Electron e2e

Focus:
- real PDF workflow
- real audio workflow
- reading workspace behavior
- provider status and fallback messaging
- playback state transitions

### Mutation

Focused mutation target set:
- `section-splitter.js`
- `study-pipeline.js`
- `speech-service.js`
- `study-buddy-service.js`
- `provider-status.js`
- `docx-export.js`
- `story-engine.js`

## Required TDD Workstreams

### A. TOC / chaptering

- nested TOC entries are grouped under top-level chapters
- chapter list reaches final top-level chapter through `Conclusion`
- nested subsections do not become separate top-level chapters
- local PDF and arXiv URL agree on top-level chapter structure

### B. Playback provider logic

- ElevenLabs preferred when configured
- local speech used when ElevenLabs is unavailable
- browser fallback used when native playback fails
- active provider label is correct in UI state
- stop clears active playback state

### C. Reading synchronization

- active sentence/segment highlight advances with playback progress
- highlight clears when playback stops
- switching chapters resets active highlight correctly

### D. Notes model

- generated Study Buddy notes are scoped to the active chapter
- user notes are never overwritten
- note streams render distinctly
- recap uses notes but stays grounded in chapter text

### E. OpenAI Study Buddy

- missing `OPENAI_API_KEY` returns a clear setup error
- summary action uses active chapter context
- concept extraction uses active chapter context
- question answering includes the actual user question
- memory aid action returns the intended structure

### F. DOCX contract

- chapter order preserved
- recap and notes included for each selected chapter
- omitted note sections do not emit blank note blocks

## E2E Scenarios

### Scenario 1: Real PDF chaptering

1. launch app
2. load `https://arxiv.org/pdf/2604.08224`
3. inspect source
4. assert chapter count is `9`
5. assert first chapter is `Introduction`
6. assert last chapter is `Conclusion`

### Scenario 2: Reading workspace

1. open a chapter
2. start read-aloud
3. assert now-reading title updates
4. assert progress/highlight appears in the reader pane
5. stop playback
6. assert now-reading state clears

### Scenario 3: Notes and recap

1. enter user note
2. run recap generation
3. assert user note appears in output
4. assert protagonist name appears
5. assert export actions appear

### Scenario 4: OpenAI missing

1. launch without `OPENAI_API_KEY`
2. request Study Buddy summary
3. assert explicit setup error

### Scenario 5: ElevenLabs configured

1. launch with configured ElevenLabs auth
2. trigger read aloud
3. assert runtime state reflects ElevenLabs playback

### Scenario 6: ElevenLabs fallback

1. force ElevenLabs request failure
2. trigger read aloud
3. assert local or browser fallback path activates
4. assert UI explains fallback

## Mutation Workflow

Commands:

```bash
npm test
npm run test:e2e
npm run test:mutation
```

Process:
1. run mutation on the focused service slice
2. inspect survivors
3. add exact-behavior tests in the dominant survivor files
4. rerun package tests
5. rerun mutation

Current priority survivor cluster:
1. `story-engine.js`
2. `study-pipeline.js`
3. `speech-service.js`

## Release Gate

Release is ready only when:
- package tests are green
- e2e tests are green
- TOC-driven chaptering is verified on the target paper
- ElevenLabs runtime path is verified on a configured machine
- OpenAI missing-config messaging is verified
- mutation harness is installed, documented, and producing actionable output
