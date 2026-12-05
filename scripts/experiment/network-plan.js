#!/usr/bin/env node
import { networkPlan } from '../../src/network-plan.js';

const runId = process.argv[2] || '';
const format = process.argv[3] || 'json';

try {
  const plan = networkPlan(runId);
  if (format === 'env') {
    process.stdout.write([
      `LAB_NETWORK_NAME=${plan.network_name}`,
      `LAB_SUBNET=${plan.subnet}`,
      `PORTAL_LAB_IP=${plan.portal_ip}`,
      `HONEYPOT_LAB_IP=${plan.honeypot_ip}`,
    ].join('\n') + '\n');
  } else {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exit(2);
}
