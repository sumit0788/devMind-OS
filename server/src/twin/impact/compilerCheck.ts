import { builtinModules } from 'module';
import path from 'path';
import ts from 'typescript';
import { CompilerFinding, LineChange, LoadFailure } from './types.js';
import { RepositoryGraph } from './repositoryGraph.js';
import { lineNumbersBefore } from './lineDiff.js';
import { TS_EXTENSIONS } from './sourceFiles.js';
import { runsLater } from './tsGraph.js';

/** Style-level findings, and complaints about type packages that are not installed: neither says whether the code works. */
const IGNORED_CODES = new Set([6133, 6192, 6196, 6198, 7005, 7006, 7016, 7031, 7034, 2580, 2581, 2582, 2591, 2592, 2593, 80001]);

/** Reported by the checker, but every JavaScript engine rejects the whole file for them. */
const REJECTED_CODES = new Set([1013, 1100, 1102, 1104, 1105, 1108, 1113, 1155, 1163, 1308, 2451, 2528]);
const UNDEFINED_NAME_CODES = new Set([2304, 2448, 2552, 18004]);
const MISSING_EXPORT_CODES = new Set([1192, 2305, 2459, 2460, 2613, 2614, 2724]);
const MISSING_MODULE_CODE = 2307;
const DUPLICATE_CODES = new Set([2300, 2393]);
/** In plain JavaScript a type mismatch is a guess about intent. These errors are not. */
const CERTAIN_IN_JAVASCRIPT = new Set([
  ...REJECTED_CODES, ...UNDEFINED_NAME_CODES, ...MISSING_EXPORT_CODES, ...DUPLICATE_CODES, MISSING_MODULE_CODE, 2339, 2349, 2351, 2551,
]);

export interface FailureFinding {
  finding: CompilerFinding;
  kind: LoadFailure['kind'];
  cause: string;
}

export interface CompilerCheck {
  findings: CompilerFinding[];
  /** The findings that stop their file from loading at all. */
  failures: FailureFinding[];
  /** Files left out because the time was up. */
  unchecked: string[];
}

interface Diagnosis {
  key: string;
  finding: CompilerFinding;
  item: ts.Diagnostic;
}

/**
 * Type-checks the given files before and after the change and returns only the errors the change introduced.
 * Errors that exist in both versions (missing packages, loose JavaScript) cancel out.
 */
export function findNewCompilerErrors(
  before: RepositoryGraph,
  after: RepositoryGraph,
  files: string[],
  changedLines: Map<string, LineChange[]>,
  timeLimitMs: number
): CompilerCheck {
  const result: CompilerCheck = { findings: [], failures: [], unchecked: [] };
  const deadline = Date.now() + timeLimitMs;
  for (const file of files) {
    if (!TS_EXTENSIONS.test(file)) continue;
    if (Date.now() > deadline) {
      result.unchecked.push(file);
      continue;
    }
    const lines = changedLines.get(file);
    const oldLine = lines && lineNumbersBefore(lines);
    const known = new Map<string, number>();
    for (const item of diagnosticsOf(before, file)) known.set(item.key, (known.get(item.key) || 0) + 1);
    for (const { key, finding, item } of diagnosticsOf(after, file)) {
      const remaining = known.get(key) || 0;
      if (remaining > 0) {
        known.set(key, remaining - 1);
        continue;
      }
      const entityId = after.builder.entityAt(file, finding.line)?.id;
      const line = oldLine ? oldLine(finding.line) : finding.line;
      // `box.size` on an object literal in edited JavaScript is a guess; in untouched code the change caused it.
      if (/\.[cm]?jsx?$/i.test(file) && (!CERTAIN_IN_JAVASCRIPT.has(item.code) || (item.code === 2339 && line === undefined))) continue;
      const reported: CompilerFinding = { ...finding, ...(line === undefined ? { isNewLine: true } : { line }), entityId };
      const failure = loadFailureOf(before, after, file, item, Boolean(lines));
      if (failure === 'ignore') continue;
      result.findings.push(reported);
      if (failure) result.failures.push({ finding: reported, ...failure });
    }
  }
  return result;
}

function diagnosticsOf(graph: RepositoryGraph, file: string): Diagnosis[] {
  const source = graph.project.sourceFile(file);
  if (!source) return [];
  return graph.project.program
    .getSemanticDiagnostics(source)
    .filter((item) => item.category === ts.DiagnosticCategory.Error && item.start !== undefined && !IGNORED_CODES.has(item.code))
    .map((item) => {
      const line = source.getLineAndCharacterOfPosition(item.start!).line + 1;
      const snippet = graph.store.snippet(file, line);
      const message = ts.flattenDiagnosticMessageText(item.messageText, ' ').slice(0, 300);
      return { key: `${item.code}|${message}|${snippet}`, finding: { file, line, code: `TS${item.code}`, message, snippet }, item };
    });
}

/** Tells whether an error stops the file from loading, as opposed to failing once the code around it runs. */
function loadFailureOf(
  before: RepositoryGraph,
  after: RepositoryGraph,
  file: string,
  item: ts.Diagnostic,
  isChanged: boolean
): Pick<FailureFinding, 'kind' | 'cause'> | 'ignore' | undefined {
  const source = after.project.sourceFile(file)!;
  const node = nodeAt(source, item.start!);
  if (REJECTED_CODES.has(item.code)) return { kind: 'syntax', cause: ts.flattenDiagnosticMessageText(item.messageText, ' ') };
  if (DUPLICATE_CODES.has(item.code)) {
    // Two functions of the same name are only an error in modules, and two types never exist at runtime.
    const rejected = item.code === 2393 ? ts.isExternalModule(source) && isTopLevel(node) : isValueDeclaration(node.parent);
    return rejected ? { kind: 'syntax', cause: `\`${node.getText(source)}\` is declared twice` } : undefined;
  }
  if (UNDEFINED_NAME_CODES.has(item.code)) {
    if (runsLater(node) || isInType(node) || ts.isTypeOfExpression(node.parent) || createsGlobal(source, node)) return undefined;
    const name = node.getText(source);
    return { kind: 'undefined-name', cause: item.code === 2448 ? `\`${name}\` is used before it is defined` : `\`${name}\` is used while the file loads, but nothing defines it` };
  }

  const statement = ts.findAncestor(node, (parent) => ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) as ts.ImportDeclaration | ts.ExportDeclaration | undefined;
  if (item.code === MISSING_MODULE_CODE) {
    if (!ts.isStringLiteralLike(node)) return undefined;
    const isInternal = after.project.isBrokenInternalImport(file, node.text);
    if (!isInternal && isKnownPackage(after, file, node.text)) return 'ignore';
    // Importers of a removed file are found through the graph, which also knows which of them only use its types.
    if (!isChanged || (statement ? isTypeOnly(statement) : runsLater(node))) return undefined;
    return isInternal
      ? { kind: 'missing-file', cause: `it imports \`${node.text}\`, which does not exist` }
      : { kind: 'missing-package', cause: `it imports the package \`${node.text}\`, which no package.json lists` };
  }
  if (MISSING_EXPORT_CODES.has(item.code) && statement && !isTypeOnly(statement)) {
    const specifier = ts.findAncestor(node, (parent) => ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) as ts.ImportSpecifier | ts.ExportSpecifier | undefined;
    if (specifier?.isTypeOnly || (!isChanged && wasOnlyType(before, file, item.start!))) return undefined;
    const from = statement.moduleSpecifier && ts.isStringLiteralLike(statement.moduleSpecifier) ? statement.moduleSpecifier.text : 'a file';
    const name = specifier ? `\`${(specifier.propertyName || specifier.name).text}\`` : 'a default export';
    return { kind: 'missing-export', cause: `it imports ${name} from \`${from}\`, which does not export it` };
  }
  return undefined;
}

function nodeAt(source: ts.SourceFile, position: number): ts.Node {
  let current: ts.Node = source;
  for (;;) {
    const child: ts.Node | undefined = ts.forEachChild(current, (candidate) => (candidate.getStart(source) <= position && candidate.end > position ? candidate : undefined));
    if (!child) return current;
    current = child;
  }
}

function isTypeOnly(statement: ts.ImportDeclaration | ts.ExportDeclaration): boolean {
  return ts.isImportDeclaration(statement) ? Boolean(statement.importClause?.isTypeOnly) : statement.isTypeOnly;
}

/** The importing file did not change, so the name is at the same position in the old program, where it still resolves. */
function wasOnlyType(before: RepositoryGraph, file: string, position: number): boolean {
  const source = before.project.sourceFile(file);
  const node = source && nodeAt(source, position);
  const specifier = node && (ts.findAncestor(node, (parent) => ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) as ts.ImportSpecifier | undefined);
  const symbol = specifier && before.project.checker.getSymbolAtLocation(specifier.name);
  const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? before.project.checker.getAliasedSymbol(symbol) : symbol;
  return Boolean(target?.declarations?.length) && !(target!.flags & ts.SymbolFlags.Value);
}

function isInType(node: ts.Node): boolean {
  return Boolean(
    ts.findAncestor(node, (parent) => {
      if (ts.isTypeNode(parent)) return !ts.isExpressionWithTypeArguments(parent) || !extendsClass(parent);
      return ts.isInterfaceDeclaration(parent) || ts.isTypeAliasDeclaration(parent);
    })
  );
}

/** `class A extends B` evaluates `B`; `implements B` does not. */
function extendsClass(node: ts.ExpressionWithTypeArguments): boolean {
  return ts.isHeritageClause(node.parent) && node.parent.token === ts.SyntaxKind.ExtendsKeyword && ts.isClassLike(node.parent.parent);
}

/** Outside of modules and strict mode, `x = 1` without a declaration is allowed and creates a global variable. */
function createsGlobal(source: ts.SourceFile, node: ts.Node): boolean {
  const isAssigned = ts.isBinaryExpression(node.parent) && node.parent.left === node && node.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken;
  if (!isAssigned || !/\.c?js$/i.test(source.fileName)) return false;
  return !source.statements.some(
    (statement) => ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement) || ts.isExportAssignment(statement) || (ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression) && statement.expression.text === 'use strict')
  );
}

function isTopLevel(node: ts.Node): boolean {
  return Boolean(node.parent && ts.isSourceFile(node.parent.parent));
}

function isValueDeclaration(node: ts.Node): boolean {
  return ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node) || ts.isClassDeclaration(node) || ts.isVariableDeclaration(node) || ts.isBindingElement(node);
}

/** Built into Node or listed in a package.json: such a module exists even when it is not installed here. */
function isKnownPackage(graph: RepositoryGraph, file: string, specifier: string): boolean {
  const name = specifier.replace(/^node:/, '').match(/^(@[^/]+\/[^/]+|[^/]+)/)?.[1] || specifier;
  if (specifier.startsWith('node:') || builtinModules.includes(name)) return true;
  for (let directory = path.posix.dirname(file); ; directory = path.posix.dirname(directory)) {
    const manifest = directory === '.' ? 'package.json' : `${directory}/package.json`;
    if ((graph.store.entitiesByFile.get(manifest) || []).some((entity) => entity.kind === 'package' && (entity.name === name || entity.name === `@types/${name}`))) return true;
    if (directory === '.' || directory === '/') return false;
  }
}
