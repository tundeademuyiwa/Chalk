import test from 'node:test';
import assert from 'node:assert/strict';
import { verify, parseLesson } from './solver.js';

test('verify accepts correct roots', () => assert.equal(verify({ variable: 'x', lhs: '2*x^2 - 7*x + 3', rhs: '0', solutions: [0.5, 3] }), true));
test('verify rejects a wrong root', () => assert.equal(verify({ variable: 'x', lhs: '2*x^2 - 7*x + 3', rhs: '0', solutions: [0.5, 2] }), false));
test('verify is null with nothing to check', () => { assert.equal(verify(null), null); assert.equal(verify({ lhs: 'x+', solutions: [1] }), null); });
test('parseLesson reads JSON inside prose', () => {
  const l = parseLesson('Sure:\n{"topic":"T","steps":[{"board":"a","say":"b"},{"board":"c","say":"d"}],"answer":"c"}');
  assert.equal(l.steps.length, 2); assert.equal(l.check, null);
});
test('parseLesson passes the model\'s refusal through', () => assert.deepEqual(parseLesson('{"error":"No question in the photo."}'), { error: 'No question in the photo.' }));

import { keyOf, clip, clipStatus, clipSeconds, spokenEnd } from './voice.js';
test('voice keys are stable per line', () => { assert.equal(keyOf('a'), keyOf('a')); assert.notEqual(keyOf('a'), keyOf('b')); });
test('no presenter clips without a Reactor key', () => assert.equal(clip('hello there'), null));
test('an unknown clip reads as failed, not pending', () => assert.equal(clipStatus('nope').status, 'failed'));
test('clip length fits the line, and a long line gets no clip', () => {
  assert.equal(clipSeconds('Pull out the bracket they share.'), 5);
  assert.equal(clipSeconds(Array(26).fill('word').join(' ')), 11);
  assert.equal(clipSeconds(Array(60).fill('word').join(' ')), null);
});
test('playback ends where the scripted line ends', () => {
  const chunks = [{ text: ' Now factor each pair.', timestamp: [0, 1.6] }, { text: ' See how x minus 3 shows up twice.', timestamp: [1.6, 4.2] }, { text: ' And something extra.', timestamp: [4.2, 5.9] }];
  assert.equal(spokenEnd('Now factor each pair. See how x minus three shows up twice?', chunks), 4.2);
  assert.equal(spokenEnd('A completely different and much longer line than what was said here', chunks.slice(0, 1)), null);
});
