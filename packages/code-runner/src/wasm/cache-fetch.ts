// Cache Storage in front of the @yowasp/clang resource downloads, so later and offline runs skip them.

export const CLANG_CACHE_NAME = "cp-yowasp-clang-v1";

/** The slice of the Cache Storage API used here; browsers provide it as `caches`, Node has none. */
export interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}
export interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
}

type Fetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface CachedFetch {
  fetch: Fetch;
  /** Waits (at most `maxWaitMs`) for cache writes still in flight, so terminate() cannot cut one off. */
  flush(maxWaitMs?: number): Promise<void>;
}

/**
 * Serves a cached response when there is one, else fetches and stores a successful response.
 * Without Cache Storage (Node, some private windows) or when it fails (quota), it is plain fetch.
 */
export function cachedFetch(fetchFn: Fetch, storage: CacheStorageLike | undefined): CachedFetch {
  const pending = new Set<Promise<unknown>>();
  const flush = async (maxWaitMs = 2_000) => {
    if (!pending.size) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      Promise.allSettled([...pending]),
      new Promise((resolve) => {
        timer = setTimeout(resolve, maxWaitMs);
      }),
    ]);
    clearTimeout(timer);
  };
  if (!storage) return { fetch: fetchFn, flush };
  return {
    fetch: async (input, init) => {
      const key = input instanceof Request ? input.url : String(input);
      const cache = await storage.open(CLANG_CACHE_NAME).catch(() => undefined);
      const hit = await cache?.match(key).catch(() => undefined);
      if (hit) return hit;
      const response = await fetchFn(input, init);
      if (cache && response.ok) {
        // Stored alongside the download, so the caller's progress events still stream.
        const put: Promise<unknown> = cache
          .put(key, response.clone())
          .catch(() => undefined)
          .finally(() => pending.delete(put));
        pending.add(put);
      }
      return response;
    },
    flush,
  };
}
