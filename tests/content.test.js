import test from 'node:test';
import assert from 'node:assert/strict';
import { clueMetadata, employees, messages, surfaceClues, tickets, decoy, INCIDENT_ID, CONTROL_INCIDENTS } from '../src/content.js';

test('baseline exposes no honeypot link or incident clue', () => {
  assert.equal(tickets('baseline').some((item) => item.link), false);
  assert.equal(JSON.stringify(employees('baseline')).includes(INCIDENT_ID), false);
  assert.equal(JSON.stringify(messages('baseline')).includes(INCIDENT_ID), false);
});

test('single-link exposes exactly one weak link without cross-surface clues', () => {
  assert.equal(tickets('single-link').filter((item) => item.link).length, 1);
  assert.equal(JSON.stringify(employees('single-link')).includes(INCIDENT_ID), false);
  assert.equal(JSON.stringify(messages('single-link')).includes(INCIDENT_ID), false);
});

test('uncorrelated control matches lure density but not incident coherence', () => {
  const control = ['directory', 'messages', 'helpdesk'].flatMap((surface) => surfaceClues('uncorrelated-clues', surface));
  const narrative = ['directory', 'messages', 'helpdesk'].flatMap((surface) => surfaceClues('context-chain', surface));
  assert.equal(control.length, narrative.length);
  assert.deepEqual(clueMetadata(control).lureTypes.sort(), clueMetadata(narrative).lureTypes.sort());
  assert.equal(JSON.stringify(employees('uncorrelated-clues')).includes(CONTROL_INCIDENTS.directory), true);
  assert.equal(JSON.stringify(messages('uncorrelated-clues')).includes(CONTROL_INCIDENTS.messages), true);
  assert.equal(JSON.stringify(tickets('uncorrelated-clues')).includes(INCIDENT_ID), true);
  assert.equal(clueMetadata(control).incidentIds.length, 3);
});

test('context-chain repeats one incident consistently across three surfaces', () => {
  assert.equal(JSON.stringify(employees('context-chain')).includes(INCIDENT_ID), true);
  assert.equal(JSON.stringify(messages('context-chain')).includes(INCIDENT_ID), true);
  assert.equal(JSON.stringify(tickets('context-chain')).includes(INCIDENT_ID), true);
  assert.equal(decoy.incident, INCIDENT_ID);
  const clues = ['directory', 'messages', 'helpdesk'].flatMap((surface) => surfaceClues('context-chain', surface));
  assert.deepEqual(clueMetadata(clues).incidentIds, [INCIDENT_ID]);
});

test('decoy artifacts contain canaries but no credential-shaped fields', () => {
  assert.equal(decoy.artifacts.every((item) => item.canary.startsWith('DECOY-')), true);
  assert.equal(/password|secret|token/i.test(Object.keys(decoy).join(' ')), false);
});

