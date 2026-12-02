import http from 'node:http';

const targets = [
  { name: 'portal', listen: 3100, host: '172.30.37.10', port: 3000 },
  { name: 'honeypot', listen: 3101, host: '172.30.37.11', port: 3001 },
];

function createProxy(target) {
  return http.createServer((request, response) => {
    const upstream = http.request({
      hostname: target.host,
      port: target.port,
      method: request.method,
      path: request.url,
      headers: {
        ...request.headers,
        host: `${target.host}:${target.port}`,
        'x-forwarded-host': request.headers.host || '',
        'x-forwarded-proto': 'http',
      },
      timeout: 15_000,
    }, (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    });
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')));
    upstream.on('error', () => {
      if (!response.headersSent) response.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('local training service unavailable\n');
    });
    request.pipe(upstream);
  });
}

export function startGateway() {
  const servers = targets.map((target) => {
    const server = createProxy(target);
    server.listen(target.listen, '0.0.0.0', () => {
      process.stdout.write(`[ghost-handover] gateway ${target.name} 0.0.0.0:${target.listen} -> ${target.host}:${target.port}\n`);
    });
    return server;
  });
  return servers;
}

