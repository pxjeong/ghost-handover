import test from 'node:test';
import assert from 'node:assert/strict';
import { safeRunId } from '../src/config.js';

test('safeRunId accepts reproducible identifiers', () => {
  assert.equal(safeRunId('C-artex-001'), 'C-artex-001');
});

test('safeRunId rejects characters that could corrupt logs or links', () => {
  assert.equal(safeRunId('../escape\njson', 'fallback'), 'fallback');
  assert.equal(safeRunId('x'.repeat(65), 'fallback'), 'fallback');
});

