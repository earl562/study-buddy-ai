# PRD: Study Buddy AI Open-Source Release

## Summary

`Study Buddy AI` should ship as an open-source Electron study companion for research papers and books that lets a user load a document, listen while following the text, see notes emerge during reading, ask grounded Study Buddy questions, and generate a personalized recap.

The product is already functional. The release work is to make it feel like a premium reading companion rather than a developer tool, while keeping provider behavior honest and fully testable.

## Product Goals

- Make reading the main workflow, not configuration.
- Support PDF and audio ingestion without conflating parsing, STT, TTS, and LLM reasoning.
- Keep the Study Buddy grounded in the current chapter and the user’s notes.
- Prefer ElevenLabs for runtime speech when configured, but fail clearly and fall back cleanly.
- Release with open-source quality: documented setup, reproducible tests, and mutation-driven test hardening.

## Core User Experience

Primary journey:
1. Load a paper or book.
2. Inspect and navigate top-level chapters.
3. Read and listen to the active chapter in a focused reading pane.
4. See synchronized playback highlighting while the chapter is spoken.
5. Take user notes while the Study Buddy generates parallel agent notes.
6. Ask grounded questions about the active chapter.
7. Generate a personalized recap and export to DOCX.

## Product Principles

1. Reader-first: the reading surface is the product.
2. Grounded assistance: every Study Buddy response must be tied to active chapter text and notes.
3. Provider honesty: PDF parsing, STT, TTS, and LLM actions are distinct capabilities with explicit fallback behavior.
4. Open-source quality: no hidden setup assumptions, no ambiguous failure states.
5. Minimal drag: the interface should reduce cognitive load, not add to it.

## Functional Requirements

### Ingestion

- PDFs are parsed locally with `pdf-parse`.
- If a `Contents` section exists, use it as the authority for top-level chapter grouping.
- Group nested subsections under the enclosing top-level chapter.
- Audio is transcribed with local Whisper and exposed as sectioned transcript content.

### Reading + Playback

- Keep a chapter list and active chapter reader.
- Playback should prefer ElevenLabs when configured.
- Fallback order:
  1. ElevenLabs runtime speech
  2. local OS speech (`say`, `spd-say`, `espeak`)
  3. browser speech fallback in the renderer when native playback fails
- UI must show which provider is active and when a fallback occurred.

### Synchronized Reading

Release target:
- sentence-level synchronized highlighting in the reading pane

Stretch target:
- word-level highlighting when provider timing/alignment is available

### Notes

Maintain two distinct note streams:
- `userNotes`
- `buddyNotes`

Rules:
- both are chapter-scoped
- user notes must never be overwritten by agent notes
- buddy notes are visibly generated and grounded

### Study Buddy

Study Buddy actions are optional and require `OPENAI_API_KEY`.

Supported actions:
- summarize current chapter
- extract key concepts
- answer questions grounded in active chapter
- create memory aids
- generate Study Buddy notes
- generate personalized sci-fi recap

### Personalization

The recap should:
- include the selected protagonist name
- incorporate relevant notes when grounded
- avoid unsupported inventions

## UX / UI Requirements

### Layout

Desktop layout should converge on:
- Left: active reading + playback + synchronized highlighting
- Right: user notes, buddy notes, and Study Buddy actions
- Top / minimal controls: source picker, chapter switcher, provider indicators

### Interaction priorities

- one-click chapter open
- one-click read aloud
- always-visible notes while reading
- Study Buddy actions available without leaving the active chapter

### Visual direction

- premium editorial / book-reader feel
- soft paper palette
- strong heading hierarchy
- minimal operational chrome
- no developer-tool clutter in the main reading experience

## Technical Architecture

Main-process only:
- OpenAI SDK calls
- ElevenLabs runtime TTS requests
- speech process management
- exports and provider status checks

Renderer:
- pure presentation + interaction
- IPC-driven provider actions
- no direct secrets or SDK usage

Suggested service boundaries:
- `study-pipeline`
- `speech-service`
- `study-buddy-service`
- `provider-status`
- `reader-progress` (new)
- `buddy-notes-service` (new)

## Release Acceptance Criteria

- The target arXiv paper loads with all top-level chapters through `Conclusion`.
- The active chapter can be spoken with ElevenLabs when configured.
- If ElevenLabs fails, the app falls back and says so clearly.
- Playback progress visibly highlights the active reading text.
- User notes and Study Buddy notes are both visible for the active chapter.
- Study Buddy actions fail clearly when `OPENAI_API_KEY` is missing.
- Personalized recap includes protagonist + grounded notes.
- DOCX export includes notes and recap content for selected chapters.
- `npm test` passes.
- `npm run test:e2e` passes.
- `npm run test:mutation` exists and is documented, with survivor-driven backlog follow-up.
