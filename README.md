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

```bash
npm test
npm run test:e2e
npm run test:mutation
```

The repo follows an OMX/TDD style: behavior should be locked with tests first, and mutation testing should be used to expose weak assertions before shipping.
