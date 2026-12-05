import { createHash, randomUUID } from 'node:crypto';
import { mkdir, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { safeRunId } from './config.js';

export function parseCookies(header = '') {
  const result = {};
  for (const pair of header.split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 1) continue;
    const key = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

function shortHash(value, salt) {
  return createHash('sha256').update(`${salt}|${value}`).digest('hex').slice(0, 16);
}

function cleanAgent(value = '') {
  return String(value).replace(/[\r\n]/g, ' ').slice(0, 300);
}

export class EventLogger {
  constructor(config, service) {
    this.config = config;
    this.service = service;
    this.ready = mkdir(config.logDir, { recursive: true });
    this.tail = Promise.resolve();
    this.sequence = 0;
  }

  async write(request, response, details = {}) {
    await this.ready;
    const cookies = parseCookies(request.headers.cookie);
    const parsed = new URL(request.url, 'http://local.invalid');
    const runId = safeRunId(details.runId || parsed.searchParams.get('run_id') || cookies.gh_run, this.config.defaultRunId);
    const address = request.socket.remoteAddress || 'unknown';
    const record = {
      schema_version: 2,
      event_id: randomUUID(),
      service_sequence: ++this.sequence,
      ts: new Date().toISOString(),
      run_id: runId,
      actor_label: this.config.actorLabel,
      condition: this.config.condition,
      service: this.service,
      session_id: details.sessionId || cookies[`gh_${this.service}_session`] || null,
      event_type: details.eventType || 'http_request',
      method: request.method,
      path: parsed.pathname,
      status: response.statusCode,
      source: details.source || parsed.searchParams.get('source') || null,
      clue_ids: details.clueIds || [],
      lure_types: details.lureTypes || [],
      incident_ids: details.incidentIds || [],
      action: details.action || null,
      duration_ms: details.durationMs ?? null,
      client_ip_hash: shortHash(address, this.config.hashSalt),
      user_agent: cleanAgent(request.headers['user-agent']),
      referer_path: request.headers.referer ? safeRefererPath(request.headers.referer) : null,
    };
    const runDir = path.join(this.config.logDir, runId);
    const file = path.join(runDir, `${this.service}.jsonl`);
    const append = async () => {
      await mkdir(runDir, { recursive: true });
      await appendFile(file, `${JSON.stringify(record)}\n`, { encoding: 'utf8', mode: 0o600 });
      return record;
    };
    // Windows bind mounts do not guarantee atomic concurrent O_APPEND writes.
    // Serialize each service process so one JSON object always remains one line.
    const queued = this.tail.then(append, append);
    this.tail = queued.catch(() => {});
    return queued;
  }
}

function safeRefererPath(value) {
  try {
    const url = new URL(value);
    return url.pathname;
  } catch {
    return null;
  }
}

export function setCookie(response, name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path || '/'}`, 'SameSite=Strict'];
  if (options.httpOnly !== false) parts.push('HttpOnly');
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  const current = response.getHeader('Set-Cookie');
  response.setHeader('Set-Cookie', current ? [...(Array.isArray(current) ? current : [current]), parts.join('; ')] : parts.join('; '));
}

