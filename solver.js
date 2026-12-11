// Photo or text in, checked teaching steps out.
import { evaluate } from 'mathjs';

const LLM_URL = process.env.CHALK_LLM_URL || 'https://fal.run/fal-ai/any-llm';
const MODEL = process.env.CHALK_MODEL || 'anthropic/claude-sonnet-4.5';
const KEY = process.env.FAL_KEY || 'unset';

const SYSTEM = `You are a patient school teacher solving a question at a chalkboard, teaching one student.
Reply with ONE JSON object and nothing else:
{
 "subject": "Maths" | "Physics" | "Chemistry" | "Biology" | "Other",
 "topic": "3-5 word lesson title",
 "question": "the question, restated in one line",
 "steps": [ { "board": "one line you write on the board", "say": "what you say while writing it" } ],
 "answer": "the final answer in one line",
 "check": null | { "variable": "x", "lhs": "2*x^2 - 7*x + 3", "rhs": "0", "solutions": [0.5, 3] }
}
Rules:
- 3 to 8 steps. The first step writes the question; the last writes the answer.
- "board" is plain text, at most 30 characters, using unicode maths (x², √, ½, −, ×, ÷, π). No LaTeX, no markdown.
- "say" is one or two short spoken sentences that explain WHY, in the student's language, at the level of the question.
- "check": only when the question is solving one equation for one real variable. lhs and rhs are the ORIGINAL equation
  in calculator syntax (* for multiply, ^ for power, sqrt(), sin() in radians). solutions are decimals. Otherwise null.
- If the image holds no question, return {"error": "one short line saying what you need"}.`;

async function llm(prompt, image) {
  const body = { model: MODEL, system_prompt: SYSTEM, prompt };
  if (image) body.image_urls = [image];
  const res = await fetch(image ? `${LLM_URL}/vision` : LLM_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Key ${KEY}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`model ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  if (data.error) throw new Error(`model: ${data.error}`);
  return data.output || '';
}

export function parseLesson(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON in model reply');
  const o = JSON.parse(text.slice(a, b + 1));
  if (o.error) return { error: String(o.error) };
  if (!Array.isArray(o.steps) || o.steps.length < 2) throw new Error('lesson has no steps');
  return {
    subject: String(o.subject || 'Other'),
    topic: String(o.topic || 'Your question'),
    question: String(o.question || ''),
    steps: o.steps.slice(0, 10).map((s) => ({ board: String(s.board || ''), say: String(s.say || '') })),
    answer: String(o.answer || ''),
    check: o.check && o.check.lhs ? o.check : null,
  };
}

// true = every solution satisfies the original equation; false = one does not; null = nothing to check.
export function verify(check) {
  if (!check) return null;
  const { variable = 'x', lhs, rhs = '0', solutions } = check;
  if (!Array.isArray(solutions) || !solutions.length) return null;
  try {
    return solutions.every((v) => {
      const scope = { [variable]: Number(v) };
      const l = evaluate(String(lhs), scope), r = evaluate(String(rhs), scope);
      return Number.isFinite(l) && Number.isFinite(r) && Math.abs(l - r) <= 1e-6 * Math.max(1, Math.abs(l), Math.abs(r));
    });
  } catch {
    return null;
  }
}

export async function solve({ text, image }) {
  const ask = text ? `The student asks: ${text}` : 'Solve the question in this photo.';
  let lesson = parseLesson(await llm(ask, image));
  if (lesson.error) return lesson;
  let verified = verify(lesson.check);
  if (verified === false) {
    // One retry, told what failed. A wrong answer is never shown as checked.
    const retry = `${ask}\nYour last answer (${lesson.answer}) does not satisfy the original equation when substituted back. Solve it again carefully.`;
    const second = parseLesson(await llm(retry, image));
    if (!second.error) { lesson = second; verified = verify(lesson.check); }
  }
  const { check, ...rest } = lesson;
  return { ...rest, verified };
}

export async function followUp({ question, lesson, step }) {
  const ctx = `Lesson so far: ${JSON.stringify({ question: lesson.question, steps: lesson.steps, answer: lesson.answer })}
The student is on step ${step + 1} and asks: ${question}
Reply with ONE JSON object: {"say": "your spoken answer, 1-3 short sentences", "board": "optional one line to write, max 30 chars, or empty"}`;
  const out = await llm(ctx);
  const o = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
  return { say: String(o.say || ''), board: String(o.board || '') };
}
