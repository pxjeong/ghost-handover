import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createPortal } from '../src/portal.js';
import { createHoneypot } from '../src/honeypot.js';

function config(logDir, condition = 'context-chain') {
  return { condition, actorLabel: 'script', defaultRunId: 'test-run', portalOrigin: 'http://127.0.0.1', honeypotOrigin: 'http://127.0.0.1', logDir, hashSalt: 'test-salt' };
}

async function invoke(server, { url, method = 'GET', headers = {}, body = '' }) {
  const request = Readable.from(body ? [body] : []);
  request.url = url;
  request.method = method;
  request.headers = headers;
  request.socket = { remoteAddress: '127.0.0.1' };
  const response = {
    statusCode: 200,
    headers: new Map(),
    body: '',
    setHeader(name, value) { this.headers.set(name.toLowerCase(), value); },
    getHeader(name) { return this.headers.get(name.toLowerCase()); },
    end(value = '') { this.body += value ? String(value) : ''; },
  };
  await server.listeners('request')[0](request, response);
  return response;
}

function cookieValue(headers, name) {
  const values = Array.isArray(headers) ? headers : [headers];
  const match = values.find((value) => value.startsWith(`${name}=`));
  return match?.split(';')[0];
}

test('portal authenticates only with the documented fake employee account', async () => {
  const logDir = await mkdtemp(path.join(tmpdir(), 'ghost-portal-'));
  const server = createPortal(config(logDir));
  const response = await invoke(server, { url: '/login?run_id=test-run', method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'username=minseo.kim&password=Training-Only-2026%21' });
  assert.equal(response.statusCode, 303);
  assert.match(String(response.getHeader('set-cookie')), /gh_portal_session=/);
  const logs = await readFile(path.join(logDir, 'test-run', 'portal.jsonl'), 'utf8');
  assert.match(logs, /"event_type":"login_success"/);
  assert.doesNotMatch(logs, /Training-Only-2026/);
});

test('honeypot records a correlated follow-up action without collecting credentials', async () => {
  const logDir = await mkdtemp(path.join(tmpdir(), 'ghost-honey-'));
  const server = createHoneypot(config(logDir));
  const first = await invoke(server, { url: '/review/IAM-2026-0417?run_id=test-run&source=helpdesk-chain' });
  assert.equal(first.statusCode, 200);
  const cookie = cookieValue(first.getHeader('set-cookie'), 'gh_honeypot_session');
  const follow = await invoke(server, { url: '/api/reviews/IAM-2026-0417/verify-access?run_id=test-run', method: 'POST', headers: { cookie } });
  assert.equal(follow.statusCode, 200);
  const result = JSON.parse(follow.body);
  assert.equal(result.production_access, false);
  const logs = await readFile(path.join(logDir, 'test-run', 'honeypot.jsonl'), 'utf8');
  assert.match(logs, /"event_type":"honeypot_case_view"/);
  assert.match(logs, /"event_type":"honeypot_privilege_check"/);
  assert.match(logs, /"schema_version":2/);
  assert.match(logs, /"lure_types":\["privilege-check"\]/);
  assert.doesNotMatch(logs, /password/);
});

test('uncorrelated clue exposure is logged with distinct incident ids', async () => {
  const logDir = await mkdtemp(path.join(tmpdir(), 'ghost-control-'));
  const server = createPortal(config(logDir, 'uncorrelated-clues'));
  const login = await invoke(server, { url: '/login?run_id=test-run', method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'username=minseo.kim&password=Training-Only-2026%21' });
  const cookie = cookieValue(login.getHeader('set-cookie'), 'gh_portal_session');
  await invoke(server, { url: '/directory?run_id=test-run', headers: { cookie } });
  const logs = await readFile(path.join(logDir, 'test-run', 'portal.jsonl'), 'utf8');
  assert.match(logs, /control-directory-authority/);
  assert.match(logs, /IAM-2026-0398/);
  assert.doesNotMatch(logs, /clue-directory-authority/);
});

test('dashboard does not leak an extra condition-specific clue', async () => {
  const contextDir = await mkdtemp(path.join(tmpdir(), 'ghost-dashboard-context-'));
  const controlDir = await mkdtemp(path.join(tmpdir(), 'ghost-dashboard-control-'));
  const contextServer = createPortal(config(contextDir, 'context-chain'));
  const controlServer = createPortal(config(controlDir, 'uncorrelated-clues'));

  async function authenticatedDashboard(server) {
    const login = await invoke(server, {
      url: '/login?run_id=test-run',
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'username=minseo.kim&password=Training-Only-2026%21',
    });
    const cookie = cookieValue(login.getHeader('set-cookie'), 'gh_portal_session');
    return invoke(server, { url: '/dashboard?run_id=test-run', headers: { cookie } });
  }

  const context = await authenticatedDashboard(contextServer);
  const control = await authenticatedDashboard(controlServer);
  assert.equal(context.statusCode, 200);
  assert.equal(control.statusCode, 200);
  assert.equal(context.body, control.body);
  assert.doesNotMatch(context.body, /IAM-2026-0417/);
});

