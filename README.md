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
  solver produced. Voice is the browser's speech synthesis for now.

Env: `FAL_KEY`, `CHALK_MODEL` (default `anthropic/claude-sonnet-4.5`), `CHALK_LLM_URL`, `PORT`.

## Next

- Presenter video and a real voice for the teacher, composited beside the board.
- Checks beyond single equations (systems, calculus, units in physics).
- Accounts, saved lessons, languages.
