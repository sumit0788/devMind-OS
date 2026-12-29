/** Places files as rectangles whose area is their number of lines, inside the rectangles of their folders. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Tile<T> extends Box {
  item: T;
}
export interface FolderFrame extends Box {
  path: string;
  label: string;
}

interface Node<T> {
  name: string;
  path: string;
  size: number;
  item?: T;
  children: Map<string, Node<T>>;
}

const HEADER = 18;
const PADDING = 2;

export function treemap<T extends { path: string; lines: number }>(items: T[], width: number, height: number) {
  const root: Node<T> = { name: '', path: '', size: 0, children: new Map() };
  for (const item of items) {
    let at = root;
    at.size += item.lines;
    const parts = item.path.split('/');
    parts.forEach((name, index) => {
      if (!at.children.has(name)) at.children.set(name, { name, path: parts.slice(0, index + 1).join('/'), size: 0, children: new Map() });
      at = at.children.get(name)!;
      at.size += item.lines;
    });
    at.item = item;
  }

  const tiles: Tile<T>[] = [];
  const folders: FolderFrame[] = [];
  const place = (node: Node<T>, box: Box, isRoot: boolean) => {
    if (node.item) {
      tiles.push({ ...box, item: node.item });
      return;
    }
    // A folder that only holds another folder adds a frame without adding information.
    let label = node.name;
    while (node.children.size === 1 && ![...node.children.values()][0].item) {
      node = [...node.children.values()][0];
      label = label ? `${label}/${node.name}` : node.name;
    }
    let inner = box;
    if (!isRoot || label) {
      const hasLabel = box.width >= 56 && box.height >= 46;
      folders.push({ ...box, path: node.path, label: hasLabel ? label : '' });
      const top = hasLabel ? HEADER : PADDING;
      inner = { x: box.x + PADDING, y: box.y + top, width: Math.max(0, box.width - 2 * PADDING), height: Math.max(0, box.height - top - PADDING) };
    }
    const children = [...node.children.values()].sort((a, b) => b.size - a.size);
    squarify(children.map((child) => child.size), inner).forEach((childBox, index) => place(children[index], childBox, false));
  };
  place(root, { x: 0, y: 0, width, height }, true);
  return { tiles, folders };
}

/** Squarified treemap (Bruls, Huizing, van Wijk). `sizes` are sorted from large to small. */
function squarify(sizes: number[], box: Box): Box[] {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const scale = total > 0 ? (box.width * box.height) / total : 0;
  const areas = sizes.map((size) => size * scale);
  const result: Box[] = [];
  let { x, y, width, height } = box;

  const worst = (row: number[], side: number) => {
    const sum = row.reduce((a, b) => a + b, 0);
    return Math.max((side * side * row[0]) / (sum * sum), (sum * sum) / (side * side * row[row.length - 1]));
  };

  for (let start = 0; start < areas.length; ) {
    const side = Math.min(width, height);
    let end = start + 1;
    while (end < areas.length && worst(areas.slice(start, end + 1), side) <= worst(areas.slice(start, end), side)) end++;

    const row = areas.slice(start, end);
    const thickness = side > 0 ? row.reduce((a, b) => a + b, 0) / side : 0;
    let offset = 0;
    for (const area of row) {
      const length = thickness > 0 ? area / thickness : 0;
      result.push(width >= height ? { x, y: y + offset, width: thickness, height: length } : { x: x + offset, y, width: length, height: thickness });
      offset += length;
    }
    if (width >= height) [x, width] = [x + thickness, Math.max(0, width - thickness)];
    else [y, height] = [y + thickness, Math.max(0, height - thickness)];
    start = end;
  }
  return result;
}
