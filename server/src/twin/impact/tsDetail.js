import ts from 'typescript';
import { initializerOf, isFunctionNode, unwrapExpression, unwrapFunction } from './tsGraph.js';

const TYPE_FORMAT = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

/** Everything needed to decide whether, and how, an entity differs between two versions of a file. */
export function describeTsEntity(builder, checker, entity) {
  const node = builder.entityNodes.get(entity.id);
  if (!node) return { tokens: [], responseKeys: [] };
  const detail = { tokens: ownTokens(builder, node, entity), responseKeys: responseKeysOf(builder, node, entity) };

  const fn = functionBehind(node);
  if (fn) {
    detail.signature = signatureOf(checker, fn);
  } else if (['variable', 'property', 'field', 'type'].includes(entity.kind) && !ts.isBindingElement(node)) {
    const typed = ts.isTypeAliasDeclaration(node) ? node.name : node;
    // Widened, so that `3000` -> `4000` is a new value but not a new type.
    const type = checker.getBaseTypeOfLiteralType(checker.getTypeAtLocation(typed));
    detail.valueType = checker.typeToString(type, undefined, TYPE_FORMAT);
  }
  return detail;
}

function functionBehind(node) {
  if (isFunctionNode(node)) return node;
  if (ts.isMethodSignature(node)) return node;
  const initializer = initializerOf(node);
  return initializer && unwrapFunction(initializer);
}

function signatureOf(checker, fn) {
  const signature = checker.getSignatureFromDeclaration(fn);
  return {
    isAsync: Boolean(ts.canHaveModifiers(fn) && ts.getModifiers(fn)?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)),
    returnType: signature ? checker.typeToString(checker.getReturnTypeOfSignature(signature), fn, TYPE_FORMAT) : 'unknown',
    params: fn.parameters.map((parameter) => ({
      name: parameter.name.getText().replace(/\s+/g, ' '),
      type: checker.typeToString(checker.getTypeAtLocation(parameter), fn, TYPE_FORMAT),
      optional: Boolean(parameter.questionToken || parameter.initializer || parameter.dotDotDotToken),
      destructuredKeys: ts.isObjectBindingPattern(parameter.name)
        ? parameter.name.elements.map((element) => (element.propertyName || element.name).getText())
        : undefined,
    })),
  };
}

/** Leaf tokens of the entity's own code. Nested entities are compared separately, so their tokens are left out. */
function ownTokens(builder, root, entity) {
  const tokens = [];
  if (entity.exported) tokens.push('export');
  if (ts.isVariableDeclaration(root) && ts.isVariableDeclarationList(root.parent)) {
    tokens.push(root.parent.flags & ts.NodeFlags.Const ? 'const' : root.parent.flags & ts.NodeFlags.Let ? 'let' : 'var');
  }
  const source = root.getSourceFile();

  const visit = (node) => {
    if (ts.isJSDoc(node)) return;
    const own = builder.nodeToEntity.get(node);
    if (own && own !== entity) return;
    // Of the module itself only the export list is "own" code: every other statement has its own entity.
    if (entity.kind === 'module' && node !== root && node.parent === root && !ts.isExportDeclaration(node) && !ts.isExportAssignment(node)) return;
    if (ts.isStringLiteralLike(node)) {
      tokens.push(JSON.stringify(node.text));
      return;
    }
    if (ts.isJsxText(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim();
      if (text) tokens.push(text);
      return;
    }
    const children = node.getChildren(source);
    if (children.length === 0) {
      const text = node.getText(source);
      // Separators come and go with neighbouring entities and formatting; they carry no meaning of their own.
      if (text && text !== ',' && text !== ';') tokens.push(text);
      return;
    }
    children.forEach(visit);
  };

  if (entity.kind === 'module') {
    root.statements.forEach((statement) => {
      if (ts.isExportDeclaration(statement) || (ts.isExportAssignment(statement) && !builder.nodeToEntity.has(statement))) visit(statement);
    });
  } else {
    visit(root);
  }
  return tokens;
}

function responseKeysOf(builder, root, entity) {
  const keys = new Set();
  if (['module', 'class', 'interface', 'type'].includes(entity.kind)) return [];

  const addKeys = (literal, prefix) => {
    for (const property of literal.properties) {
      if (!property.name) continue;
      const name = `${prefix}${property.name.getText().replace(/^['"]|['"]$/g, '')}`;
      keys.add(name);
      const value = ts.isPropertyAssignment(property) ? unwrapExpression(property.initializer) : undefined;
      if (value && ts.isObjectLiteralExpression(value)) addKeys(value, `${name}.`);
    }
  };
  const visit = (node) => {
    const own = builder.nodeToEntity.get(node);
    if (own && own !== entity) return;
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^(json|send|jsonp)$/.test(node.expression.name.text)) {
      const receiver = node.expression.expression.getText();
      const payload = node.arguments[0] && unwrapExpression(node.arguments[0]);
      if (/^(res|response|reply|ctx|c|NextResponse|Response)\b/.test(receiver) && payload && ts.isObjectLiteralExpression(payload)) addKeys(payload, '');
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return Array.from(keys).sort();
}
