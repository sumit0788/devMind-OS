/**
 * The demo repository shown on the landing page: 20 features with 10 files each, plus shared files everything leans on.
 * A file points at the files it imports, so breaking one spreads to whatever imports it.
 */

const FEATURES = [
  'auth', 'user', 'team', 'billing', 'invoice', 'order', 'cart', 'product', 'search', 'review',
  'upload', 'report', 'message', 'comment', 'project', 'calendar', 'webhook', 'audit', 'export', 'profile',
];
const title = (word) => word[0].toUpperCase() + word.slice(1);

/** From what people see down to what is stored. The position in this list is the layer a file belongs to. */
const KINDS = [
  (f) => `${title(f)}Page.jsx`,
  (f) => `${title(f)}List.jsx`,
  (f) => `${title(f)}Form.jsx`,
  (f) => `use${title(f)}.js`,
  (f) => `${f}.api.js`,
  (f) => `${f}.routes.js`,
  (f) => `${f}.controller.js`,
  (f) => `${f}.service.js`,
  (f) => `${f}.repository.js`,
  (f) => `${f}.model.js`,
];
const SHARED = ['db.js', 'config.js', 'logger.js', 'errors.js', 'cache.js', 'http.js', 'queue.js', 'mailer.js'];

export const LAYERS = KINDS.length;
export const FORMATIONS = 4;
export const TUNNEL_LENGTH = 70;

/** Same numbers on every visit, so the graph always looks the way it was tuned. */
export function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Evenly spread directions on a sphere. */
function sphereDirection(index, count) {
  const y = 1 - (2 * (index + 0.5)) / count;
  const angle = index * Math.PI * (3 - Math.sqrt(5));
  const radius = Math.sqrt(1 - y * y);
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
}

export function createGraph() {
  const random = createRandom(7);
  const files = [];
  const imports = [];
  const at = (feature, kind) => feature * LAYERS + kind;

  FEATURES.forEach((feature, f) => KINDS.forEach((name, layer) => files.push({ name: name(feature), feature: f, layer })));
  const firstShared = files.length;
  SHARED.forEach((name) => files.push({ name, feature: -1, layer: LAYERS - 1 }));

  FEATURES.forEach((_, f) => {
    const link = (from, to) => imports.push([at(f, from), to]);
    [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]].forEach(([a, b]) => link(a, at(f, b)));
    link(8, firstShared);
    link(4, firstShared + 5);
    link(7, firstShared + 1 + Math.floor(random() * 4));
    if (random() < 0.4) link(7, firstShared + 6 + Math.floor(random() * 2));
    // Services lean on services of features that come earlier, which keeps the graph free of circles.
    if (f > 0) link(7, at(Math.floor(random() * f), 7));
    if (f > 2 && random() < 0.5) link(0, at(Math.floor(random() * f), 1));
  });

  const importedBy = files.map(() => []);
  imports.forEach(([from, to]) => importedBy[to].push(from));

  /** How many imports away each file is from the changed one. Files that are not affected are missing. */
  const spread = (start) => {
    const hops = new Map([[start, 0]]);
    for (const file of hops.keys()) {
      for (const next of importedBy[file]) if (!hops.has(next)) hops.set(next, hops.get(file) + 1);
    }
    return hops;
  };

  return { files, imports, importedBy, spread, positions: placeFiles(files, spread(firstShared), random) };
}

/** Where every file is in each of the four shapes the page scrolls through. */
function placeFiles(files, hopsFromDatabase, random) {
  const jitter = (amount) => (random() - 0.5) * amount;
  const rings = new Map();
  files.forEach((_, i) => {
    const hop = hopsFromDatabase.get(i) ?? 9;
    rings.set(hop, [...(rings.get(hop) ?? []), i]);
  });

  const burst = files.map(({ feature, layer }, i) => {
    if (feature < 0) return sphereDirection(i % 8, 8).map((v) => v * 1.1);
    const reach = 1.9 + (LAYERS - 1 - layer) * 0.52;
    return sphereDirection(feature, FEATURES.length).map((v) => v * reach + jitter(0.5 + reach * 0.2));
  });
  const layers = files.map(({ feature, layer }, i) => {
    if (feature < 0) return [((i % 4) - 1.5) * 3, -6.4, (Math.floor((i % 8) / 4) - 0.5) * 3];
    return [((feature % 5) - 2) * 2.5 + jitter(0.7), (4.5 - layer) * 1.15, (Math.floor(feature / 5) - 1.5) * 2.5 + jitter(0.7)];
  });
  const ripple = files.map((_, i) => {
    const hop = hopsFromDatabase.get(i) ?? 9;
    const ring = rings.get(hop);
    const angle = (ring.indexOf(i) / ring.length) * Math.PI * 2 + hop * 0.4;
    return [Math.cos(angle) * hop * 1.15, Math.sin(hop * 1.3) * 0.5, Math.sin(angle) * hop * 1.15];
  });
  const tunnel = files.map((_, i) => {
    const angle = i * 2.4;
    return [Math.cos(angle) * 5.2, Math.sin(angle) * 5.2, 14 - (i / files.length) * TUNNEL_LENGTH];
  });
  return [burst, layers, ripple, tunnel];
}

/** Dust fills in the space around the files. Returns one flat xyz array per shape. */
export function placeDust(count) {
  const random = createRandom(21);
  const shapes = Array.from({ length: FORMATIONS }, () => new Float32Array(count * 3));
  for (let i = 0; i < count; i++) {
    const put = (shape, x, y, z) => shapes[shape].set([x, y, z], i * 3);
    const around = random() * Math.PI * 2;

    // Three spiral arms around the burst.
    const reach = 6.5 + Math.pow(random(), 1.7) * 17;
    const arm = (Math.floor(random() * 3) / 3) * Math.PI * 2 + reach * 0.27 + (random() - 0.5) * 0.9;
    const x = Math.cos(arm) * reach;
    const z = Math.sin(arm) * reach;
    put(0, x, x * 0.32 + (random() - 0.5) * (0.5 + reach * 0.07), z);

    const step = 0.42;
    put(1, Math.round((random() - 0.5) * 30 / step) * step, (4.5 - Math.floor(random() * LAYERS)) * 1.15, Math.round((random() - 0.5) * 24 / step) * step);

    const ring = (1 + Math.floor(random() * 14)) * 1.15;
    put(2, Math.cos(around) * ring, (random() - 0.5) * 0.25, Math.sin(around) * ring);

    const wall = 5.4 + random() * 2.4;
    put(3, Math.cos(around) * wall, Math.sin(around) * wall, 14 - random() * TUNNEL_LENGTH);
  }
  return shapes;
}
