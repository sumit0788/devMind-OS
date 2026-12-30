/** Response of POST /api/v1/twin/simulate. */

/** Per-item risk follows from what the engine established: expected breakage, changed behaviour, or a weaker link. */
export function itemRisk(item) {
  if (item.effect === 'breaking' || item.compilerErrors?.length) return 'HIGH';
  return item.effect === 'type' || item.confidence === 'low' ? 'LOW' : 'MEDIUM';
}

const KIND_LABELS = { ui_route: 'page', style: 'CSS rule', module: 'file' };

export const kindLabel = (kind) => KIND_LABELS[kind] || kind;

export const FUNCTION_KINDS = new Set(['function', 'component', 'hook', 'method', 'class']);
