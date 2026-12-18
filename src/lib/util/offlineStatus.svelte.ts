import { resolve } from '$app/paths';

export type SwState = 'unsupported' | 'installing' | 'ready' | 'error';

export interface OfflineStatus {
  cachedAssetsCount: number;
  isOnline: boolean;
  swState: SwState;
}

const CACHE_PREFIX = 'kappa-cache-';

export const offlineStatus = $state<OfflineStatus>({
  cachedAssetsCount: 0,
  isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  swState:
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? 'installing' : 'unsupported'
});

export const refreshCachedAssetsCount = async (): Promise<number> => {
  if (typeof caches === 'undefined') {
    offlineStatus.cachedAssetsCount = 0;
    return 0;
  }
  try {
    const cacheNames = (await caches.keys()).filter((name) => name.startsWith(CACHE_PREFIX));
    if (cacheNames.length === 0) {
      offlineStatus.cachedAssetsCount = 0;
      return 0;
    }
    const latestCacheName = cacheNames.at(-1);
    if (!latestCacheName) {
      offlineStatus.cachedAssetsCount = 0;
      return 0;
    }
    const targetCache = await caches.open(latestCacheName);
    const keys = await targetCache.keys();
    offlineStatus.cachedAssetsCount = keys.length;
    return keys.length;
  } catch {
    return offlineStatus.cachedAssetsCount;
  }
};

const trackWorker = (worker: ServiceWorker | null, onActivated: () => void): (() => void) => {
  if (!worker) {
    return () => undefined;
  }
  if (worker.state === 'activated') {
    onActivated();
    return () => undefined;
  }
  const onStateChange = () => {
    if (worker.state === 'activated') {
      onActivated();
    } else if (worker.state === 'redundant' && offlineStatus.swState === 'installing') {
      offlineStatus.swState = 'error';
    }
  };
  worker.addEventListener('statechange', onStateChange);
  return () => worker.removeEventListener('statechange', onStateChange);
};

export const registerOfflineServiceWorker = (): (() => void) => {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  let disposed = false;
  const cleanups: (() => void)[] = [];

  const updateOnline = () => {
    offlineStatus.isOnline = navigator.onLine;
  };
  updateOnline();
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  cleanups.push(() => {
    window.removeEventListener('online', updateOnline);
    window.removeEventListener('offline', updateOnline);
  });

  if (!('serviceWorker' in navigator)) {
    offlineStatus.swState = 'unsupported';
    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }

  const markReady = () => {
    if (disposed) {
      return;
    }
    offlineStatus.swState = 'ready';
    void refreshCachedAssetsCount();
  };

  if (navigator.serviceWorker.controller) {
    markReady();
  } else {
    offlineStatus.swState = 'installing';
  }

  const onControllerChange = () => {
    markReady();
  };
  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
  cleanups.push(() =>
    navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
  );

  const scope = resolve('/(app)');
  const swUrl = `${scope}service-worker.js`;

  void (async () => {
    try {
      const existing = await navigator.serviceWorker.getRegistration(scope);
      const registration =
        existing ??
        (await navigator.serviceWorker.register(swUrl, {
          scope,
          type: 'module'
        }));

      if (disposed) {
        return;
      }

      if (registration.active?.state === 'activated') {
        markReady();
      }

      cleanups.push(
        trackWorker(registration.installing, markReady),
        trackWorker(registration.waiting, markReady),
        trackWorker(registration.active, markReady)
      );

      const onUpdateFound = () => {
        if (disposed) {
          return;
        }
        if (offlineStatus.swState !== 'ready') {
          offlineStatus.swState = 'installing';
        }
        cleanups.push(trackWorker(registration.installing, markReady));
      };
      registration.addEventListener('updatefound', onUpdateFound);
      cleanups.push(() => registration.removeEventListener('updatefound', onUpdateFound));

      const readyReg = await navigator.serviceWorker.ready;
      if (!disposed && readyReg.active) {
        markReady();
      }
    } catch (error) {
      if (!disposed) {
        offlineStatus.swState = 'error';
      }
      console.warn('Service worker registration failed:', error);
    }
  })();

  return () => {
    disposed = true;
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
};
