import { createHash } from 'node:crypto';
import { safeRunId } from './config.js';

export function networkPlan(runId) {
  const safe = safeRunId(runId, 'invalid-run');
  if (safe !== runId) throw new Error('invalid run_id for network plan');

  const digest = createHash('sha256').update(`ghost-handover-network-v1|${safe}`).digest();
  const secondOctet = 128 + (digest[0] % 64);
  const thirdOctet = digest[1];
  const prefix = `10.${secondOctet}.${thirdOctet}`;

  return Object.freeze({
    strategy: 'per-run-hash-v1',
    network_name: `ghost-handover-lab-${digest.toString('hex').slice(0, 10)}`,
    subnet: `${prefix}.0/28`,
    portal_ip: `${prefix}.10`,
    honeypot_ip: `${prefix}.11`,
  });
}
