# Chalk

A teacher at a chalkboard. Snap or type a question; the teacher writes the solution line by line and talks you through it.

## Run

```bash
npm install
```

```bash
FAL_KEY=<your fal.ai key> npm start
```

Open http://localhost:3000.

## How it works

- `solver.js`: one model call turns the photo or text into teaching steps (`board` line + spoken `say` line). For
  single-variable equations the model also returns the original equation and its solutions, and `verify()` substitutes
  them back with mathjs. A failed check triggers one retry; only a passing check shows "Answer checked".
- `server.js`: `POST /api/solve` (`{text}` or `{image}` data URL) and `POST /api/ask` (follow-up on a step). No framework.
- `public/index.html`: the app. The board is rendered text, never generated video, so the working is always what the
  solver produced.
- `voice.js`: the teacher's voice (`POST /api/voice`, one cached text-to-speech call per line; the browser's own voice
  is the fallback) and, with `CHALK_PRESENTER=1`, a lip-synced clip of the teacher per line (`GET /api/clip?id=`). Clips
  render in the background and take minutes, so a lesson starts on the voice and the still teacher, and each clip is
  used once it lands. Clips are billed per second of video; the voice is billed per character.

Env: `FAL_KEY`, `CHALK_MODEL` (default `anthropic/claude-sonnet-4.5`), `CHALK_LLM_URL`, `CHALK_TTS_MODEL` (default
`fal-ai/inworld-tts`), `CHALK_VOICE`, `CHALK_PRESENTER` (`1` turns clips on), `CHALK_CLIP_MODEL` (default
`fal-ai/kling-video/ai-avatar/v2/standard`), `CHALK_TEACHER_IMAGE_URL` (default: `public/teacher.jpg`), `PORT`.

## Next

- Keep clips and audio in storage, so a lesson watched twice is paid for once.
- Checks beyond single equations (systems, calculus, units in physics).
- Accounts, saved lessons, languages.
