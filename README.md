# Study Buddy AI

`Study Buddy AI` is an Electron reading and listening workspace for research papers and books. It turns PDFs and audio into guided study sessions with chapter selection, notes, read-aloud support, personalized recaps, and a Study Buddy agent surface.

## What it does

- inspects a local file or remote URL before generation
- ingests PDFs with direct PDF text extraction
- ingests audio with a local Whisper CLI transcription pass
- splits extracted text into chapter-like sections
- lets you choose which sections to keep
- summarizes each selected section locally
- rewrites each selected section as a sci-fi narration locally
- exports a local `.docx`
- supports optional OpenAI Study Buddy actions when `OPENAI_API_KEY` is configured
- prefers ElevenLabs-backed runtime speech when the account is configured, with local fallback

## Important design note

Whisper is a speech-to-text model, not a PDF parser.

This package therefore uses:

- direct PDF text extraction for PDFs
- local Whisper transcription for audio inputs
- deterministic local templates for summaries and narration

That keeps the implementation honest while preserving a usable local fallback when cloud providers are unavailable.

## Requirements

- `whisper` available on `PATH`
- `ffmpeg` available on `PATH`

## Optional environment variables

- `STUDY_FORGE_WHISPER_COMMAND` - override the CLI used to invoke Whisper
- `STUDY_FORGE_WHISPER_MODEL` - override the local Whisper model (defaults to `base`)
- `OPENAI_API_KEY` - enables Study Buddy summaries, concept extraction, memory aids, and Q&A
- `ELEVENLABS_API_KEY` - optional explicit ElevenLabs key; otherwise the app can reuse the CLI-auth key from `~/.elevenlabs/api_key`
- `STUDY_FORGE_ELEVENLABS_VOICE_ID` - override the ElevenLabs voice id
- `STUDY_FORGE_ELEVENLABS_MODEL_ID` - override the ElevenLabs model id

## Testing

The primary way to validate the app is **end-to-end through the real Electron UI with Playwright CLI**.

```bash
npm test
npm run test:e2e
npm run test:mutation
```

Use them with this priority:

1. `npm run test:e2e` — prove the real Electron app works through Playwright CLI
2. `npm test` — lock service and contract behavior
3. `npm run test:mutation` — find weak assertions and tighten tests

The repo follows an OMX/TDD style: behavior should be locked with tests first, but the release bar is the real app working end-to-end under Playwright CLI. Mutation testing is used to expose weak assertions before shipping.

## OMX Quick Start

This repo is intended to be worked on with the `oh-my-codex` workflow layer.

### Baseline operator setup

```bash
npm install -g @openai/codex oh-my-codex
omx setup
omx doctor
```

### Recommended flow

1. `omx --high`
2. `$deep-interview --quick "..."` only when the request is still ambiguous
3. `$ralplan --consensus --deliberate "..."` for a spec/ADR/test-plan gate
4. `$team 3:executor "..."` for coordinated execution lanes
5. `$ralph "..."` only if a later persistent verification/fix loop is still needed

### Why this repo uses that flow

- planning and architecture should be explicit before broad execution
- Playwright CLI e2e is the primary app-validation gate
- TDD and mutation testing are treated as first-class supporting release gates
- provider-heavy behavior (OpenAI, ElevenLabs, Whisper, fallback speech) benefits from explicit verification lanes

Useful commands:

```bash
omx doctor
omx status
omx cancel
```

## OMX Planning Artifacts

Tracked OMX-style release planning docs live in:

- [`docs/omx-prd-study-buddy-open-source-release.md`](./docs/omx-prd-study-buddy-open-source-release.md)
- [`docs/omx-test-spec-study-buddy-open-source-release.md`](./docs/omx-test-spec-study-buddy-open-source-release.md)
- [`docs/omx-execution-prompts.md`](./docs/omx-execution-prompts.md)

These complement the local `.omx/` workflow by keeping the release PRD, test spec, and operator prompts versioned in the public repo.
