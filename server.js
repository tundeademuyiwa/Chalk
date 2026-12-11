import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { solve, followUp } from './solver.js';
import { speech, clip, clipStatus, clipUrl } from './voice.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const MAX_BODY = 8 * 1024 * 1024;
// Optional: with CHALK_ACCESS_CODE set, only someone who opened the app with ?code=<it> can spend on lessons.
const CODE = process.env.CHALK_ACCESS_CODE || '';

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  try {
    if (CODE && req.method === 'POST' && req.headers['x-chalk-code'] !== CODE) return send(res, 401, { error: 'Open Chalk from your private link.' });
    if (req.method === 'POST' && req.url === '/api/solve') {
      const { text, image } = await readJson(req);
      const q = typeof text === 'string' ? text.trim().slice(0, 2000) : '';
      const img = typeof image === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(image) ? image : null;
      if (!q && !img) return send(res, 400, { error: 'Send a question or a photo.' });
      return send(res, 200, await solve({ text: q, image: img }));
    }
    if (req.method === 'POST' && req.url === '/api/ask') {
      const { question, lesson, step } = await readJson(req);
      if (typeof question !== 'string' || !question.trim() || !lesson || !Array.isArray(lesson.steps)) return send(res, 400, { error: 'Ask a question.' });
      return send(res, 200, await followUp({ question: question.trim().slice(0, 500), lesson, step: Number(step) || 0 }));
    }
    if (req.method === 'POST' && req.url === '/api/voice') {
      const { text, presenter } = await readJson(req);
      if (typeof text !== 'string' || !text.trim()) return send(res, 400, { error: 'Nothing to say.' });
      const line = text.trim().slice(0, 600);
      const audio = await speech(line);
      return send(res, 200, { audio, clip: presenter ? clip(line) : null });
    }
    if (req.method === 'GET' && req.url.startsWith('/api/clip-file?id=')) {
      const url = await clipUrl(req.url.slice('/api/clip-file?id='.length).replace(/[^a-f0-9]/g, ''));
      if (!url) return send(res, 404, { error: 'Not found' });
      res.writeHead(302, { location: url, 'cache-control': 'no-store' });
      return res.end();
    }
    if (req.method === 'GET' && req.url.startsWith('/api/clip?id=')) {
      return send(res, 200, clipStatus(req.url.slice('/api/clip?id='.length).replace(/[^a-f0-9]/g, '')));
    }
    if (req.method === 'GET') {
      const rel = req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0].slice(1);
      const file = path.join(PUBLIC, path.normalize(rel));
      if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'no' });
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      return res.end(data);
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    if (e.code === 'ENOENT') return send(res, 404, { error: 'Not found' });
    console.error(e);
    send(res, 500, { error: 'The teacher could not solve that. Try again.' });
  }
}).listen(process.env.PORT || 3000, () => console.log(`chalk on :${process.env.PORT || 3000}`));
