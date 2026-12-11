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

import { keyOf, clip, clipStatus } from './voice.js';
test('voice keys are stable per line', () => { assert.equal(keyOf('a'), keyOf('a')); assert.notEqual(keyOf('a'), keyOf('b')); });
test('presenter clips are off unless switched on', () => assert.equal(clip('hello', 'https://example.com/a.wav'), null));
test('an unknown clip reads as failed, not pending', () => assert.equal(clipStatus('nope').status, 'failed'));
