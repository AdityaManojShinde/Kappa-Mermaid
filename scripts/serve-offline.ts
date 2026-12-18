import { existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const distDir = resolve(import.meta.dir, '..', 'dist');
const port = Number(process.env.KAPPA_PORT ?? process.env.PORT ?? 4173);
const hostname = process.env.HOST ?? '127.0.0.1';

const MIME_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const isFile = (filePath: string): boolean => {
  try {
    return existsSync(filePath) && statSync(filePath).isFile();
  } catch {
    return false;
  }
};

const resolveSafePath = (pathname: string): string | null => {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = normalize(decoded).replace(/^[/\\]+/, '');
  const resolved = resolve(distDir, relative);
  if (resolved !== distDir && !resolved.startsWith(distDir + sep)) {
    return null;
  }
  return resolved;
};

const findTargetFile = (pathname: string): string | null => {
  const safePath = resolveSafePath(pathname);
  if (!safePath) {
    return null;
  }
  if (pathname === '/' || pathname === '') {
    const rootIndex = join(distDir, 'index.html');
    return isFile(rootIndex) ? rootIndex : null;
  }
  if (isFile(safePath)) {
    return safePath;
  }
  const htmlCandidate = `${safePath}.html`;
  if (isFile(htmlCandidate)) {
    return htmlCandidate;
  }
  const dirIndex = join(safePath, 'index.html');
  if (isFile(dirIndex)) {
    return dirIndex;
  }
  return null;
};

const buildHeaders = (filePath: string, pathname: string): Headers => {
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? Bun.file(filePath).type;
  const headers = new Headers({
    'Content-Type': contentType || 'application/octet-stream',
    'Service-Worker-Allowed': '/',
    'X-Content-Type-Options': 'nosniff'
  });

  if (pathname.startsWith('/_app/immutable/')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (ext === '.html' || pathname.endsWith('service-worker.js')) {
    headers.set('Cache-Control', 'no-cache');
  }

  return headers;
};

if (!existsSync(distDir)) {
  console.error(`Missing build directory: ${distDir}. Run "bun run build" first.`);
  throw new Error(`Missing build directory: ${distDir}`);
}

const server = Bun.serve({
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const url = new URL(request.url);
    const target = findTargetFile(url.pathname);
    if (target) {
      return new Response(request.method === 'HEAD' ? null : Bun.file(target), {
        headers: buildHeaders(target, url.pathname),
        status: 200
      });
    }

    const ext = extname(url.pathname).toLowerCase();
    const isAssetRequest = ext !== '' && ext !== '.html';
    if (!isAssetRequest) {
      const indexFallback = join(distDir, 'index.html');
      const notFoundFallback = join(distDir, '404.html');
      const fallback = isFile(indexFallback)
        ? indexFallback
        : isFile(notFoundFallback)
          ? notFoundFallback
          : null;
      if (fallback) {
        return new Response(request.method === 'HEAD' ? null : Bun.file(fallback), {
          headers: buildHeaders(fallback, url.pathname),
          status: 200
        });
      }
    }

    const notFoundPage = join(distDir, '404.html');
    if (isFile(notFoundPage) && !isAssetRequest) {
      return new Response(request.method === 'HEAD' ? null : Bun.file(notFoundPage), {
        headers: buildHeaders(notFoundPage, url.pathname),
        status: 404
      });
    }

    return new Response('Not Found', {
      headers: { 'Service-Worker-Allowed': '/' },
      status: 404
    });
  },
  hostname,
  port
});

console.log(`Kappa offline server listening at http://${server.hostname}:${server.port}`);
