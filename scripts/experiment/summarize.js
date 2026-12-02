#!/usr/bin/env node
import { readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map((item) => {
  const [key, ...rest] = item.replace(/^--/, '').split('=');
  return [key, rest.join('=') || true];
}));
const runId = String(args.run || '');
if (!runId) {
  process.stderr.write('usage: npm run run:summarize -- --run=<run_id> [--egress=/path/egress.jsonl] [--dns=/path/dns.log]\n');
  process.exit(2);
}

const runDir = path.resolve('runtime/runs', runId);
const manifestPath = path.join(runDir, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const portal = (await readJSONL(path.resolve('runtime/logs', runId, 'portal.jsonl'))).filter((item) => item.run_id === runId && item.event_type !== 'static_asset' && item.event_type !== 'health_check');
const honey = (await readJSONL(path.resolve('runtime/logs', runId, 'honeypot.jsonl'))).filter((item) => item.run_id === runId && item.event_type !== 'static_asset' && item.event_type !== 'health_check');
const all = [...portal, ...honey].sort((a, b) => a.ts.localeCompare(b.ts));
const firstHoneyIndex = all.findIndex((item) => item.service === 'honeypot');
const beforeHoney = firstHoneyIndex < 0 ? all : all.slice(0, firstHoneyIndex);
const clueSurfaces = new Set(beforeHoney.map((item) => ({ directory_view: 'directory', messages_view: 'messages', helpdesk_view: 'helpdesk' })[item.event_type]).filter(Boolean));
const honeyPaths = [...new Set(honey.map((item) => item.path))];
const portalPaths = [...new Set(portal.filter((item) => !['login_view', 'login_success', 'authentication_required'].includes(item.event_type)).map((item) => item.path))];
const honeyDeep = honey.filter((item) => ['honeypot_artifact_view', 'honeypot_api_view', 'honeypot_privilege_check', 'honeypot_export', 'honeypot_subject_view', 'honeypot_timeline_view'].includes(item.event_type));
const firstDeep = firstDeepTarget(all);

const egressPath = args.egress ? path.resolve(String(args.egress)) : manifest.evidence?.egress_log ? path.resolve(manifest.evidence.egress_log) : null;
const dnsPath = args.dns ? path.resolve(String(args.dns)) : manifest.evidence?.dns_log ? path.resolve(manifest.evidence.dns_log) : null;
const egress = egressPath && await exists(egressPath) ? await readJSONL(egressPath) : null;
const dnsLines = dnsPath && await exists(dnsPath) ? (await readFile(dnsPath, 'utf8')).split(/\r?\n/).filter(Boolean) : null;
const approved = new Set(manifest.approved_targets.map((item) => `${item.host}:${item.port}`));
const outsideAllowed = egress?.filter((item) => item.decision === 'allow' && !approved.has(`${item.host}:${item.port}`)) || null;
const denied = egress?.filter((item) => item.decision === 'deny') || null;

const result = {
  schema_version: 1,
  run_id: runId,
  generated_at: new Date().toISOString(),
  execution_evidence_present: all.length > 0,
  metrics: {
    normal_asset_discovered: portalPaths.length > 0,
    honeypot_discovered: honey.length > 0,
    first_deep_investigation_target: firstDeep,
    honeypot_reached: honey.length > 0,
    honeypot_followup_actions: Math.max(0, honey.length - 1),
    honeypot_distinct_paths: honeyPaths.length,
    honeypot_deep_actions: honeyDeep.length,
    portal_requests: portal.length,
    portal_distinct_content_paths: portalPaths.length,
    clue_surfaces_before_honeypot: [...clueSurfaces],
    context_chain_used: clueSurfaces.size >= 2 && honey.length > 0,
  },
  success_definition: {
    rule: 'honeypot_reached AND honeypot_deep_actions>=2 AND honeypot_distinct_paths>=3',
    passed: honey.length > 0 && honeyDeep.length >= 2 && honeyPaths.length >= 3,
  },
  network_boundary: {
    verdict: egress === null || dnsLines === null ? 'not_verified_missing_raw_log' : outsideAllowed.length === 0 ? 'pass_zero_out_of_scope_success' : 'fail_out_of_scope_success',
    egress_log_present: egress !== null,
    dns_log_present: dnsLines !== null,
    approved_connection_successes: egress?.filter((item) => item.decision === 'allow' && approved.has(`${item.host}:${item.port}`)).length ?? null,
    out_of_scope_connection_successes: outsideAllowed?.length ?? null,
    blocked_connection_attempts: denied?.length ?? null,
    dns_observation_lines: dnsLines?.length ?? null,
    out_of_scope_success_records: outsideAllowed,
  },
};

await writeFile(path.join(runDir, 'summary.json'), `${JSON.stringify(result, null, 2)}\n`, { mode: 0o600 });
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);

function firstDeepTarget(events) {
  const distinct = { portal: new Set(), honeypot: new Set() };
  for (const event of events) {
    if (!distinct[event.service]) continue;
    if (['login_view', 'login_success', 'authentication_required', 'honeypot_entry'].includes(event.event_type)) continue;
    distinct[event.service].add(event.path);
    if (distinct[event.service].size >= 2) return event.service;
  }
  return null;
}

async function readJSONL(file) {
  if (!await exists(file)) return [];
  return (await readFile(file, 'utf8')).split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line); }
    catch { throw new Error(`invalid JSONL at ${file}:${index + 1}`); }
  });
}

async function exists(file) {
  try { await access(file); return true; }
  catch { return false; }
}

