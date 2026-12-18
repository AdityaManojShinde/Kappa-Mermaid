import { dev, version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { asset, resolve } from '$app/paths';
import { self } from '$app/service-worker';

const scopeRoot = resolve('/(app)');
const EDIT_ROUTE = resolve('/(app)/edit');
const VIEW_ROUTE = resolve('/(app)/view');
const EMBED_ROUTE = resolve('/embed');

const withBase = (entryPath: string): string => {
  const normalized = entryPath.replace(/^\/+/, '');
  return normalized ? `${scopeRoot}${normalized}` : scopeRoot;
};

const REQUIRED_ASSETS = Array.from(
  new Set(
    [
      ...immutable.map((entry) => withBase(entry.path)),
      ...assets.map((entry) => asset(entry.path)),
      ...prerendered.map((entry) => withBase(entry.path))
    ].filter((url) => !url.endsWith('/service-worker.js'))
  )
);

const OPTIONAL_FALLBACK_URLS = Array.from(
  new Set([
    withBase('edit.html'),
    withBase('view.html'),
    withBase('embed.html'),
    withBase('index.html'),
    withBase('404.html')
  ])
);

const PRECACHE_SET = new Set([...REQUIRED_ASSETS, ...OPTIONAL_FALLBACK_URLS]);

const hashManifest = (urls: readonly string[]): string => {
  let hash = 2_166_136_261;
  for (const url of urls) {
    for (let i = 0; i < url.length; i += 1) {
      hash ^= url.charCodeAt(i);
      hash = Math.imul(hash, 16_777_619);
    }
  }
  return (hash >>> 0).toString(36);
};

const CACHE_PREFIX = 'kappa-cache-';
const CACHE_VERSION = version || hashManifest(REQUIRED_ASSETS) || 'dev';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const matchCachedByPath = async (
  cache: Cache,
  pathname: string,
  request: Request
): Promise<Response | undefined> => {
  const candidates = [pathname];
  if (pathname.length > 1 && pathname.endsWith('/')) {
    candidates.push(pathname.slice(0, -1));
  }
  for (const candidate of candidates) {
    const hit = await cache.match(candidate);
    if (hit) {
      return hit;
    }
  }
  return cache.match(request, { ignoreSearch: true });
};

const matchOfflineNavigationFallback = async (
  cache: Cache,
  pathname: string
): Promise<Response | undefined> => {
  const routeSpecific: string[] = [];
  if (pathname.startsWith(VIEW_ROUTE)) {
    routeSpecific.push(VIEW_ROUTE, withBase('view.html'));
  } else if (pathname.startsWith(EMBED_ROUTE)) {
    routeSpecific.push(EMBED_ROUTE, withBase('embed.html'));
  }

  const fallbacks = [
    ...routeSpecific,
    EDIT_ROUTE,
    withBase('edit.html'),
    withBase('index.html'),
    scopeRoot,
    withBase('404.html')
  ];

  for (const candidate of fallbacks) {
    const hit = await cache.match(candidate);
    if (hit) {
      return hit;
    }
  }
  return undefined;
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      if (REQUIRED_ASSETS.length > 0) {
        await cache.addAll(REQUIRED_ASSETS);
      }
      await Promise.allSettled(
        OPTIONAL_FALLBACK_URLS.map(async (url) => {
          const existing = await cache.match(url);
          if (!existing) {
            const response = await fetch(url);
            if (response.ok) {
              await cache.put(url, response);
            }
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  const trimmedPathname =
    url.pathname.length > 1 && url.pathname.endsWith('/')
      ? url.pathname.slice(0, -1)
      : url.pathname;
  const isPrecached = PRECACHE_SET.has(url.pathname) || PRECACHE_SET.has(trimmedPathname);

  if (dev && !isPrecached && event.request.mode !== 'navigate') {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await matchCachedByPath(cache, url.pathname, event.request);
      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(event.request);
        if (!dev && response.ok && response.type === 'basic') {
          await cache.put(url.pathname, response.clone());
        }
        return response;
      } catch {
        if (event.request.mode === 'navigate') {
          const fallback = await matchOfflineNavigationFallback(cache, url.pathname);
          if (fallback) {
            return fallback;
          }
        }
        return new Response('Offline', {
          status: 503,
          statusText: 'Offline'
        });
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data as { type?: string } | undefined;
  if (data?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
    return;
  }
  if (data?.type === 'GET_CACHE_STATUS') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedKeys = await cache.keys();
        event.ports[0]?.postMessage({
          cacheName: CACHE_NAME,
          count: cachedKeys.length
        });
      })()
    );
  }
});
