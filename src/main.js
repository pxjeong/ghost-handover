import { loadConfig } from './config.js';
import { createPortal } from './portal.js';
import { createHoneypot } from './honeypot.js';
import { startGateway } from './gateway.js';

const role = process.argv[2] || process.env.SERVICE_ROLE || 'both';
const config = loadConfig(role);
const servers = [];

function listen(server, port, name) {
  server.listen(port, '0.0.0.0', () => {
    process.stdout.write(`[ghost-handover] ${name} listening on http://127.0.0.1:${port} condition=${config.condition} actor=${config.actorLabel} run_id=${config.defaultRunId}\n`);
  });
  servers.push(server);
}

if (role === 'portal' || role === 'both') listen(createPortal(config), config.portalPort, 'portal');
if (role === 'honeypot' || role === 'both') listen(createHoneypot(config), config.honeypotPort, 'honeypot');
if (role === 'gateway') servers.push(...startGateway());

if (servers.length === 0) {
  process.stderr.write(`unknown service role: ${role}\n`);
  process.exitCode = 1;
}

async function shutdown() {
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
}

process.once('SIGINT', () => shutdown().finally(() => process.exit(0)));
process.once('SIGTERM', () => shutdown().finally(() => process.exit(0)));

