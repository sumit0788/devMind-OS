export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Link {
  from: string;
  to: string;
  color: string;
}

/** Arrows that end at the same place. They share the last part of the way. */
export interface Route {
  /** SVG path data for every arrow, with the index of its link. */
  paths: { link: number; d: string }[];
}

type Point = [number, number];

const LANE = 9;
const PORT = 11;
const EDGE = 14;
const OUTSIDE = 18;
const CORNER = 7;

const clamp = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

interface Slot {
  wish: number;
  x: number;
}

/** Keeps the slots apart, close to where they want to be and in their order. */
function spread(slots: Slot[], low: number, high: number, distance: number) {
  slots.sort((a, b) => a.wish - b.wish);
  const step = Math.min(distance, (high - low) / Math.max(slots.length - 1, 1));
  let least = low;
  slots.forEach((slot, index) => {
    slot.x = clamp(slot.wish, least, high - step * (slots.length - 1 - index));
    least = slot.x + step;
  });
}

interface Net {
  target: string;
  side: 'top' | 'bottom';
  links: { index: number; from: string; row: number; exit: Slot }[];
  arrival: Slot;
  /** Where it passes a row of boxes, by row. */
  crossings: Map<number, Slot>;
  /** What meets its horizontal part, by the channel below a row: from above and from below. */
  meets: Map<number, { above: Slot[]; below: Slot[] }>;
  lanes: Map<number, number>;
}

/**
 * Right-angled arrows that never run behind a box. Horizontal parts lie in the channels between the rows of boxes,
 * each in a lane of its own, and other rows are passed through the gaps between their boxes.
 * `borders` are the heights of other horizontal lines, which no arrow should lie on.
 */
export function routeArrows(links: Link[], rects: Map<string, Rect>, borders: number[] = []): Route[] {
  // ---- Rows of boxes ----
  const rows: { top: number; bottom: number; boxes: Rect[] }[] = [];
  const rowOf = new Map<string, number>();
  for (const [id, rect] of [...rects].sort(([, a], [, b]) => a.top - b.top)) {
    const last = rows[rows.length - 1];
    if (last && rect.top < last.bottom) {
      last.bottom = Math.max(last.bottom, rect.top + rect.height);
      last.boxes.push(rect);
    } else rows.push({ top: rect.top, bottom: rect.top + rect.height, boxes: [rect] });
    rowOf.set(id, rows.length - 1);
  }
  rows.forEach((row) => row.boxes.sort((a, b) => a.left - b.left));
  const all = [...rects.values()];
  const low = Math.min(...all.map((rect) => rect.left)) - OUTSIDE;
  const high = Math.max(...all.map((rect) => rect.left + rect.width)) + OUTSIDE;
  const center = (id: string) => rects.get(id)!.left + rects.get(id)!.width / 2;

  // ---- One net for everything that arrives at the same side of a box ----
  const result: Route[] = [];
  const nets = new Map<string, Net>();
  const neighbours = new Map<string, number[]>();
  links.forEach(({ from, to, color }, index) => {
    const [a, b] = [rects.get(from), rects.get(to)];
    if (!a || !b || from === to) return;
    const [row, target] = [rowOf.get(from)!, rowOf.get(to)!];
    if (row === target && Math.abs(rows[row].boxes.indexOf(a) - rows[row].boxes.indexOf(b)) === 1) {
      const pair = [from, to].sort().join('\n');
      neighbours.set(pair, [...(neighbours.get(pair) || []), index]);
      return;
    }
    const side = row < target ? 'top' : 'bottom';
    const key = `${to}\n${side}\n${color}`;
    if (!nets.has(key)) nets.set(key, { target: to, side, links: [], arrival: { wish: 0, x: 0 }, crossings: new Map(), meets: new Map(), lanes: new Map() });
    nets.get(key)!.links.push({ index, from, row, exit: { wish: 0, x: 0 } });
  });

  // Next to each other: straight across the gap.
  for (const indexes of neighbours.values()) {
    indexes.forEach((index, place) => {
      const [a, b] = [rects.get(links[index].from)!, rects.get(links[index].to)!];
      const [top, bottom] = [Math.max(a.top, b.top), Math.min(a.top + a.height, b.top + b.height)];
      const y = Math.round((top + bottom) / 2 + (place - (indexes.length - 1) / 2) * 14);
      const toRight = a.left < b.left;
      result.push({ paths: [{ link: index, d: `M${toRight ? a.left + a.width : a.left} ${y}H${toRight ? b.left - 2 : b.left + b.width + 2}` }] });
    });
  }

  // ---- Gaps to pass the rows in between ----
  const gaps = rows.map(({ boxes }) => {
    const ends = [low, ...boxes.map((box) => box.left + box.width)];
    const starts = [...boxes.map((box) => box.left), high];
    return ends.map((end, index) => ({ low: end + (index === 0 ? 0 : 8), high: starts[index] - (index === boxes.length ? 0 : 8), slots: [] as Slot[] })).filter((gap) => gap.high >= gap.low);
  });
  const passed = (net: Net): number[] => {
    const target = rowOf.get(net.target)!;
    const farthest = net.side === 'top' ? Math.min(...net.links.map((link) => link.row)) : Math.max(...net.links.map((link) => link.row));
    const between: number[] = [];
    for (let row = Math.min(farthest, target) + 1; row < Math.max(farthest, target); row++) between.push(row);
    return net.side === 'top' ? between.reverse() : between;
  };
  const ordered = [...nets.values()].sort((a, b) => passed(b).length - passed(a).length);
  for (const net of ordered) {
    let x = center(net.target);
    const start = mean(net.links.map((link) => center(link.from)));
    for (const row of passed(net)) {
      const cost = (gap: (typeof gaps)[number][number]) => {
        const at = clamp(x, gap.low, gap.high);
        const isFull = (gap.slots.length + 1) * 6 > gap.high - gap.low + 6;
        return Math.abs(at - x) + 0.6 * Math.abs(at - start) + (isFull ? 400 + 60 * gap.slots.length : 0);
      };
      const gap = gaps[row].reduce((best, other) => (cost(other) < cost(best) ? other : best));
      const slot = { wish: clamp(x, gap.low, gap.high), x: 0 };
      gap.slots.push(slot);
      net.crossings.set(row, slot);
      x = slot.wish;
    }
  }
  gaps.flat().forEach((gap) => spread(gap.slots, gap.low, gap.high, LANE));

  // ---- Where arrows leave and reach a box ----
  const ports = new Map<string, Slot[]>();
  const addPort = (id: string, side: string, slot: Slot) => ports.set(`${id}\n${side}`, [...(ports.get(`${id}\n${side}`) || []), slot]);
  const inside = (id: string, x: number, part: number) => {
    const { left, width } = rects.get(id)!;
    return clamp(x, left + width * part, left + width * (1 - part));
  };
  const next = (net: Net, row: number) => net.crossings.get(net.side === 'top' ? row + 1 : row - 1);
  for (const net of nets.values()) {
    const target = rowOf.get(net.target)!;
    const before = net.crossings.get(net.side === 'top' ? target - 1 : target + 1);
    const close = net.links.filter((link) => !next(net, link.row) || link.row === target);
    net.arrival.wish = inside(net.target, mean([...(before ? [before.x] : []), ...close.map((link) => inside(link.from, center(net.target), 0.15))]), 0.15);
    addPort(net.target, net.side, net.arrival);
    for (const link of net.links) {
      const goal = link.row === target ? net.arrival.wish : (next(net, link.row)?.x ?? net.arrival.wish);
      link.exit.wish = inside(link.from, goal, 0.1);
      addPort(link.from, net.side === 'top' || link.row === target ? 'bottom' : 'top', link.exit);
    }
  }
  for (const [key, slots] of ports) {
    const { left, width } = rects.get(key.split('\n')[0])!;
    spread(slots, left + 12, left + width - 12, PORT);
  }
  // A small step to the side looks like a mistake, so such arrows become straight if there is room.
  const isFree = (slots: Slot[], slot: Slot, x: number) => slots.every((other) => other === slot || Math.abs(other.x - x) >= 6);
  for (const net of nets.values()) {
    const target = rowOf.get(net.target)!;
    for (const link of net.links) {
      if (link.row === target) continue;
      const goal = next(net, link.row) ?? net.arrival;
      if (Math.abs(goal.x - link.exit.x) > 2 * PORT || goal.x === link.exit.x) continue;
      const own = ports.get(`${link.from}\n${net.side === 'top' ? 'bottom' : 'top'}`)!;
      const { left, width } = rects.get(link.from)!;
      const box = rects.get(net.target)!;
      if (goal.x > left + 8 && goal.x < left + width - 8 && isFree(own, link.exit, goal.x)) link.exit.x = goal.x;
      else if (goal === net.arrival && link.exit.x > box.left + 8 && link.exit.x < box.left + box.width - 8 && isFree(ports.get(`${net.target}\n${net.side}`)!, goal, link.exit.x)) goal.x = link.exit.x;
    }
  }

  // ---- Lanes ----
  const channels = new Map<number, Net[]>();
  for (const net of nets.values()) {
    const target = rowOf.get(net.target)!;
    const meet = (channel: number, from: 'above' | 'below', slot: Slot) => {
      if (!net.meets.has(channel)) {
        net.meets.set(channel, { above: [], below: [] });
        channels.set(channel, [...(channels.get(channel) || []), net]);
      }
      net.meets.get(channel)![from].push(slot);
    };
    if (net.side === 'top') meet(target - 1, 'below', net.arrival);
    else meet(target, 'above', net.arrival);
    for (const [row, slot] of net.crossings) {
      meet(row, 'above', slot);
      meet(row - 1, 'below', slot);
    }
    for (const link of net.links) {
      if (net.side === 'top' || link.row === target) meet(link.row, 'above', link.exit);
      else meet(link.row - 1, 'below', link.exit);
    }
  }
  for (const [channel, members] of channels) {
    const spans = members.map((net) => {
      const { above, below } = net.meets.get(channel)!;
      const [up, down] = [above.map((slot) => slot.x), below.map((slot) => slot.x)];
      return { net, up, down, low: Math.min(...up, ...down), high: Math.max(...up, ...down) };
    });
    // How bad it is when `a` lies above `b`.
    const cost = spans.map((a) =>
      spans.map((b) => {
        if (a === b) return 0;
        const crossed = b.up.filter((x) => x > a.low && x < a.high).length + a.down.filter((x) => x > b.low && x < b.high).length;
        const covered = b.up.filter((x) => a.down.some((other) => Math.abs(other - x) < 4)).length;
        return crossed + 50 * covered;
      })
    );
    let order = spans.map((_, index) => index).sort((a, b) => spans[a].low - spans[b].low);
    for (let round = 0, isBetter = true; round < 20 && isBetter; round++) {
      isBetter = false;
      for (const item of [...order]) {
        const rest = order.filter((other) => other !== item);
        let total = rest.reduce((sum, other) => sum + cost[item][other], 0);
        const now = order.indexOf(item);
        const totals = [total];
        rest.forEach((other) => totals.push((total += cost[other][item] - cost[item][other])));
        const best = totals.indexOf(Math.min(...totals));
        if (totals[best] < totals[now]) {
          order = [...rest.slice(0, best), item, ...rest.slice(best)];
          isBetter = true;
        }
      }
    }
    // Arrows that do not meet can share a lane.
    const lanes: number[] = [];
    let count = 0;
    order.forEach((item, place) => {
      const span = spans[item];
      if (span.high - span.low < 1) return;
      lanes[item] = 0;
      for (const other of order.slice(0, place)) {
        if (lanes[other] !== undefined && spans[other].low < span.high + 12 && spans[other].high > span.low - 12) lanes[item] = Math.max(lanes[item], lanes[other] + 1);
      }
      count = Math.max(count, lanes[item] + 1);
    });
    const top = rows[channel].bottom + EDGE;
    const bottom = rows[channel + 1] ? rows[channel + 1].top - EDGE : top + (count - 1) * LANE;
    const step = Math.min(LANE, (bottom - top) / Math.max(count - 1, 1));
    const first = (top + bottom) / 2 - ((count - 1) / 2) * step;
    const room = (shift: number) => Math.min(...borders.flatMap((border) => Array.from({ length: count }, (_, lane) => Math.abs(first + shift + lane * step - border))), 4);
    const shift = [0, -2, 2, -4, 4].reduce((best, other) => (room(other) > room(best) ? other : best));
    spans.forEach(({ net }, item) => net.lanes.set(channel, first + shift + (lanes[item] ?? 0) * step));
  }

  // ---- Drawing ----
  for (const net of nets.values()) {
    const target = rowOf.get(net.target)!;
    const box = rects.get(net.target)!;
    const down = net.side === 'top';
    result.push({
      paths: net.links.map((link) => {
        const from = rects.get(link.from)!;
        const leavesBelow = down || link.row === target;
        const points: Point[] = [[link.exit.x, leavesBelow ? from.top + from.height : from.top]];
        const turn = (channel: number, x: number) => points.push([points[points.length - 1][0], net.lanes.get(channel)!], [x, net.lanes.get(channel)!]);
        if (down) for (let row = link.row; row < target; row++) turn(row, row + 1 === target ? net.arrival.x : net.crossings.get(row + 1)!.x);
        else if (link.row === target) turn(target, net.arrival.x);
        else for (let row = link.row; row > target; row--) turn(row - 1, row - 1 === target ? net.arrival.x : net.crossings.get(row - 1)!.x);
        points.push([net.arrival.x, down ? box.top - 2 : box.top + box.height + 2]);
        return { link: link.index, d: draw(points) };
      }),
    });
  }
  return result;
}

/** Straight lines with rounded corners. */
function draw(points: Point[]): string {
  const corners = points
    .filter(([x, y], index) => index === 0 || Math.abs(x - points[index - 1][0]) + Math.abs(y - points[index - 1][1]) > 0.5)
    .filter(([x, y], index, rest) => {
      const [before, after] = [rest[index - 1], rest[index + 1]];
      return !before || !after || !((before[0] === x && after[0] === x) || (before[1] === y && after[1] === y));
    });
  const at = ([x, y]: Point) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
  let d = `M${at(corners[0])}`;
  for (let index = 1; index < corners.length - 1; index++) {
    const [before, corner, after] = [corners[index - 1], corners[index], corners[index + 1]];
    const toward = (other: Point): Point => {
      const length = Math.hypot(other[0] - corner[0], other[1] - corner[1]);
      const part = Math.min(CORNER, length / 2) / length;
      return [corner[0] + (other[0] - corner[0]) * part, corner[1] + (other[1] - corner[1]) * part];
    };
    d += `L${at(toward(before))}Q${at(corner)} ${at(toward(after))}`;
  }
  return `${d}L${at(corners[corners.length - 1])}`;
}

/** Leaves out links that only repeat a longer way: with a > b and b > c, a > c says nothing new. */
export function withoutShortcuts<T extends { from: string; to: string }>(links: T[]): T[] {
  const kept = new Set(links);
  const isReachable = (from: string, to: string, without: T) => {
    const seen = new Set([from]);
    const queue = [from];
    for (const at of queue) {
      for (const link of kept) {
        if (link === without || link.from !== at || seen.has(link.to)) continue;
        if (link.to === to) return true;
        seen.add(link.to);
        queue.push(link.to);
      }
    }
    return false;
  };
  for (const link of links) if (isReachable(link.from, link.to, link)) kept.delete(link);
  return links.filter((link) => kept.has(link));
}
