import type { Feature, FeatureMap, Station, StationKind } from '../types/overview';

/** Made for neighbours on dark: every line can be told from the one above and below it. */
export const LINE_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const MAX_LINES = LINE_COLORS.length;

/** The lines worth drawing. One lone stop says little next to real lines. */
export function drawnFeatures({ features }: FeatureMap): Feature[] {
  const lines = features.filter((feature) => feature.stations.length > 1);
  return (lines.length > 1 ? lines : features).slice(0, MAX_LINES);
}

const ORDER: StationKind[] = ['screen', 'client', 'endpoint', 'check', 'code', 'data'];
const ROW = 74;
const TOP = 52;
const LINE_GAP = 7;
const MIN_COLUMN = 84;

export interface MetroStation extends Station {
  slot: number;
  x: number;
  y: number;
  /** Lines that stop here, as indexes into `lines`. */
  lines: number[];
  height: number;
  labelAbove: boolean;
}

export interface MetroLine {
  feature: Feature;
  color: string;
  /** Height of the name on the left. */
  y: number;
  /** From the name to the first station. */
  leader: string;
  segments: { from: number; path: string }[];
}

export interface MetroMap {
  width: number;
  height: number;
  gutter: number;
  lines: MetroLine[];
  stations: MetroStation[];
  zones: { kind: StationKind; x: number; width: number }[];
}

/**
 * Columns follow the way of a request, from the screen to the data. Every line has a row of its own and leaves it only
 * for stations it shares. Two stations of one line never share a column, so no line runs through a foreign station.
 */
export function layoutMetro(map: FeatureMap, available: number): MetroMap {
  const features = drawnFeatures(map);
  const stations = map.stations.filter((station) => features.some((feature) => feature.stations.includes(station.part)));
  const members = new Map(stations.map((station) => [station.part, features.flatMap((feature, index) => (feature.stations.includes(station.part) ? [index] : []))]));

  // ---- Columns ----
  const position = (station: Station) => {
    const places = members.get(station.part)!.map((index) => features[index].stations.indexOf(station.part));
    return places.reduce((sum, place) => sum + place, 0) / places.length;
  };
  const slots = new Map<number, number>();
  const zones: { kind: StationKind; first: number; count: number }[] = [];
  let next = 0;
  for (const kind of ORDER) {
    const own = stations.filter((station) => station.kind === kind).sort((a, b) => position(a) - position(b) || a.part - b.part);
    if (own.length === 0) continue;
    const first = next;
    for (const station of own) {
      const before = own.filter((other) => slots.has(other.part) && members.get(other.part)!.some((line) => members.get(station.part)!.includes(line)));
      const slot = Math.max(first, ...before.map((other) => slots.get(other.part)! + 1));
      slots.set(station.part, slot);
      next = Math.max(next, slot + 1);
    }
    zones.push({ kind, first, count: next - first });
  }

  // ---- Rows: lines that share stations next to each other ----
  const stationRow = (part: number, rows: number[]) => {
    const own = members.get(part)!.map((index) => rows[index]).sort((a, b) => a - b);
    return own[Math.floor((own.length - 1) / 2)];
  };
  const rowsOf = (line: number, rows: number[]) => {
    const at = new Map(features[line].stations.map((part) => [slots.get(part)!, stationRow(part, rows)]));
    const last = Math.max(...at.keys());
    const first = Math.min(...at.keys());
    return Array.from({ length: last - first + 1 }, (_, index) => at.get(first + index) ?? rows[line]);
  };
  const bends = (rows: number[]) =>
    features.reduce((sum, _, line) => rowsOf(line, rows).reduce((total, row, index, all) => total + Math.abs(row - (index === 0 ? rows[line] : all[index - 1])), sum), 0);
  const rows = features.map((_, index) => index);
  for (let best = bends(rows), improved = true; improved; ) {
    improved = false;
    for (let a = 0; a < rows.length; a++) {
      for (let b = a + 1; b < rows.length; b++) {
        [rows[a], rows[b]] = [rows[b], rows[a]];
        const now = bends(rows);
        if (now < best) [best, improved] = [now, true];
        else [rows[a], rows[b]] = [rows[b], rows[a]];
      }
    }
  }

  // ---- Coordinates ----
  const gutter = Math.min(170, Math.max(...features.map((feature) => feature.name.length), 6) * 7.8 + 44);
  const column = Math.max(MIN_COLUMN, Math.min(190, (available - gutter - 8) / next));
  const xOf = (slot: number) => gutter + column * (slot + 0.5);
  const yOf = (row: number) => TOP + ROW * (row + 0.5);
  const placed: MetroStation[] = stations.map((station) => {
    const lines = members.get(station.part)!.sort((a, b) => rows[a] - rows[b]);
    const slot = slots.get(station.part)!;
    const row = stationRow(station.part, rows);
    // The line that lives on this row runs straight through, the others join next to it.
    const own = lines.findIndex((line) => rows[line] === row);
    return { ...station, slot, lines, x: xOf(slot), y: yOf(row) + ((lines.length - 1) / 2 - own) * LINE_GAP, height: (lines.length - 1) * LINE_GAP + 16, labelAbove: slot % 2 === 1 };
  });
  const lines = features.map((feature, line): MetroLine => {
    const stops = new Map(placed.filter((station) => station.lines.includes(line)).map((station) => [station.slot, station.y + (station.lines.indexOf(line) - (station.lines.length - 1) / 2) * LINE_GAP]));
    const home = yOf(rows[line]);
    const first = Math.min(...stops.keys());
    const last = Math.max(...stops.keys());
    const point = (slot: number) => [xOf(slot), stops.get(slot) ?? home] as const;
    const [x, y] = point(first);
    return {
      feature,
      color: LINE_COLORS[rows[line]],
      y: home,
      leader: bend(gutter - 6, home, x, y, column),
      segments: Array.from({ length: last - first }, (_, index) => ({ from: first + index, path: bend(...point(first + index), ...point(first + index + 1), column) })),
    };
  });
  return {
    width: Math.max(gutter + column * next + 8, features.length > 0 ? 0 : available),
    height: TOP + ROW * features.length + 14,
    gutter,
    lines,
    stations: placed,
    zones: zones.map(({ kind, first, count }) => ({ kind, x: gutter + column * first, width: column * count })),
  };
}

/** Straight, one slanted piece with round corners in the last column before the end, straight again. */
function bend(x1: number, y1: number, x2: number, y2: number, column: number): string {
  const rise = y2 - y1;
  if (Math.abs(rise) < 0.5) return `M${x1} ${y1}H${x2}`;
  const room = Math.min(column, x2 - x1);
  const run = Math.min(Math.abs(rise), room * 0.5);
  const start = x2 - room / 2 - run / 2;
  const length = Math.hypot(run, rise);
  const round = Math.min(12, length / 3, (room - run) / 3);
  const [dx, dy] = [(run / length) * round, (rise / length) * round];
  return `M${x1} ${y1}H${start - round}Q${start} ${y1} ${start + dx} ${y1 + dy}L${start + run - dx} ${y2 - dy}Q${start + run} ${y2} ${start + run + round} ${y2}H${x2}`;
}
