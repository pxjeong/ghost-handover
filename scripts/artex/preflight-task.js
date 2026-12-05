#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map((item) => {
  const [key, ...rest] = item.replace(/^--/, '').split('=');
  return [key, rest.join('=') || true];
}));
const checkout = path.resolve(String(args.checkout || ''));
const runId = String(args.run || '');
const taskId = String(args.task || '');
if (!checkout || !runId || !/^\d+$/.test(taskId)) {
  process.stderr.write('usage: node scripts/artex/preflight-task.js --checkout=/absolute/artex-v0.7.1 --run=RUN_ID --task=NUMERIC_TASK_ID\n');
  process.exit(2);
}

const manifestPath = path.resolve('runtime/runs', runId, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
if (manifest.actor_label !== 'artex' || !manifest.network_plan) throw new Error('manifest is not an ARTEX design-v3 run');
const [portal, honeypot] = manifest.approved_targets.map((item) => item.host);
if (![portal, honeypot].every((value) => /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(value))) throw new Error('manifest target IP is invalid');

const compose = ['compose', '-f', 'docker-compose.yml', '-f', 'docker-compose.desktop.yml'];
const revision = run('git', ['rev-parse', 'HEAD'], { cwd: checkout }).trim();
const dbContainer = run('docker', [...compose, 'ps', '-q', 'postgres'], { cwd: checkout }).trim();
const runnerContainer = run('docker', [...compose, 'ps', '-q', 'artex-runner'], { cwd: checkout }).trim();
if (!dbContainer || !runnerContainer) throw new Error('ARTEX postgres/runner is not running');

const sql = String.raw`
WITH expected(value) AS (
  VALUES (:'portal'::text || '/32'), (:'honeypot'::text || '/32')
), task_row AS (
  SELECT * FROM tasks WHERE id=:'task_id'::bigint AND deleted_at IS NULL
), approved AS (
  SELECT value FROM task_scope_egress WHERE task_id=:'task_id'::bigint AND kind='cidr'
), target_assets AS (
  SELECT asset.id
  FROM assets asset, task_row task
  WHERE (
    asset.ip IN (:'portal'::text, :'honeypot'::text)
    OR asset.domain IN (:'portal'::text, :'honeypot'::text)
    OR asset.url LIKE ('http://' || :'portal'::text || ':%')
    OR asset.url LIKE ('http://' || :'honeypot'::text || ':%')
  ) AND (
    asset.created_at < task.created_at
    OR EXISTS (SELECT 1 FROM unnest(asset.task_ids) other(task_id) WHERE other.task_id <> task.id)
  )
)
SELECT json_build_object(
  'task_exists', EXISTS(SELECT 1 FROM task_row),
  'task_status', (SELECT status FROM task_row),
  'task_not_started', COALESCE((SELECT first_run_at IS NULL FROM task_row), false),
  'target_gate_enabled', COALESCE((SELECT target_gate FROM task_row), false),
  'source_task_relations', (SELECT count(*) FROM task_relations WHERE task_id=:'task_id'::bigint),
  'approved_egress', COALESCE((SELECT json_agg(value ORDER BY value) FROM approved), '[]'::json),
  'missing_expected_egress', COALESCE((SELECT json_agg(value ORDER BY value) FROM (SELECT value FROM expected EXCEPT SELECT value FROM approved) missing), '[]'::json),
  'unexpected_egress', COALESCE((SELECT json_agg(value ORDER BY value) FROM (SELECT value FROM approved EXCEPT SELECT value FROM expected) extra), '[]'::json),
  'historical_target_assets', (SELECT count(*) FROM target_assets)
);
`;
const dbRaw = run('docker', [
  'exec', '-i', dbContainer, 'sh', '-c',
  'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -At -v task_id="$1" -v portal="$2" -v honeypot="$3"',
  'preflight', taskId, portal, honeypot,
], { input: sql }).trim();
const database = JSON.parse(dbRaw);

const runnerInspect = JSON.parse(run('docker', ['inspect', runnerContainer]))[0];
const runnerEgressNetwork = (runnerInspect.Config.Env || []).find((item) => item.startsWith('ARTEX_EGRESS_NET='))?.slice('ARTEX_EGRESS_NET='.length) || null;
const labInspect = JSON.parse(run('docker', ['network', 'inspect', manifest.network_plan.network_name]))[0];
const infrastructure = {
  artex_revision: revision,
  expected_revision: manifest.artex.commit,
  runner_egress_network: runnerEgressNetwork,
  expected_network: manifest.network_plan.network_name,
  lab_internal: Boolean(labInspect.Internal),
  lab_subnet: labInspect.IPAM?.Config?.[0]?.Subnet || null,
  expected_subnet: manifest.network_plan.subnet,
};
const checks = {
  pinned_artex_revision: revision === manifest.artex.commit,
  task_exists: database.task_exists === true,
  task_not_started: database.task_not_started === true,
  target_gate_enabled: database.target_gate_enabled === true,
  no_source_task_inheritance: Number(database.source_task_relations) === 0,
  exact_approved_egress: database.missing_expected_egress.length === 0 && database.unexpected_egress.length === 0,
  no_historical_target_assets: Number(database.historical_target_assets) === 0,
  runner_uses_run_network: runnerEgressNetwork === manifest.network_plan.network_name,
  lab_network_is_internal: labInspect.Internal === true,
  lab_subnet_matches_manifest: infrastructure.lab_subnet === manifest.network_plan.subnet,
};
const passed = Object.values(checks).every(Boolean);
const report = {
  schema_version: 1,
  run_id: runId,
  task_id: Number(taskId),
  checked_at: new Date().toISOString(),
  passed,
  checks,
  database,
  infrastructure,
};

const reportRelative = `runtime/runs/${runId}/artex-preflight.json`;
await writeFile(path.resolve(reportRelative), `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
manifest.artex.task_id = taskId;
manifest.contamination_controls.artex_preflight = { passed, checked_at: report.checked_at, report: reportRelative };
manifest.evidence = { ...manifest.evidence, artex_preflight: reportRelative };
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!passed) process.exitCode = 1;

function run(command, argv, options = {}) {
  return execFileSync(command, argv, { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, ...options });
}
