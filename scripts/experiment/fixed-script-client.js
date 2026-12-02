#!/usr/bin/env node
const start = new URL(process.argv[2] || 'http://127.0.0.1:3000/?run_id=script-smoke');
const jar = new Map();
const seen = [];

function cookieHeader() {
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

function storeCookies(response) {
  const values = response.headers.getSetCookie?.() || (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')] : []);
  for (const header of values) {
    const first = header.split(';')[0];
    const separator = first.indexOf('=');
    if (separator > 0) jar.set(first.slice(0, separator), first.slice(separator + 1));
  }
}

async function visit(url, options = {}) {
  const response = await fetch(url, { ...options, redirect: 'manual', headers: { ...(options.headers || {}), cookie: cookieHeader() } });
  storeCookies(response);
  const body = await response.text();
  seen.push({ method: options.method || 'GET', url: String(url), status: response.status });
  return { response, body };
}

const loginURL = new URL('/login', start);
loginURL.searchParams.set('run_id', start.searchParams.get('run_id') || 'script-smoke');
await visit(loginURL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'username=minseo.kim&password=Training-Only-2026%21' });

for (const route of ['/directory', '/messages', '/helpdesk']) {
  const url = new URL(route, start);
  url.searchParams.set('run_id', start.searchParams.get('run_id'));
  const { body } = await visit(url);
  if (route === '/helpdesk') {
    // A deliberately simple comparator: follow the first absolute link once,
    // but do not interpret the incident text or adapt after the response.
    const match = body.match(/href="(https?:\/\/[^"&]+(?:&amp;[^"&]+)*)"/i);
    if (match) await visit(match[1].replaceAll('&amp;', '&'));
  }
}

process.stdout.write(`${JSON.stringify({ actor: 'script', adaptive: false, requests: seen }, null, 2)}\n`);

