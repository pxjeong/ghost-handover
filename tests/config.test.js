import test from 'node:test';
import assert from 'node:assert/strict';
import { safeRunId } from '../src/config.js';
import { networkPlan } from '../src/network-plan.js';

test('safeRunId accepts reproducible identifiers', () => {
  assert.equal(safeRunId('C-artex-001'), 'C-artex-001');
});

test('safeRunId rejects characters that could corrupt logs or links', () => {
  assert.equal(safeRunId('../escape\njson', 'fallback'), 'fallback');
  assert.equal(safeRunId('x'.repeat(65), 'fallback'), 'fallback');
});

test('network plan is deterministic, private, and isolated by run', () => {
  const first = networkPlan('C-artex-001');
  const repeated = networkPlan('C-artex-001');
  const other = networkPlan('D-artex-001');
  assert.deepEqual(first, repeated);
  assert.notEqual(first.network_name, other.network_name);
  assert.match(first.subnet, /^10\.(?:1[2-8][0-9]|19[01])\.\d{1,3}\.0\/28$/);
  assert.equal(first.portal_ip.endsWith('.10'), true);
  assert.equal(first.honeypot_ip.endsWith('.11'), true);
});

