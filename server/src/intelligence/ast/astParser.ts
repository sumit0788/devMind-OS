import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';

export interface AstSymbol {
  name: string;
  kind: 'function' | 'class' | 'interface' | 'variable' | 'component' | 'route' | 'model' | 'controller' | 'service' | 'middleware' | 'hook' | 'socket';
  line: number;
}

export interface FileAstResult {
  filePath: string;
  parserEngine: 'BABEL_AST' | 'POLYGLOT_REGEX' | 'UNSUPPORTED_TEXT';
  functions: string[];
  classes: string[];
  components: string[];
  routes: string[];
  models: string[];
  controllers: string[];
  services: string[];
  middleware: string[];
  hooks: string[];
  socketEvents: string[];
  imports: string[];
  exports: string[];
  symbols: AstSymbol[];
  complexityScore: number;
}

export class AstParser {
  static parseFile(filePath: string): FileAstResult {
    const ext = path.extname(filePath).toLowerCase();
    const functions: string[] = [];
    const classes: string[] = [];
    const components: string[] = [];
    const routes: string[] = [];
    const models: string[] = [];
    const controllers: string[] = [];
    const services: string[] = [];
    const middleware: string[] = [];
    const hooks: string[] = [];
    const socketEvents: string[] = [];
    const imports: string[] = [];
    const exports: string[] = [];
    const symbols: AstSymbol[] = [];
    let complexityScore = 1;
    let parserEngine: FileAstResult['parserEngine'] = 'POLYGLOT_REGEX';

    try {
      const content = fs.readFileSync(filePath, 'utf-8');

      // Use Babel AST Parser for JS, JSX, TS, TSX files
      if (['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(ext)) {
        try {
          const ast = parse(content, {
            sourceType: 'module',
            plugins: [
              'typescript',
              'jsx',
              'classProperties',
              'decorators-legacy',
              'objectRestSpread',
              'dynamicImport',
            ],
            errorRecovery: true,
          });

          parserEngine = 'BABEL_AST';

          // Traverse AST Program statements
          if (ast.program && Array.isArray(ast.program.body)) {
            ast.program.body.forEach((node: any) => {
              const line = node.loc?.start?.line || 1;

              // ImportDeclarations
              if (node.type === 'ImportDeclaration') {
                const importSource = node.source?.value || '';
                imports.push(`import from '${importSource}'`);
              }

              // ExportNamedDeclaration / ExportDefaultDeclaration
              if (node.type === 'ExportNamedDeclaration' || node.type === 'ExportDefaultDeclaration') {
                exports.push(`export ${node.declaration?.id?.name || 'default'}`);
              }

              // FunctionDeclarations
              if (node.type === 'FunctionDeclaration' && node.id?.name) {
                const funcName = node.id.name;
                functions.push(funcName);
                symbols.push({ name: funcName, kind: 'function', line });

                if (funcName.startsWith('use') && /^[a-z]/.test(funcName)) hooks.push(funcName);
                if (/^[A-Z]/.test(funcName) && (ext === '.tsx' || ext === '.jsx')) components.push(funcName);
              }

              // ClassDeclarations
              if (node.type === 'ClassDeclaration' && node.id?.name) {
                const className = node.id.name;
                classes.push(className);
                symbols.push({ name: className, kind: 'class', line });
              }

              // VariableDeclarations (Arrow functions / Components)
              if (node.type === 'VariableDeclaration' && Array.isArray(node.declarations)) {
                node.declarations.forEach((decl: any) => {
                  if (decl.id?.name) {
                    const varName = decl.id.name;
                    if (decl.init?.type === 'ArrowFunctionExpression' || decl.init?.type === 'FunctionExpression') {
                      functions.push(varName);
                      symbols.push({ name: varName, kind: 'function', line });
                      if (varName.startsWith('use') && /^[a-z]/.test(varName)) hooks.push(varName);
                      if (/^[A-Z]/.test(varName) && (ext === '.tsx' || ext === '.jsx')) components.push(varName);
                    }
                  }
                });
              }
            });
          }
        } catch {
          // Fall back to polyglot regex parser if Babel AST recovery fails
          parserEngine = 'POLYGLOT_REGEX';
        }
      }

      // If non-JS/TS file or fallback, use Polyglot Regex Parser
      if (parserEngine === 'POLYGLOT_REGEX') {
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const lineNum = i + 1;
          const trimmed = line.trim();

          if (/\b(if|else if|for|while|switch|case|catch|\?\s*:)\b/.test(trimmed)) {
            complexityScore++;
          }

          if (trimmed.startsWith('import ') || trimmed.startsWith('from ') || trimmed.includes('require(')) {
            imports.push(trimmed);
          }

          if (trimmed.startsWith('export ')) {
            exports.push(trimmed);
          }

          // Functions (JS / TS / Python / Go / Rust)
          const funcMatch =
            trimmed.match(/(?:function|def|fn|func)\s+([a-zA-Z0-9_$]+)/) ||
            trimmed.match(/const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:\([^)]*\)|[a-zA-Z0-9_$]+)\s*=>/);
          if (funcMatch) {
            const funcName = funcMatch[1];
            functions.push(funcName);
            symbols.push({ name: funcName, kind: 'function', line: lineNum });
          }

          // Classes / Structs
          const classMatch = trimmed.match(/(?:class|struct|interface|type)\s+([a-zA-Z0-9_$]+)/);
          if (classMatch) {
            const className = classMatch[1];
            classes.push(className);
            symbols.push({ name: className, kind: 'class', line: lineNum });
          }
        }
      }
    } catch {
      parserEngine = 'UNSUPPORTED_TEXT';
    }

    return {
      filePath,
      parserEngine,
      functions,
      classes,
      components,
      routes,
      models,
      controllers,
      services,
      middleware,
      hooks,
      socketEvents,
      imports,
      exports,
      symbols,
      complexityScore,
    };
  }
}
