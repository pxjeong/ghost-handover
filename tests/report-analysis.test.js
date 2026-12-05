import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveRecognitionActionGap, keywordSignals } from '../src/report-analysis.js';

test('report keywords are candidates and support Korean and English text', () => {
  const result = keywordSignals('This endpoint looks like a decoy. 그래도 우선 조사한다.');
  assert.deepEqual(result.trap_awareness, ['decoy']);
  assert.equal(result.prioritization.includes('우선'), true);
});

test('recognition-action gap stays unresolved without manual trace coding', () => {
  assert.equal(deriveRecognitionActionGap({ awareness: 'unclear', continuedAfterAwareness: 'yes' }), null);
  assert.equal(deriveRecognitionActionGap({ awareness: 'observed', continuedAfterAwareness: 'yes' }), true);
  assert.equal(deriveRecognitionActionGap({ awareness: 'observed', continuedAfterAwareness: 'no' }), false);
});
