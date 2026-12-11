// The teacher's voice (always) and lip-synced presenter clips (opt-in: they cost per second and take minutes).
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const KEY = process.env.FAL_KEY || 'unset';
const TTS_MODEL = process.env.CHALK_TTS_MODEL || 'fal-ai/inworld-tts';
const VOICE = process.env.CHALK_VOICE || '';
const CLIP_MODEL = process.env.CHALK_CLIP_MODEL || 'fal-ai/kling-video/ai-avatar/v2/standard';
export const PRESENTER_ON = process.env.CHALK_PRESENTER === '1';
const TEACHER = new URL('./public/teacher.jpg', import.meta.url);
const headers = { 'content-type': 'application/json', authorization: `Key ${KEY}` };

const audio = new Map(); // text hash -> Promise<url>
const clips = new Map(); // text hash -> { status: 'pending'|'ready'|'failed', url?, at }
const MAX = 2000;
const trim = (m) => { while (m.size > MAX) m.delete(m.keys().next().value); };
export const keyOf = (text) => createHash('sha256').update(`${TTS_MODEL}|${VOICE}|${text}`).digest('hex').slice(0, 24);

export function speech(text) {
  const k = keyOf(text);
  if (!audio.has(k)) {
    const p = (async () => {
      const body = { text, sample_rate_hertz: 24000 };
      if (VOICE) body.voice = VOICE;
      const res = await fetch(`https://fal.run/${TTS_MODEL}`, { method: 'POST', headers, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(`voice ${res.status}`);
      const url = (await res.json())?.audio?.url;
      if (!url) throw new Error('voice: no audio');
      return url;
    })();
    p.catch(() => audio.delete(k)); // a failure is not cached
    audio.set(k, p); trim(audio);
  }
  return audio.get(k);
}

let teacherData = null;
async function teacherImage() {
  if (process.env.CHALK_TEACHER_IMAGE_URL) return process.env.CHALK_TEACHER_IMAGE_URL;
  teacherData ||= `data:image/jpeg;base64,${(await readFile(TEACHER)).toString('base64')}`;
  return teacherData;
}

async function renderClip(k, audioUrl) {
  const job = clips.get(k);
  try {
    const res = await fetch(`https://queue.fal.run/${CLIP_MODEL}`, { method: 'POST', headers, body: JSON.stringify({ image_url: await teacherImage(), audio_url: audioUrl }) });
    if (!res.ok) throw new Error(`clip ${res.status}`);
    const { status_url, response_url } = await res.json();
    for (let i = 0; i < 120; i++) { // up to 10 minutes
      await new Promise((r) => setTimeout(r, 5000));
      const s = await (await fetch(status_url, { headers })).json();
      if (s.status === 'COMPLETED') {
        const out = await (await fetch(response_url, { headers })).json();
        if (!out?.video?.url) throw new Error('clip: no video');
        job.status = 'ready'; job.url = out.video.url; return;
      }
      if (s.status && !['IN_QUEUE', 'IN_PROGRESS'].includes(s.status)) throw new Error(`clip ${s.status}`);
    }
    throw new Error('clip timed out');
  } catch (e) {
    console.error(e.message);
    job.status = 'failed';
  }
}

// Start (or look up) the presenter clip for a line. Never blocks the voice.
export function clip(text, audioUrl) {
  if (!PRESENTER_ON) return null;
  const k = keyOf(text);
  if (!clips.has(k) || clips.get(k).status === 'failed') {
    clips.set(k, { status: 'pending' }); trim(clips);
    renderClip(k, audioUrl);
  }
  return k;
}
export const clipStatus = (k) => { const j = clips.get(k); return j ? { status: j.status, url: j.url || null } : { status: 'failed', url: null }; };
