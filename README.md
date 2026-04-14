# study-forge

`study-forge` is a minimal Electron study tool for turning dense PDFs and audio into structured study artifacts.

## What it does

- inspects a local file or remote URL before generation
- ingests PDFs with direct PDF text extraction
- ingests audio with a local Whisper CLI transcription pass
- splits extracted text into chapter-like sections
- lets you choose which sections to keep
- summarizes each selected section locally
- rewrites each selected section as a sci-fi narration locally
- exports a local `.docx`

## Important design note

Whisper is a speech-to-text model, not a PDF parser.

This package therefore uses:

- direct PDF text extraction for PDFs
- local Whisper transcription for audio inputs
- deterministic local templates for summaries and narration

That keeps the implementation honest while keeping the first release fully local and token-free.

## Requirements

- `whisper` available on `PATH`
- `ffmpeg` available on `PATH`

## Optional environment variables

- `STUDY_FORGE_WHISPER_COMMAND` - override the CLI used to invoke Whisper
- `STUDY_FORGE_WHISPER_MODEL` - override the local Whisper model (defaults to `base`)
