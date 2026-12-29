import { CodeEntity, Confidence } from './types.js';
import { GraphStore, HttpCallSite, WILDCARD } from './graphStore.js';

export function joinRoutePath(prefix: string, suffix: string): string {
  const joined = `/${prefix}/${suffix}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
  return joined || '/';
}

/** Splits a client URL into path segments. `openStart` means the beginning of the URL is only known at runtime. */
function parseClientUrl(url: string): { segments: string[]; openStart: boolean } | null {
  let text = url.replace(/^https?:\/\/[^/]+/i, '');
  let openStart = false;
  const leading = text.match(new RegExp(`^${WILDCARD}+`));
  if (leading) {
    openStart = true;
    text = text.slice(leading[0].length);
    // `${base}users` cannot be split reliably; `${base}/users` can.
    if (text && !text.startsWith('/') && !text.startsWith('?')) return null;
  }
  text = text.replace(/[?#].*$/s, '');
  const segments = text.split('/').filter(Boolean);
  // Without a single literal segment the call could be to any endpoint.
  if (!segments.some((segment) => !segment.includes(WILDCARD))) return null;
  return { segments, openStart };
}

/** Number of literal segments that agree, or -1 when the segments cannot describe the same path. */
function compareSegments(route: string[], client: string[]): number {
  if (route.length !== client.length) return -1;
  let literal = 0;
  for (let i = 0; i < route.length; i++) {
    const isParameter = /^[:{<*[]/.test(route[i]);
    if (isParameter) continue;
    if (client[i].includes(WILDCARD)) {
      const pattern = client[i].split(WILDCARD).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
      if (!new RegExp(`^${pattern}$`, 'i').test(route[i])) return -1;
      continue;
    }
    if (route[i].toLowerCase() !== client[i].toLowerCase()) return -1;
    literal++;
  }
  return literal;
}

/** True when a wildcard in `url` lines up with a parameter of a known route (`/users/${id}` and `/users/:id`). */
export function matchesRouteParameter(store: GraphStore, url: string, method: string | undefined): boolean {
  const client = parseClientUrl(url);
  if (!client) return false;
  for (const entity of store.entities.values()) {
    if (entity.kind !== 'route' || (method && entity.httpMethod !== 'ALL' && entity.httpMethod !== method)) continue;
    for (const routePath of entity.routePaths || []) {
      const all = routePath.split('/').filter(Boolean);
      const segments = client.openStart ? all.slice(-client.segments.length) : all;
      if (compareSegments(segments, client.segments) <= 0) continue;
      if (client.segments.every((segment, i) => !segment.includes(WILDCARD) || /^[:{<*[]/.test(segments[i]))) return true;
    }
  }
  return false;
}

/** The client address ends with the whole path of the route: a proxy in between may remove what comes before it. */
export function mayBeProxied(routePath: string, url: string): boolean {
  const client = parseClientUrl(url);
  const route = routePath.split('/').filter(Boolean);
  if (!client || route.length === 0 || client.segments.length <= route.length) return false;
  return compareSegments(route, client.segments.slice(-route.length)) > 0;
}

/** Links every HTTP call to the route registrations it can reach. */
export function linkHttpCalls(store: GraphStore, calls: HttpCallSite[]) {
  const routes: { entity: CodeEntity; paths: string[][] }[] = [];
  for (const entity of store.entities.values()) {
    if (entity.kind !== 'route') continue;
    routes.push({ entity, paths: (entity.routePaths || []).map((item) => item.split('/').filter(Boolean)) });
  }

  const unmounted = new Set(store.unmountedRoutes);

  for (const call of calls) {
    const client = parseClientUrl(call.url);
    const shown = call.url.split(WILDCARD).join('…');
    if (!client) continue;

    let best: { entity: CodeEntity; score: number; confidence: Confidence }[] = [];
    for (const route of routes) {
      if (call.method && route.entity.httpMethod !== 'ALL' && route.entity.httpMethod !== call.method) continue;
      let match: { score: number; confidence: Confidence } | undefined;
      for (const segments of route.paths) {
        const exact = compareSegments(segments, client.segments);
        if (exact > 0 && (!match || match.score < exact + 100)) {
          match = { score: exact + 100, confidence: client.openStart ? 'medium' : 'high' };
        } else if (exact <= 0 && segments.length > client.segments.length) {
          // Unknown base URL or reverse-proxy prefix: compare the tail only.
          const tail = compareSegments(segments.slice(-client.segments.length), client.segments);
          if (tail > 0 && (!match || match.score < tail)) {
            match = { score: tail, confidence: client.openStart ? 'medium' : 'low' };
          }
        } else if (exact <= 0 && unmounted.has(route.entity.id) && segments.length > 0 && segments.length < client.segments.length) {
          // The router's mount point is unknown, so the client path may carry an extra prefix.
          const tail = compareSegments(segments, client.segments.slice(-segments.length));
          if (tail > 0 && (!match || match.score < tail)) match = { score: tail, confidence: 'low' };
        }
      }
      if (match) best.push({ entity: route.entity, ...match });
    }

    const top = Math.max(...best.map((item) => item.score), 0);
    best = best.filter((item) => item.score === top);
    if (best.length === 0) {
      store.unmatchedHttpCalls.push({
        name: `${call.method || 'ANY'} ${shown}`,
        file: call.file,
        line: call.line,
        snippet: call.snippet,
        entityId: call.entityId,
      });
      continue;
    }
    for (const match of best) {
      store.addEdge({
        from: call.entityId,
        to: match.entity.id,
        kind: 'HTTP_CALL',
        file: call.file,
        line: call.line,
        snippet: call.snippet,
        description: `sends ${call.method || 'an HTTP request'} to ${shown}`,
        confidence: best.length > 1 ? 'low' : match.confidence,
      });
    }
  }
}
