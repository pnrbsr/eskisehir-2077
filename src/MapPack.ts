type Manifest = {
  format: string;
  metadata: Record<string, unknown>;
  layers: Record<string, number>;
  tiles: {file: string}[];
};

type TilePayload = {
  layers: Record<string, [number, unknown][]>;
};

function manifestVersionKey(tileFiles: string[]): string {
  // Fast deterministic FNV-1a hash of all content-hashed tile filenames
  let h = 2166136261;
  for (const name of tileFiles) {
    for (let i = 0; i < name.length; i++) {
      h ^= name.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return `pack-${tileFiles.length}-${(h >>> 0).toString(16)}`;
}

async function fetchPool<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({length: Math.min(concurrency, items.length)}, run));
  return results;
}

export async function loadMapPack(
  base: string,
  signal: AbortSignal,
  getCached?: (key: string) => Promise<unknown | null>,
  setCached?: (key: string, value: unknown) => Promise<void>,
): Promise<unknown> {
  const directory = new URL('./map-pack/', base);
  async function json<T>(file: string, cache: RequestCache = 'default'): Promise<T> {
    const response = await fetch(new URL(file, directory), {signal, cache});
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) {
      throw Error('Harita paketi okunamadı.');
    }
    return response.json() as Promise<T>;
  }

  const manifest = await json<Manifest>('manifest.json', 'default');
  if (manifest.format !== 'eskisehir-map-pack-v1' || !manifest.tiles.length) {
    throw Error('Harita paketi sürümü desteklenmiyor.');
  }
  const tileFiles = manifest.tiles.map(({file}) => {
    if (!/^-?\d+_-?\d+\.[a-f0-9]{16}\.json$/.test(file)) throw Error('Parça adı geçersiz.');
    return file;
  });

  // Fast path: if IndexedDB already holds this exact manifest version, skip all 171 tile downloads!
  const versionKey = manifestVersionKey(tileFiles);
  if (getCached) {
    const hit = await getCached(versionKey);
    if (hit) return hit;
  }

  // Content-hashed tile files are immutable; use force-cache and bounded concurrency (16) for smooth HTTP/2 loading.
  const tiles = await fetchPool(tileFiles, 16, file => json<TilePayload>('tiles/' + file, 'force-cache'));
  const map: Record<string, unknown> = {...manifest.metadata};
  for (const [layer, count] of Object.entries(manifest.layers)) {
    const features: unknown[] = Array(count);
    let received = 0;
    for (const tile of tiles) {
      for (const [index, value] of tile.layers[layer] ?? []) {
        if (!Number.isInteger(index) || index < 0 || index >= count || Object.hasOwn(features, index)) {
          throw Error('Harita paketinde geçersiz kayıt var.');
        }
        features[index] = value;
        received++;
      }
    }
    if (received !== count) throw Error('Harita paketi eksik.');
    map[layer] = features;
  }
  if (setCached) {
    void setCached(versionKey, map);
  }
  return map;
}
