import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import { listProjectFiles } from './impact/sourceFiles.js';

const traverse = (traverseModule.default || traverseModule);

const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
function normalizePath(value) {
  return value.replace(/\\/g, '/');
}

function lineSnippet(lines, line) {
  return (lines[Math.max(0, line - 1)] || '').trim();
}

export function categoryForPath(filePath) {
  const p = filePath.toLowerCase();
  if (p.includes('__tests__') || p.includes('.test.') || p.includes('.spec.')) return 'test';
  if (p.includes('route') || p.includes('controller') || p.includes('api')) return 'api';
  if (p.includes('service')) return 'service';
  if (p.includes('model') || p.includes('schema') || p.includes('prisma')) return 'db_table';
  return 'file';
}

function isComponentName(name, ext) {
  return ['.tsx', '.jsx'].includes(ext) && /^[A-Z]/.test(name);
}

function symbolKind(name, baseKind, ext) {
  if (baseKind === 'function' && name.startsWith('use') && /^[a-z]/.test(name.slice(3, 4))) return 'hook';
  if ((baseKind === 'function' || baseKind === 'variable') && isComponentName(name, ext)) return 'component';
  return baseKind;
}

function getMemberName(node) {
  if (!node) return '';
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'StringLiteral') return node.value;
  return '';
}

function getCallName(callee) {
  if (!callee) return '';
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' || callee.type === 'OptionalMemberExpression') {
    const objectName = getCallName(callee.object);
    const propertyName = getMemberName(callee.property);
    return propertyName || objectName;
  }
  return '';
}

function getJsxName(node) {
  if (!node) return '';
  if (node.type === 'JSXIdentifier') return node.name;
  if (node.type === 'JSXMemberExpression') return getJsxName(node.property) || getJsxName(node.object);
  return '';
}

function getJsxStringAttribute(attributes, name) {
  const attr = attributes.find((item) => item.type === 'JSXAttribute' && item.name?.name === name);
  if (!attr) return undefined;
  if (attr.value?.type === 'StringLiteral') return attr.value.value;
  return undefined;
}

function getJsxElementComponentName(value) {
  const expression = value?.expression;
  const opening = expression?.openingElement;
  return getJsxName(opening?.name) || undefined;
}

function isExported(pathRef) {
  let current = pathRef;
  while (current) {
    const type = current.parent?.type;
    if (type === 'ExportNamedDeclaration' || type === 'ExportDefaultDeclaration') return true;
    current = current.parentPath;
  }
  return false;
}

function getEnclosingSymbolId(symbols, filePath, line) {
  const candidates = symbols
    .filter((s) => s.filePath === filePath && s.line <= line && s.endLine >= line)
    .sort((a, b) => (a.endLine - a.line) - (b.endLine - b.line));
  return candidates[0]?.id;
}

function parseSourceFile(rootDir, absolutePath, relativePath, ext) {
  const content = fs.readFileSync(absolutePath, 'utf-8');
  const lines = content.split('\n');
  const imports = [];
  const exports = [];
  const symbols = [];
  const calls = [];
  const routes = [];
  const exportedNames = new Set();
  let complexity = 1;

  if (SOURCE_EXTENSIONS.has(ext)) {
    try {
      const ast = parse(content, {
        sourceType: 'unambiguous',
        plugins: ['typescript', 'jsx', 'classProperties', 'decorators-legacy', 'objectRestSpread', 'dynamicImport'],
        errorRecovery: true,
      });

      traverse(ast, {
        ImportDeclaration(pathRef) {
          const line = pathRef.node.loc?.start?.line || 1;
          imports.push({
            source: pathRef.node.source?.value || '',
            specifiers: (pathRef.node.specifiers || []).map((specifier) => ({
              imported: specifier.imported?.name || specifier.local?.name || 'default',
              local: specifier.local?.name || specifier.imported?.name || 'default',
            })),
            line,
            snippet: lineSnippet(lines, line),
          });
        },
        ExportNamedDeclaration(pathRef) {
          const line = pathRef.node.loc?.start?.line || 1;
          for (const specifier of pathRef.node.specifiers || []) {
            const localName = specifier.local?.name || specifier.exported?.name;
            const exportName = specifier.exported?.name || localName;
            if (!localName || !exportName) continue;
            exportedNames.add(localName);
            exports.push({
              name: exportName,
              localName,
              line,
              snippet: lineSnippet(lines, line),
            });
          }
        },
        ExportDefaultDeclaration(pathRef) {
          const line = pathRef.node.loc?.start?.line || 1;
          const declaration = pathRef.node.declaration;
          const localName = declaration?.id?.name || declaration?.name || 'default';
          if (localName !== 'default') exportedNames.add(localName);
          exports.push({
            name: 'default',
            localName,
            line,
            snippet: lineSnippet(lines, line),
          });
        },
        CallExpression(pathRef) {
          const line = pathRef.node.loc?.start?.line || 1;
          const callName = getCallName(pathRef.node.callee);
          if (callName) {
            calls.push({
              name: callName,
              filePath: relativePath,
              line,
              snippet: lineSnippet(lines, line),
            });
          }

          if (pathRef.node.callee?.type === 'MemberExpression') {
            const method = getMemberName(pathRef.node.callee.property).toLowerCase();
            const firstArg = pathRef.node.arguments?.[0];
            const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'del', 'use', 'all']);
            if (httpMethods.has(method) && firstArg?.type === 'StringLiteral') {
              const handlerArg = [...(pathRef.node.arguments || [])].reverse().find((arg) => arg.type === 'Identifier');
              routes.push({
                id: `route:${relativePath}:${line}:${method}:${firstArg.value}`,
                method: method === 'del' ? 'delete' : method,
                routePath: firstArg.value,
                filePath: relativePath,
                line,
                handler: handlerArg?.name,
                snippet: lineSnippet(lines, line),
              });
            }
          }
        },
        JSXElement(pathRef) {
          const opening = pathRef.node.openingElement;
          const line = opening?.loc?.start?.line || pathRef.node.loc?.start?.line || 1;
          const jsxName = getJsxName(opening?.name);
          if (jsxName && /^[A-Z]/.test(jsxName)) {
            calls.push({
              name: jsxName,
              filePath: relativePath,
              line,
              snippet: lineSnippet(lines, line),
            });
          }

          if (jsxName === 'Route') {
            const explicitPath = getJsxStringAttribute(opening.attributes || [], 'path');
            const isIndexRoute = (opening.attributes || []).some((attr) => attr.type === 'JSXAttribute' && attr.name?.name === 'index');
            const routePath = explicitPath || (isIndexRoute ? 'index' : undefined);
            const elementAttr = (opening.attributes || []).find((attr) => attr.type === 'JSXAttribute' && attr.name?.name === 'element');
            const handler = getJsxElementComponentName(elementAttr?.value);
            if (routePath) {
              routes.push({
                id: `route:${relativePath}:${line}:route:${routePath}`,
                method: 'route',
                routePath,
                filePath: relativePath,
                line,
                handler,
                snippet: lineSnippet(lines, line),
              });
            }
          }
        },
        FunctionDeclaration(pathRef) {
          const name = pathRef.node.id?.name;
          if (!name) return;
          const line = pathRef.node.loc?.start?.line || 1;
          const endLine = pathRef.node.loc?.end?.line || line;
          symbols.push({
            id: `symbol:${relativePath}:${name}:${line}`,
            name,
            kind: symbolKind(name, 'function', ext),
            filePath: relativePath,
            line,
            endLine,
            exported: isExported(pathRef),
            snippet: lineSnippet(lines, line),
          });
        },
        ClassDeclaration(pathRef) {
          const name = pathRef.node.id?.name;
          if (!name) return;
          const line = pathRef.node.loc?.start?.line || 1;
          symbols.push({
            id: `symbol:${relativePath}:${name}:${line}`,
            name,
            kind: 'class',
            filePath: relativePath,
            line,
            endLine: pathRef.node.loc?.end?.line || line,
            exported: isExported(pathRef),
            snippet: lineSnippet(lines, line),
          });
        },
        TSInterfaceDeclaration(pathRef) {
          const name = pathRef.node.id?.name;
          if (!name) return;
          const line = pathRef.node.loc?.start?.line || 1;
          symbols.push({
            id: `symbol:${relativePath}:${name}:${line}`,
            name,
            kind: 'interface',
            filePath: relativePath,
            line,
            endLine: pathRef.node.loc?.end?.line || line,
            exported: isExported(pathRef),
            snippet: lineSnippet(lines, line),
          });
        },
        TSTypeAliasDeclaration(pathRef) {
          const name = pathRef.node.id?.name;
          if (!name) return;
          const line = pathRef.node.loc?.start?.line || 1;
          symbols.push({
            id: `symbol:${relativePath}:${name}:${line}`,
            name,
            kind: 'type',
            filePath: relativePath,
            line,
            endLine: pathRef.node.loc?.end?.line || line,
            exported: isExported(pathRef),
            snippet: lineSnippet(lines, line),
          });
        },
        VariableDeclarator(pathRef) {
          const name = pathRef.node.id?.name;
          if (!name) return;
          const initType = pathRef.node.init?.type || '';
          if (!['ArrowFunctionExpression', 'FunctionExpression'].includes(initType) && !isComponentName(name, ext)) return;
          const line = pathRef.node.loc?.start?.line || 1;
          symbols.push({
            id: `symbol:${relativePath}:${name}:${line}`,
            name,
            kind: symbolKind(name, initType ? 'function' : 'variable', ext),
            filePath: relativePath,
            line,
            endLine: pathRef.node.loc?.end?.line || line,
            exported: isExported(pathRef),
            snippet: lineSnippet(lines, line),
          });
        },
        IfStatement() {
          complexity += 1;
        },
        ForStatement() {
          complexity += 1;
        },
        ForInStatement() {
          complexity += 1;
        },
        ForOfStatement() {
          complexity += 1;
        },
        WhileStatement() {
          complexity += 1;
        },
        SwitchCase() {
          complexity += 1;
        },
        ConditionalExpression() {
          complexity += 1;
        },
        CatchClause() {
          complexity += 1;
        },
      });
      for (const symbol of symbols) {
        if (exportedNames.has(symbol.name)) symbol.exported = true;
      }
    } catch {
      parseTextFallback(relativePath, lines, ext, imports, exports, symbols, calls, routes);
    }
  } else {
    parseTextFallback(relativePath, lines, ext, imports, exports, symbols, calls, routes);
  }

  for (const call of calls) {
    call.fromSymbolId = getEnclosingSymbolId(symbols, relativePath, call.line);
  }

  return {
    absolutePath,
    relativePath,
    extension: ext,
    linesOfCode: lines.length,
    content,
    lines,
    category: categoryForPath(relativePath),
    imports,
    exports,
    symbols,
    calls,
    routes,
    complexity,
  };
}

function parseTextFallback(
  relativePath,
  lines,
  ext,
  imports,
  exports,
  symbols,
  calls,
  routes
) {
  for (let i = 0; i < lines.length; i++) {
    const line = i + 1;
    const trimmed = lines[i].trim();
    const importMatch = trimmed.match(/(?:import\s+.*?\s+from\s+|require\()\s*['"]([^'"]+)['"]/);
    if (importMatch) {
      imports.push({ source: importMatch[1], specifiers: [], line, snippet: trimmed });
    }

    const exportMatch = trimmed.match(/^export\s+(?:default\s+)?(?:function|class|const|let|var|interface|type)?\s*([A-Za-z_$][\w$]*)?/);
    if (exportMatch) {
      const localName = exportMatch[1] || 'default';
      exports.push({ name: trimmed.includes('default') ? 'default' : localName, localName, line, snippet: trimmed });
    }

    const funcMatch =
      trimmed.match(/(?:function|def|fn|func)\s+([A-Za-z_$][\w$]*)/) ||
      trimmed.match(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/);
    if (funcMatch) {
      symbols.push({
        id: `symbol:${relativePath}:${funcMatch[1]}:${line}`,
        name: funcMatch[1],
        kind: symbolKind(funcMatch[1], 'function', ext),
        filePath: relativePath,
        line,
        endLine: line,
        exported: trimmed.startsWith('export '),
        snippet: trimmed,
      });
    }

    const classMatch = trimmed.match(/(?:class|interface|struct|type)\s+([A-Za-z_$][\w$]*)/);
    if (classMatch) {
      symbols.push({
        id: `symbol:${relativePath}:${classMatch[1]}:${line}`,
        name: classMatch[1],
        kind: trimmed.startsWith('interface') ? 'interface' : 'class',
        filePath: relativePath,
        line,
        endLine: line,
        exported: trimmed.startsWith('export '),
        snippet: trimmed,
      });
    }

    const routeMatch = trimmed.match(/\.(get|post|put|patch|delete|use|all)\(\s*['"]([^'"]+)['"]/i);
    if (routeMatch) {
      routes.push({
        id: `route:${relativePath}:${line}:${routeMatch[1].toLowerCase()}:${routeMatch[2]}`,
        method: routeMatch[1].toLowerCase(),
        routePath: routeMatch[2],
        filePath: relativePath,
        line,
        snippet: trimmed,
      });
    }

    const callMatches = trimmed.matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/g);
    for (const match of callMatches) {
      if (!['if', 'for', 'while', 'switch', 'catch', 'function'].includes(match[1])) {
        calls.push({ name: match[1], filePath: relativePath, line, snippet: trimmed });
      }
    }
  }
}

export class RepositoryIndexBuilder {
  static build(rootDir = process.cwd()) {
    const files = listProjectFiles(rootDir).map((file) =>
      parseSourceFile(rootDir, path.join(rootDir, file), file, path.extname(file).toLowerCase())
    );

    const fileByPath = new Map(files.map((file) => [file.relativePath, file]));
    const symbols = files.flatMap((file) => file.symbols);
    const routes = files.flatMap((file) => file.routes);
    const imports = files.flatMap((file) => file.imports.map((imp) => imp));
    const exports = files.flatMap((file) => file.exports);
    const calls = files.flatMap((file) => file.calls);
    const symbolsByName = new Map();
    const importDependents = new Map();
    const importEdges = [];
    const callEdges = [];
    const routeEdges = [];
    const externalDependencies = new Map();

    for (const file of files) {
      importDependents.set(file.relativePath, new Set());
      for (const symbol of file.symbols) {
        const key = symbol.name.toLowerCase();
        symbolsByName.set(key, [...(symbolsByName.get(key) || []), symbol]);
      }
    }

    for (const file of files.filter((item) => path.basename(item.relativePath) === 'package.json')) {
      this.indexPackageManifest(file, externalDependencies);
    }

    for (const file of files) {
      for (const imp of file.imports) {
        const resolvedFile = this.resolveImport(file.relativePath, imp.source, fileByPath);
        imp.resolvedFile = resolvedFile;
        if (resolvedFile) {
          importEdges.push({
            source: file.relativePath,
            target: resolvedFile,
            evidence: {
              file: file.relativePath,
              line: imp.line,
              snippet: imp.snippet,
              relationship: `imports ${resolvedFile}`,
            },
          });
          importDependents.get(resolvedFile)?.add(file.relativePath);
        } else if (imp.source && !imp.source.startsWith('.')) {
          const packageName = imp.source.split('/')[0].startsWith('@')
            ? imp.source.split('/').slice(0, 2).join('/')
            : imp.source.split('/')[0];
          imp.packageName = packageName;
          const evidence = {
            file: file.relativePath,
            line: imp.line,
            snippet: imp.snippet,
            relationship: `imports package ${packageName}`,
          };
          externalDependencies.set(packageName, [...(externalDependencies.get(packageName) || []), evidence]);
        }
      }
    }

    for (const file of files) {
      for (const call of file.calls) {
        const possibleTargets = symbolsByName.get(call.name.toLowerCase()) || [];
        const importedTarget = this.findImportedSymbolTarget(file, call.name, possibleTargets);
        const sameFileTarget = possibleTargets.find((symbol) => symbol.filePath === file.relativePath);
        const target = importedTarget || sameFileTarget;
        if (target && target.filePath !== file.relativePath) {
          callEdges.push({
            sourceFile: file.relativePath,
            targetSymbolId: target.id,
            evidence: {
              file: file.relativePath,
              line: call.line,
              snippet: call.snippet,
              relationship: `calls ${target.name}`,
              symbol: target.name,
            },
          });
        }
      }

      for (const route of file.routes) {
        if (!route.handler) continue;
        const handler = symbols.find((symbol) => symbol.filePath === file.relativePath && symbol.name === route.handler)
          || this.findImportedSymbolTarget(file, route.handler, symbolsByName.get(route.handler.toLowerCase()) || []);
        if (handler) {
          routeEdges.push({
            routeId: route.id,
            handlerSymbolId: handler.id,
            evidence: {
              file: route.filePath,
              line: route.line,
              snippet: route.snippet,
              relationship: `routes ${route.method.toUpperCase()} ${route.routePath} to ${handler.name}`,
              symbol: handler.name,
            },
          });
        }
      }
    }

    return {
      rootDir,
      repositoryName: path.basename(rootDir),
      files,
      symbols,
      routes,
      imports,
      calls,
      exports,
      importEdges,
      callEdges,
      routeEdges,
      externalDependencies,
      fileByPath,
      symbolsByName,
      importDependents,
    };
  }

  static indexPackageManifest(file, externalDependencies) {
    try {
      const parsed = JSON.parse(file.content);
      const dependencyBlocks = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
      for (const block of dependencyBlocks) {
        const deps = parsed?.[block];
        if (!deps || typeof deps !== 'object') continue;
        for (const [packageName, version] of Object.entries(deps)) {
          const line = file.lines.findIndex((item) => item.includes(`"${packageName}"`)) + 1 || 1;
          const evidence = {
            file: file.relativePath,
            line,
            snippet: lineSnippet(file.lines, line),
            relationship: `declares ${block} package ${packageName}@${String(version)}`,
            symbol: packageName,
          };
          externalDependencies.set(packageName, [...(externalDependencies.get(packageName) || []), evidence]);
        }
      }
    } catch {
      // Ignore malformed package manifests; source import scanning still records package use.
    }
  }

  static resolveImport(sourceFile, importSource, fileByPath) {
    if (!importSource.startsWith('.')) return undefined;
    const sourceDir = path.posix.dirname(sourceFile);
    const base = normalizePath(path.posix.normalize(path.posix.join(sourceDir, importSource)));
    const candidates = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.js`,
      `${base}.jsx`,
      `${base}.mjs`,
      `${base}.cjs`,
      `${base}/index.ts`,
      `${base}/index.tsx`,
      `${base}/index.js`,
      `${base}/index.jsx`,
    ];
    return candidates.find((candidate) => fileByPath.has(candidate));
  }

  static findImportedSymbolTarget(
    file,
    localName,
    possibleTargets
  ) {
    for (const imp of file.imports) {
      if (!imp.resolvedFile) continue;
      const specifierMatch = imp.specifiers.some((specifier) => specifier.local === localName || specifier.imported === localName);
      if (specifierMatch) {
        return possibleTargets.find((symbol) => symbol.filePath === imp.resolvedFile);
      }
    }
    return undefined;
  }
}

/** Reads the operation and the name it applies to from a request such as "Rename function findUser to lookupUser". */
export function parseChangeRequest(input) {
  const raw = (input.changeDescription || '').trim();
  const operation = operationOf(raw) || operationOf((input.changeType || '').replace(/_/g, ' ')) || 'unknown';
  const lower = raw.toLowerCase();

  let targetKind = 'unknown';
  if (/\b(function|component|class|hook|symbol|method)\b/.test(lower)) targetKind = 'symbol';
  else if (/\b(file|module)\b/.test(lower)) targetKind = 'file';
  else if (/\b(route|endpoint|api)\b|(^|\s)\/[a-z0-9_./:-]+/.test(lower)) targetKind = 'route';
  else if (/\b(dependency|package|library)\b/.test(lower)) targetKind = 'dependency';

  const kind = '(?:(?:the\\s+)?(?:function|component|class|hook|symbol|method|variable|field|file|module|dependency|package|library)\\s+)';
  const name = '[`\'"]?([@A-Za-z_$][\\w$./@-]*)[`\'"]?';
  const rename = raw.match(new RegExp(`\\brename\\s+${kind}?${name}\\s+(?:to|into|as)\\s+${name}`, 'i'));
  const pointed = rename || raw.match(new RegExp(`\\b(?:remove|delete|drop|rename)\\s+${kind}?${name}`, 'i')) || raw.match(new RegExp(`\\b${kind}${name}`, 'i'));
  const targetText = pointed?.[1].replace(/[.,;:]+$/, '');

  return {
    raw,
    operation,
    targetKind,
    targetText,
    requestedValue: rename?.[2].replace(/[.,;:]+$/, ''),
    searchedTerms: [input.fileName, input.targetId, input.symbol, targetText].filter((item) => Boolean(item)),
  };
}

function operationOf(text) {
  const lower = text.toLowerCase();
  if (/\brename\b/.test(lower)) return 'rename';
  if (/\b(remove|delete|drop)\b/.test(lower)) return 'remove';
  if (/\b(refactor|rework|split|extract)\b/.test(lower)) return 'refactor';
  if (/\b(api|route|endpoint|response|payload|contract)\b/.test(lower)) return 'api';
  if (/\b(dependency|package|library)\b/.test(lower)) return 'dependency';
  if (/\b(auth|authentication|login|session|token|jwt|oauth)\b/.test(lower)) return 'auth';
  if (/\b(change|modify|update|replace)\b/.test(lower)) return 'change';
  return undefined;
}
