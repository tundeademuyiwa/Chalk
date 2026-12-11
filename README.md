# Chalk

A teacher at a chalkboard. Snap or type a question; the teacher writes the solution line by line and talks you through it.

## Run

```bash
npm install
```

```bash
FAL_KEY=<your fal.ai key> REACTOR_API_KEY=<your Reactor key> npm start
```

Open http://localhost:3000.

## How it works

- `solver.js`: one model call turns the photo or text into teaching steps (`board` line + spoken `say` line). For
  single-variable equations the model also returns the original equation and its solutions, and `verify()` substitutes
  them back with mathjs. A failed check triggers one retry; only a passing check shows "Answer checked".
- `server.js`: `POST /api/solve` (`{text}` or `{image}` data URL) and `POST /api/ask` (follow-up on a step). No framework.
- `public/index.html`: the app. The board is rendered text, never generated video, so the working is always what the
  solver produced.
- `voice.js`: the presenter and the voice. For each line, Pika on Reactor (`reactor/pika-h3-flex`) makes a short clip
  of the teacher saying it, from her photo (`public/teacher.jpg`) and a sample of her voice
  (`public/teacher-voice.mp3`). A clip takes seconds. Each one is transcribed before use: a clip that did not say the
  line is dropped, and playback stops where the line ends. The same line as plain text to speech (`POST /api/voice`) is
  the fallback when a clip is late, fails, or the line is too long for one clip; the browser's own voice is the last
  resort. `GET /api/clip?id=` reports a clip, `GET /api/clip-file?id=` redirects to a fresh download link.

Env: `FAL_KEY`, `CHALK_MODEL` (default `anthropic/claude-sonnet-4.5`), `CHALK_LLM_URL`, `CHALK_TTS_MODEL` (default
`fal-ai/inworld-tts`), `CHALK_VOICE`, `REACTOR_API_KEY` (presenter clips are on when it is set; `CHALK_PRESENTER=0` turns them off),
`CHALK_CLIP_MODEL` (default `reactor/pika-h3-flex`), `CHALK_ACCESS_CODE` (when set, lessons only work from a link
opened as `/?code=<it>`), `PORT`.

## Deploy

Any Node host works: start command `npm start`, it listens on `PORT`. Set `FAL_KEY` and `REACTOR_API_KEY`, and
`CHALK_ACCESS_CODE` while the link is not meant for the public.

## Next

- Keep clips and audio in storage, so a lesson watched twice is paid for once (Reactor keeps results 48 hours).
- Reactor allows about 10 new clips a minute per account by default; ask for more before real traffic.
- Checks beyond single equations (systems, calculus, units in physics).
- Accounts, saved lessons, languages.
