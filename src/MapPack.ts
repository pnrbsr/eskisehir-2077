type Manifest = {
  format: string;
  metadata: Record<string, unknown>;
  layers: Record<string, number>;
  tiles: {file: string}[];
};

export async function loadMapPack(base: string, signal: AbortSignal): Promise<unknown> {
  const directory = new URL('./map-pack/', base);
  async function json(file: string, cache: RequestCache = 'default') {
    const response = await fetch(new URL(file, directory), {signal, cache});
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) {
      throw Error('Harita paketi okunamadı.');
    }
    return response.json();
  }

  const manifest: Manifest = await json('manifest.json', 'no-cache');
  if (manifest.format !== 'eskisehir-map-pack-v1' || !manifest.tiles.length) {
    throw Error('Harita paketi sürümü desteklenmiyor.');
  }
  const tileFiles = manifest.tiles.map(({file}) => {
    if (!/^-?\d+_-?\d+\.[a-f0-9]{16}\.json$/.test(file)) throw Error('Parça adı geçersiz.');
    return file;
  });
  const tiles = await Promise.all(tileFiles.map(file => json('tiles/' + file)));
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
  return map;
}
