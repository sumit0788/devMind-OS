import { CodeEntity, EntityDetail } from './types.js';
import { GraphStore } from './graphStore.js';
import { DataModel } from './tsGraph.js';

interface PrismaBlock {
  entity: CodeEntity;
  children: CodeEntity[];
}

/** Models, enums and fields of a Prisma schema. The format is line based, so no general parser is needed. */
export function collectPrismaSchema(store: GraphStore, file: string, text: string, models: Map<string, DataModel>) {
  const lines = text.split('\n');
  store.setSource(file, text);
  const moduleEntity = store.addModule(file, lines.length);
  const blocks = new Map<string, PrismaBlock>();
  const fieldTypes: { model: DataModel; field: CodeEntity; type: string }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const header = stripComment(lines[i]).match(/^\s*(model|enum|type)\s+(\w+)\s*\{/);
    if (!header) continue;
    let end = i + 1;
    while (end < lines.length && !/^\s*\}/.test(stripComment(lines[end]))) end++;
    const isEnum = header[1] === 'enum';
    const entity = store.addEntity({
      kind: isEnum ? 'enum' : 'model',
      name: header[2],
      file,
      line: i + 1,
      endLine: Math.min(end + 1, lines.length),
      container: moduleEntity,
      exported: true,
    });
    const model: DataModel = { name: header[2], entityId: entity.id, fields: new Map(), relations: new Map() };
    const block: PrismaBlock = { entity, children: [] };
    blocks.set(header[2], block);
    for (let j = i + 1; j < end; j++) {
      const content = stripComment(lines[j]);
      const member = content.match(isEnum ? /^\s*(\w+)/ : /^\s*(\w+)\s+(\w+)/);
      if (!member) continue;
      const field = store.addEntity({
        kind: isEnum ? 'property' : 'field',
        name: member[1],
        file,
        line: j + 1,
        endLine: j + 1,
        container: entity,
      });
      block.children.push(field);
      if (!isEnum) {
        model.fields.set(field.name, field.id);
        fieldTypes.push({ model, field, type: member[2] });
      }
    }
    if (!isEnum) models.set(header[2].charAt(0).toLowerCase() + header[2].slice(1), model);
    i = end;
  }

  for (const { model, field, type } of fieldTypes) {
    const target = blocks.get(type);
    if (!target) continue;
    if (target.entity.kind === 'model') model.relations.set(field.name, type);
    store.addEdge({
      from: field.id,
      to: target.entity.id,
      kind: 'TYPE_REF',
      file,
      line: field.line,
      description: `has type ${type}`,
      confidence: 'high',
    });
  }
}

function stripComment(line: string): string {
  return line.replace(/\/\/.*$/, '');
}

export function prismaDetail(store: GraphStore, entity: CodeEntity, text: string): EntityDetail {
  const lines = text.split('\n').slice(entity.line - 1, entity.endLine);
  const own = new Set(store.children(entity.id).map((child) => child.line));
  const tokens = lines
    .filter((_, index) => !own.has(entity.line + index))
    .flatMap((line) => stripComment(line).match(/"(?:[^"\\]|\\.)*"|@{0,2}\w+(?:\.\w+)*|[^\s\w]/g) || []);
  const valueType = entity.kind === 'field' ? stripComment(lines[0] || '').trim().split(/\s+/).slice(1).join(' ') : undefined;
  return { tokens: entity.kind === 'module' ? [] : tokens, valueType, responseKeys: [] };
}
