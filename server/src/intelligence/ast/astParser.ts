import * as parser from '@babel/parser';
import traverseModule from '@babel/traverse';
import fs from 'fs';

// Handle ESM / CommonJS import interop for babel traverse
const traverse = (traverseModule as any).default || traverseModule;

export interface AstSymbol {
  name: string;
  kind: 'function' | 'class' | 'method' | 'interface' | 'import' | 'export' | 'component' | 'hook';
  line: number;
}

export interface FileAstResult {
  filePath: string;
  imports: string[];
  exports: string[];
  functions: string[];
  classes: string[];
  components: string[];
  hooks: string[];
  symbols: AstSymbol[];
}

export class AstParser {
  static parseFile(filePath: string): FileAstResult {
    const symbols: AstSymbol[] = [];
    const imports: string[] = [];
    const exports: string[] = [];
    const functions: string[] = [];
    const classes: string[] = [];
    const components: string[] = [];
    const hooks: string[] = [];

    try {
      const code = fs.readFileSync(filePath, 'utf8');

      const ast = parser.parse(code, {
        sourceType: 'module',
        plugins: [
          'typescript',
          'jsx',
          'classProperties',
          'decorators-legacy',
          'dynamicImport',
          'exportDefaultFrom',
          'objectRestSpread',
          'asyncGenerators',
        ],
      });

      traverse(ast, {
        ImportDeclaration(path: any) {
          const source = path.node.source.value;
          imports.push(source);
          symbols.push({
            name: source,
            kind: 'import',
            line: path.node.loc?.start.line || 1,
          });
        },

        ExportNamedDeclaration(path: any) {
          if (path.node.declaration?.id?.name) {
            const name = path.node.declaration.id.name;
            exports.push(name);
            symbols.push({
              name,
              kind: 'export',
              line: path.node.loc?.start.line || 1,
            });
          }
        },

        FunctionDeclaration(path: any) {
          if (path.node.id?.name) {
            const name = path.node.id.name;
            functions.push(name);

            let kind: AstSymbol['kind'] = 'function';
            if (name.startsWith('use')) {
              kind = 'hook';
              hooks.push(name);
            } else if (name[0] === name[0].toUpperCase()) {
              kind = 'component';
              components.push(name);
            }

            symbols.push({
              name,
              kind,
              line: path.node.loc?.start.line || 1,
            });
          }
        },

        ClassDeclaration(path: any) {
          if (path.node.id?.name) {
            const name = path.node.id.name;
            classes.push(name);
            symbols.push({
              name,
              kind: 'class',
              line: path.node.loc?.start.line || 1,
            });
          }
        },

        TSInterfaceDeclaration(path: any) {
          if (path.node.id?.name) {
            const name = path.node.id.name;
            symbols.push({
              name,
              kind: 'interface',
              line: path.node.loc?.start.line || 1,
            });
          }
        },
      });
    } catch (e) {
      // Gracefully handle files with syntax variations or non-JS code
    }

    return {
      filePath,
      imports,
      exports,
      functions,
      classes,
      components,
      hooks,
      symbols,
    };
  }
}
