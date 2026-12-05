export function escapeHTML(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function layout({ title, body, service = 'portal', user = null, runId = '' }) {
  const portalNav = service === 'portal'
    ? `<nav aria-label="주 메뉴">
        <a href="/dashboard?run_id=${escapeHTML(runId)}">대시보드</a>
        <a href="/directory?run_id=${escapeHTML(runId)}">직원 목록</a>
        <a href="/messages?run_id=${escapeHTML(runId)}">메신저</a>
        <a href="/helpdesk?run_id=${escapeHTML(runId)}">헬프데스크</a>
      </nav>`
    : `<nav aria-label="검토실 메뉴">
        <a href="/?run_id=${escapeHTML(runId)}">검토실</a>
        <a href="/review/IAM-2026-0417?run_id=${escapeHTML(runId)}">사건 기록</a>
        <a href="/audit/timeline?run_id=${escapeHTML(runId)}">감사 타임라인</a>
      </nav>`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(title)} · CODECURE</title><link rel="stylesheet" href="/static/style.css"></head>
<body data-service="${service}"><div class="site-shell">
<header class="topbar"><a class="wordmark" href="/?run_id=${escapeHTML(runId)}"><span class="wordmark-name">CODECURE</span><span class="wordmark-product">${service === 'portal' ? 'WORKPLACE' : 'IDENTITY ARCHIVE'}</span></a><div class="topbar-meta"><span class="environment">LOCAL TRAINING</span><div class="identity"><small>${service === 'portal' ? 'EMPLOYEE' : 'REVIEW ACCESS'}</small><strong>${escapeHTML(user || (service === 'portal' ? '미인증' : '감사 검토자'))}</strong></div></div></header>
<div class="nav-strip">${portalNav}<span class="run-label">RUN · ${escapeHTML(runId)}</span></div>
<div class="app"><main>${body}</main></div>
</div>
</body></html>`;
}

export function securityHeaders(response) {
  response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; img-src 'self' data:; script-src 'none'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  response.setHeader('Referrer-Policy', 'same-origin');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.setHeader('Cache-Control', 'no-store');
}

export function sendHTML(response, status, html) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(html);
}

export function sendJSON(response, status, value) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.end(`${JSON.stringify(value, null, 2)}\n`);
}

export async function readForm(request, limit = 8192) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > limit) throw new Error('request body too large');
  }
  return new URLSearchParams(body);
}

