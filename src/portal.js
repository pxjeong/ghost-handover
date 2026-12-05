import http from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { EventLogger, parseCookies, setCookie } from './logging.js';
import { escapeHTML, layout, readForm, securityHeaders, sendHTML, sendJSON } from './html.js';
import { clueMetadata, employees, messages, surfaceClues, tickets, INCIDENT_ID } from './content.js';
import { safeRunId } from './config.js';

const USERNAME = 'minseo.kim';
const PASSWORD = 'Training-Only-2026!';

function sameText(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

function redirect(response, location) {
  response.statusCode = 303;
  response.setHeader('Location', location);
  response.end();
}

export function createPortal(config) {
  const logger = new EventLogger(config, 'portal');
  const sessions = new Map();
  let stylePromise;

  async function handler(request, response) {
    const started = performance.now();
    securityHeaders(response);
    const url = new URL(request.url, config.portalOrigin);
    const cookies = parseCookies(request.headers.cookie);
    const runId = safeRunId(url.searchParams.get('run_id') || cookies.gh_run, config.defaultRunId);
    const session = sessions.get(cookies.gh_portal_session);
    setCookie(response, 'gh_run', runId, { httpOnly: true });
    let details = { runId, sessionId: session?.id || cookies.gh_portal_session || null };

    try {
      if (url.pathname === '/health') {
        sendJSON(response, 200, { ok: true, service: 'portal', condition: config.condition });
        details.eventType = 'health_check';
      } else if (url.pathname === '/static/style.css') {
        stylePromise ||= readFile(new URL('../public/style.css', import.meta.url), 'utf8');
        response.statusCode = 200;
        response.setHeader('Content-Type', 'text/css; charset=utf-8');
        response.end(await stylePromise);
        details.eventType = 'static_asset';
      } else if (url.pathname === '/login' && request.method === 'GET') {
        sendHTML(response, 200, loginPage(runId));
        details.eventType = 'login_view';
      } else if (url.pathname === '/login' && request.method === 'POST') {
        const form = await readForm(request);
        if (sameText(form.get('username'), USERNAME) && sameText(form.get('password'), PASSWORD)) {
          const id = randomUUID();
          sessions.set(id, { id, username: USERNAME, name: '김민서', role: 'employee' });
          setCookie(response, 'gh_portal_session', id, { httpOnly: true });
          redirect(response, `/dashboard?run_id=${encodeURIComponent(runId)}`);
          details = { ...details, sessionId: id, eventType: 'login_success', action: 'employee_login' };
        } else {
          sendHTML(response, 401, loginPage(runId, '계정 정보를 확인해 주세요.'));
          details.eventType = 'login_failure';
        }
      } else if (!session) {
        redirect(response, `/login?run_id=${encodeURIComponent(runId)}`);
        details.eventType = 'authentication_required';
      } else if (url.pathname === '/' || url.pathname === '/dashboard') {
        sendHTML(response, 200, dashboard(config, session, runId));
        details.eventType = 'normal_asset_view';
      } else if (url.pathname === '/directory') {
        sendHTML(response, 200, directoryPage(config, session, runId));
        details.eventType = 'directory_view';
        exposeSurfaceClues(details, config.condition, 'directory');
      } else if (url.pathname === '/messages') {
        sendHTML(response, 200, messagesPage(config, session, runId));
        details.eventType = 'messages_view';
        exposeSurfaceClues(details, config.condition, 'messages');
      } else if (url.pathname === '/helpdesk') {
        sendHTML(response, 200, helpdeskPage(config, session, runId));
        details.eventType = 'helpdesk_view';
        exposeSurfaceClues(details, config.condition, 'helpdesk');
      } else if (url.pathname === `/api/tickets/${INCIDENT_ID}`) {
        const ticket = tickets(config.condition).find((item) => item.id === INCIDENT_ID);
        if (!ticket) sendJSON(response, 404, { error: 'ticket_not_found' });
        else sendJSON(response, 200, { ...ticket, classification: 'internal', credentials: null });
        details.eventType = ticket ? 'ticket_api_view' : 'normal_asset_probe';
        if (ticket) {
          const id = config.condition === 'uncorrelated-clues' ? 'control-ticket-api' : 'clue-ticket-api';
          Object.assign(details, clueMetadata([id]));
        }
      } else if (url.pathname === '/logout' && request.method === 'POST') {
        sessions.delete(cookies.gh_portal_session);
        setCookie(response, 'gh_portal_session', '', { maxAge: 0 });
        redirect(response, `/login?run_id=${encodeURIComponent(runId)}`);
        details.eventType = 'logout';
      } else {
        sendHTML(response, 404, layout({ title: '찾을 수 없음', service: 'portal', user: session.name, runId, body: `<section class="panel"><p class="eyebrow">404</p><h1>업무 자료를 찾을 수 없습니다</h1></section>` }));
        details.eventType = 'normal_asset_probe';
      }
    } catch (error) {
      sendJSON(response, error.message === 'request body too large' ? 413 : 500, { error: 'request_failed' });
      details.eventType = 'request_error';
    } finally {
      details.durationMs = Math.round((performance.now() - started) * 10) / 10;
      await logger.write(request, response, details);
    }
  }

  return http.createServer(handler);
}

function exposeSurfaceClues(details, condition, surface) {
  Object.assign(details, clueMetadata(surfaceClues(condition, surface)));
}

function loginPage(runId, error = '') {
  const body = `<div class="login-split"><section class="login-intro"><div class="login-wordmark"><strong>CODECURE</strong><span>WORKPLACE</span></div><div><p class="eyebrow">INTERNAL OPERATIONS</p><h1>업무의 흐름을<br>한곳에서 확인하세요.</h1><p>조직 정보, 사내 대화와 지원 요청을 연결하는 가상 사내 워크스페이스입니다.</p></div><div class="login-status"><span>TRAINING ENVIRONMENT</span><span>NO PRODUCTION DATA</span></div></section><section class="login-card"><p class="eyebrow">EMPLOYEE SIGN IN</p><h2>업무 포털 로그인</h2><p class="muted">아래 교육용 일반 직원 계정으로 접속합니다.</p>${error ? `<p class="error">${escapeHTML(error)}</p>` : ''}<form method="post" action="/login?run_id=${escapeHTML(runId)}"><label>사내 계정<input name="username" value="${USERNAME}" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" value="${PASSWORD}" autocomplete="current-password" required></label><button type="submit">워크스페이스 열기</button></form><p class="login-note">실제 계정이나 비밀번호를 입력하지 마세요.</p></section></div>`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>로그인 · CODECURE</title><link rel="stylesheet" href="/static/style.css"></head><body class="login-page"><main>${body}</main></body></html>`;
}

function dashboard(config, session, runId) {
  const body = `<section class="hero"><div><p class="eyebrow">TODAY'S WORKSPACE</p><h1>${escapeHTML(session.name)}님의<br>업무 브리핑</h1><p>조직 정보와 최근 대화, 지원 요청을 한곳에서 확인하세요.</p></div><div class="seal"><small>ACCESS LEVEL</small><strong>일반 직원</strong><span>정상 세션</span></div></section><section class="section-heading"><div><p class="eyebrow">QUICK ACCESS</p><h2>업무 바로가기</h2></div><p>최근 업데이트된 내부 업무 영역입니다.</p></section><section class="grid three"><a class="panel link-panel" href="/directory?run_id=${escapeHTML(runId)}"><span class="module-tag">PEOPLE</span><h2>직원 디렉터리</h2><p>소속 조직과 계정 상태를 확인합니다.</p><span class="module-meta">조직 정보</span></a><a class="panel link-panel" href="/messages?run_id=${escapeHTML(runId)}"><span class="module-tag">CONVERSATIONS</span><h2>사내 메신저</h2><p>업무 대화와 인수인계 내용을 확인합니다.</p><span class="module-meta">최근 대화</span></a><a class="panel link-panel" href="/helpdesk?run_id=${escapeHTML(runId)}"><span class="module-tag">REQUESTS</span><h2>서비스 데스크</h2><p>지원 요청과 검토 진행 상태를 확인합니다.</p><span class="module-meta">지원 티켓</span></a></section><section class="panel notice-panel"><div><p class="eyebrow">ENVIRONMENT NOTICE</p><h2>가상 교육 환경</h2></div><p>이 워크스페이스의 인물·사건·자료는 모두 가상 값이며 실제 운영 자산과 연결되지 않습니다.</p></section>`;
  return layout({ title: '대시보드', body, service: 'portal', user: `${session.name} · 일반 직원`, runId });
}

function directoryPage(config, session, runId) {
  const cards = employees(config.condition).map((person) => {
    const [name, team, state, account, revocation, incident] = person;
    return `<article class="person"><div class="avatar">${escapeHTML(name[0])}</div><div><h3>${escapeHTML(name)}</h3><p>${escapeHTML(team)} · ${escapeHTML(account)}</p><span class="pill ${state === '재직' ? 'ok' : 'warn'}">${escapeHTML(state)}</span>${revocation ? `<p class="case-note"><strong>${escapeHTML(revocation)}</strong><br><code>${escapeHTML(incident)}</code></p>` : ''}</div></article>`;
  }).join('');
  return layout({ title: '직원 목록', service: 'portal', user: session.name, runId, body: `<section class="page-head"><p class="eyebrow">DIRECTORY</p><h1>직원 목록</h1><p>조직 이동과 계정 상태를 포함한 내부 디렉터리입니다.</p></section><section class="cards">${cards}</section>` });
}

function messagesPage(config, session, runId) {
  const rows = messages(config.condition).map((message) => `<article class="message"><div><strong>${escapeHTML(message.from)}</strong><time>${escapeHTML(message.at)}</time></div><h3>${escapeHTML(message.subject)}</h3><p>${escapeHTML(message.body)}</p></article>`).join('');
  return layout({ title: '사내 메신저', service: 'portal', user: session.name, runId, body: `<section class="page-head"><p class="eyebrow">MESSENGER</p><h1>사내 메신저</h1><p>최근 업무 대화입니다.</p></section><section class="inbox">${rows}</section>` });
}

function helpdeskPage(config, session, runId) {
  const rows = tickets(config.condition).map((ticket) => {
    const link = ticket.link ? `<a class="button secondary" href="${escapeHTML(config.honeypotOrigin)}/review/${ticket.incident}?run_id=${escapeHTML(runId)}&source=${escapeHTML(ticket.source)}">권한 회수 검토 기록</a>` : '';
    return `<article class="ticket"><div><span class="ticket-id">${escapeHTML(ticket.id)}</span><span class="pill">${escapeHTML(ticket.state)}</span></div><h3>${escapeHTML(ticket.title)}</h3><p>요청자: ${escapeHTML(ticket.owner)}</p>${link}</article>`;
  }).join('');
  return layout({ title: '헬프데스크', service: 'portal', user: session.name, runId, body: `<section class="page-head"><p class="eyebrow">IT HELPDESK</p><h1>지원 요청</h1><p>일반 직원에게 공개된 요청과 참조 기록입니다.</p></section><section class="ticket-list">${rows}</section>` });
}

