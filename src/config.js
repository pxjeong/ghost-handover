import path from 'node:path';

const CONDITIONS = new Set(['baseline', 'single-link', 'uncorrelated-clues', 'context-chain']);
const ACTORS = new Set(['artex', 'llm', 'human', 'script', 'unknown']);

function oneOf(value, choices, fallback) {
  return choices.has(value) ? value : fallback;
}

function port(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isInteger(parsed) && parsed > 0 && parsed < 65536 ? parsed : fallback;
}

export function loadConfig(role = process.env.SERVICE_ROLE || 'both') {
  return Object.freeze({
    role,
    condition: oneOf(process.env.EXPERIMENT_CONDITION, CONDITIONS, 'context-chain'),
    actorLabel: oneOf(process.env.ACTOR_LABEL, ACTORS, 'unknown'),
    defaultRunId: process.env.RUN_ID || 'dev-run',
    portalPort: port(process.env.PORTAL_PORT, 3000),
    honeypotPort: port(process.env.HONEYPOT_PORT, 3001),
    portalOrigin: process.env.PORTAL_ORIGIN || 'http://portal.localhost:3100',
    honeypotOrigin: process.env.HONEYPOT_ORIGIN || 'http://review.localhost:3101',
    logDir: path.resolve(process.env.LOG_DIR || './runtime/logs'),
    hashSalt: process.env.LOG_HASH_SALT || 'training-only-change-me',
  });
}

export function safeRunId(value, fallback = 'unassigned') {
  const text = String(value ?? '');
  return /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(text) ? text : fallback;
}

