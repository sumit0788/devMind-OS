import path from 'path';
import ts from 'typescript';
import { CodeEdge, CodeEntity, Confidence, EdgeKind, EntityKind } from './types.js';
import { GraphStore, WILDCARD } from './graphStore.js';
import { joinRoutePath, matchesRouteParameter } from './httpRoutes.js';
import { TsProject } from './tsProject.js';
import { resolveReference } from './resourceGraph.js';
import { TS_EXTENSIONS, isTestFile } from './sourceFiles.js';

type FunctionNode =
  | ts.FunctionDeclaration
  | ts.FunctionExpression
  | ts.ArrowFunction
  | ts.MethodDeclaration
  | ts.ConstructorDeclaration
  | ts.AccessorDeclaration;

interface RouteRecord {
  entity: CodeEntity;
  router?: ts.Node;
  path: string;
  /** `app.get(['/health', '/status'], …)`: the paths after the first. */
  otherPaths: string[];
  position: number;
}

interface MountRecord extends RouteRecord {
  child?: ts.Node;
  isErrorHandler: boolean;
}

export interface DataModel {
  name: string;
  entityId: string;
  fields: Map<string, string>;
  /** field name -> related model name */
  relations: Map<string, string>;
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'all']);
/** Subscribing to an object does not change what its other users read from it. */
const LISTENER_METHODS = new Set(['on', 'once', 'off', 'addListener', 'removeListener', 'addEventListener', 'removeEventListener', 'listen']);
const ROUTER_FACTORY = /(^|[^\w])(Router|express|fastify|Fastify|Hono|Koa|KoaRouter|restify\.createServer)\s*\(/;
const ROUTER_NAME = /^(app|router|server|fastify)$|router$|routes$/i;
const TEST_CASE = /^(it|test|specify)(\.(only|skip|each|concurrent|failing))*$/;
const TEST_SUITE = /^(describe|suite|context)(\.(only|skip|each))*$/;
const FUNCTION_WRAPPER = /(^|\.)(memo|forwardRef|useCallback|observer|debounce|throttle|createAsyncThunk|cache)$|handler|async|wrap|catch/i;
const MUTATING_METHODS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'set', 'add', 'delete', 'clear', 'assign', 'sort', 'reverse', 'fill']);

/** Stands for "parameter declared at this position" inside an evaluated URL. */
const PARAMETER_MARKER = /\u0002\d+\u0002/g;

const PRISMA_READS = new Set(['findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany', 'create', 'update', 'upsert', 'delete', 'createManyAndReturn']);
const PRISMA_OTHER = new Set(['createMany', 'updateMany', 'deleteMany', 'count', 'aggregate', 'groupBy']);
const MONGOOSE_QUERIES = new Set([
  'find', 'findOne', 'findById', 'findOneAndUpdate', 'findByIdAndUpdate', 'findOneAndDelete', 'findByIdAndDelete', 'findOneAndReplace',
  'create', 'insertMany', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'countDocuments', 'exists', 'distinct', 'aggregate', 'where',
]);
const QUERY_CHAIN = new Set(['lean', 'select', 'populate', 'sort', 'limit', 'skip', 'exec', 'session', 'save', 'toObject', 'toJSON', 'catch']);
const ARRAY_CALLBACKS = new Set(['map', 'forEach', 'filter', 'find', 'some', 'every', 'flatMap', 'sort', 'findIndex']);

/**
 * Builds the entity-level dependency graph for JavaScript and TypeScript.
 *
 * Phase 1 turns declarations into entities. Phase 2 walks every expression once and asks the type checker what each
 * identifier refers to, so an edge exists only where a reference in the source resolves to that declaration.
 */
export class TsGraphBuilder {
  /** Declaration node -> entity. Also marks where the walk switches to a nested entity. */
  readonly nodeToEntity = new Map<ts.Node, CodeEntity>();
  /** Entity id -> the node it was created from. */
  readonly entityNodes = new Map<string, ts.Node>();
  readonly mongooseModels = new Map<ts.Node, DataModel>();

  private routes: RouteRecord[] = [];
  private mounts: MountRecord[] = [];
  /** Context variable entity id -> provided values. */
  private providers = new Map<string, ts.Expression[]>();
  private contextOfFunction = new Map<ts.Node, ts.Symbol | null>();
  private modelOfFunction = new Map<ts.Node, DataModel | null>();
  private httpWrappers = new Map<ts.Node, { parameter: number; template: string; method?: string }>();
  private childIndex = new Map<string, Map<string, CodeEntity>>();
  private assignedModules = new Map<ts.Symbol, ts.Type | null>();
  private readonly checker: ts.TypeChecker;

  /** Import entity id -> the asset it loads. */
  private readonly assetImports = new Map<string, string>();

  constructor(
    private readonly project: TsProject,
    private readonly store: GraphStore,
    /** Prisma models by client accessor name (`user` for `model User`). */
    private readonly prismaModels: Map<string, DataModel>,
    private readonly knownFiles: Set<string>
  ) {
    this.checker = project.checker;
  }

  collectEntities() {
    for (const file of this.project.files) {
      const source = this.project.sourceFile(file);
      if (!source) continue;
      this.store.setSource(file, source.text);
      const moduleEntity = this.store.addModule(file, source.getLineAndCharacterOfPosition(source.end).line + 1);
      this.register(source, moduleEntity);
      const errors = (source as unknown as { parseDiagnostics?: ts.DiagnosticWithLocation[] }).parseDiagnostics || [];
      if (errors.length > 0) {
        this.store.parseErrors.push({
          file,
          line: source.getLineAndCharacterOfPosition(errors[0].start).line + 1,
          message: ts.flattenDiagnosticMessageText(errors[0].messageText, ' '),
        });
      }
      for (const statement of source.statements) this.collectStatement(statement, moduleEntity, true);
    }
    for (const entity of this.store.entities.values()) {
      if (!entity.containerId) continue;
      let children = this.childIndex.get(entity.containerId);
      if (!children) this.childIndex.set(entity.containerId, (children = new Map()));
      if (!children.has(entity.name)) children.set(entity.name, entity);
    }
    this.markExports();
    this.linkMongooseModels();
    this.linkRoutes();
  }

  /** `export { a }`, `export default a` and `module.exports = { a }` export declarations that carry no modifier. */
  private markExports() {
    for (const file of this.project.files) {
      const source = this.project.sourceFile(file);
      const moduleSymbol = source && this.checker.getSymbolAtLocation(source);
      for (const exported of moduleSymbol ? this.checker.getExportsOfModule(moduleSymbol) : []) {
        for (const declaration of this.followSymbol(exported)) {
          const entity = this.nodeToEntity.get(declaration);
          if (entity?.file === file) entity.exported = true;
        }
      }
    }
  }

  /** Extracts the edges that originate in `files` (default: the whole project). */
  collectEdges(files: string[] = this.project.files) {
    this.indexProviders();
    this.indexHttpWrappers();
    for (const file of files) {
      const source = this.project.sourceFile(file);
      const moduleEntity = source && this.nodeToEntity.get(source);
      if (!source || !moduleEntity) continue;
      try {
        ts.forEachChild(source, (child) => this.visit(child, moduleEntity));
      } catch (error) {
        // One unusual file must not take down the whole analysis, but the gap has to be visible in the result.
        this.store.parseErrors.push({ file, line: 1, message: `Internal analysis error: ${(error as Error).message}` });
      }
    }
    this.linkOverrides(new Set(files));
  }

  entityAt(file: string, line: number): CodeEntity | undefined {
    let best: CodeEntity | undefined;
    for (const entity of this.store.entitiesByFile.get(file) || []) {
      if (entity.line > line || entity.endLine < line) continue;
      if (!best || entity.endLine - entity.line <= best.endLine - best.line) best = entity;
    }
    return best;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 1: entities
  // ---------------------------------------------------------------------------------------------------------------

  private register(node: ts.Node, entity: CodeEntity) {
    this.nodeToEntity.set(node, entity);
    if (!this.entityNodes.has(entity.id)) this.entityNodes.set(entity.id, node);
  }

  private lineOf(node: ts.Node, position: 'start' | 'end' = 'start'): number {
    const source = node.getSourceFile();
    return source.getLineAndCharacterOfPosition(position === 'start' ? node.getStart(source) : node.end).line + 1;
  }

  private create(
    kind: EntityKind,
    name: string,
    node: ts.Node,
    container: CodeEntity,
    options: { range?: ts.Node; exported?: boolean; typeOnly?: boolean; httpMethod?: string } = {}
  ): CodeEntity {
    const range = options.range || node;
    const entity = this.store.addEntity({
      kind,
      name,
      file: this.project.relativePath(node.getSourceFile())!,
      line: this.lineOf(range),
      endLine: this.lineOf(range, 'end'),
      container,
      exported: options.exported,
      typeOnly: options.typeOnly,
      httpMethod: options.httpMethod,
    });
    this.register(node, entity);
    return entity;
  }

  private functionKind(name: string, node: ts.Node): EntityKind {
    if (/^use[A-Z]/.test(name)) return 'hook';
    if (/^[A-Z]/.test(name) && /\.[jt]sx$/.test(node.getSourceFile().fileName)) return 'component';
    return 'function';
  }

  /** Statements at module level and inside describe() blocks each become an entity; inside functions only named declarations do. */
  private collectStatement(statement: ts.Statement, container: CodeEntity, topLevel: boolean) {
    const exported = hasExportModifier(statement);

    if (ts.isImportDeclaration(statement) || ts.isImportEqualsDeclaration(statement)) {
      const specifier = ts.isImportDeclaration(statement) ? literalText(statement.moduleSpecifier) : statement.name.text;
      this.create('import', `import ${specifier}`, statement, container);
      return;
    }
    if (ts.isExportDeclaration(statement)) return;
    if (ts.isFunctionDeclaration(statement)) {
      const name = statement.name?.text || 'default';
      this.collectInside(statement, this.create(this.functionKind(name, statement), name, statement, container, { exported }));
      return;
    }
    if (ts.isClassDeclaration(statement)) {
      this.collectClass(statement, statement.name?.text || 'default', container, exported);
      return;
    }
    if (ts.isInterfaceDeclaration(statement)) {
      const entity = this.create('interface', statement.name.text, statement, container, { exported, typeOnly: true });
      this.collectTypeMembers(statement.members, entity);
      return;
    }
    if (ts.isTypeAliasDeclaration(statement)) {
      const entity = this.create('type', statement.name.text, statement, container, { exported, typeOnly: true });
      this.collectTypeNode(statement.type, entity);
      return;
    }
    if (ts.isEnumDeclaration(statement)) {
      const entity = this.create('enum', statement.name.text, statement, container, { exported });
      for (const member of statement.members) this.create('property', member.name.getText(), member, entity);
      return;
    }
    if (ts.isModuleDeclaration(statement) && statement.body && ts.isModuleBlock(statement.body)) {
      for (const inner of statement.body.statements) this.collectStatement(inner, container, topLevel);
      return;
    }
    if (ts.isVariableStatement(statement)) {
      this.collectVariables(statement.declarationList, statement, container, topLevel, exported);
      return;
    }
    if (ts.isExportAssignment(statement)) {
      if (ts.isIdentifier(statement.expression)) return;
      this.collectValue('default', statement, statement.expression, container, statement, true);
      return;
    }
    if (ts.isExpressionStatement(statement)) {
      this.collectExpressionStatement(statement, container, topLevel);
      return;
    }
    if (topLevel) {
      // Control flow at module level: `if (require.main === module) {...}`, loops, bare blocks.
      const entity = this.create('statement', statementName(statement), statement, container);
      this.collectInside(statement, entity);
      return;
    }
    this.collectInside(statement, container);
  }

  private collectVariables(
    list: ts.VariableDeclarationList,
    range: ts.Statement,
    container: CodeEntity,
    topLevel: boolean,
    exported: boolean
  ) {
    for (const declaration of list.declarations) {
      const declarationRange = list.declarations.length === 1 ? range : declaration;
      const required = declaration.initializer && requireSpecifier(declaration.initializer);
      if (topLevel && required) {
        this.create('import', `require ${required}`, declaration, container, { range: declarationRange });
        continue;
      }
      if (ts.isIdentifier(declaration.name)) {
        const fn = declaration.initializer && unwrapFunction(declaration.initializer);
        const isClass = declaration.initializer && ts.isClassExpression(declaration.initializer);
        if (topLevel || fn || isClass) {
          this.collectValue(declaration.name.text, declaration, declaration.initializer, container, declarationRange, exported);
        } else if (declaration.initializer) {
          this.collectInside(declaration.initializer, container);
        }
        continue;
      }
      if (topLevel) {
        for (const element of bindingIdentifiers(declaration.name)) {
          this.create('variable', (element.name as ts.Identifier).text, element, container, { range: declarationRange, exported });
        }
      }
      if (declaration.initializer) this.collectInside(declaration.initializer, container);
    }
  }

  /** `node` holds a named value: a function, a class, an object whose members matter individually, or a plain value. */
  private collectValue(
    name: string,
    node: ts.Node,
    initializer: ts.Expression | undefined,
    container: CodeEntity,
    range: ts.Node,
    exported: boolean
  ): CodeEntity {
    const value = initializer && unwrapExpression(initializer);
    if (value && ts.isClassExpression(value)) {
      const entity = this.collectClass(value, name, container, exported, range);
      this.register(node, entity);
      return entity;
    }
    const fn = value && unwrapFunction(value);
    if (fn) {
      const isMember = container.kind === 'variable' || container.kind === 'property';
      const entity = this.create(isMember ? 'method' : this.functionKind(name, node), name, node, container, { range, exported });
      this.collectInside(value!, entity);
      return entity;
    }
    const isMember = ts.isPropertyAssignment(node);
    const entity = this.create(isMember ? 'property' : 'variable', name, node, container, { range, exported });
    if (value) {
      const objects = objectLiteralsIn(value);
      for (const literal of objects) this.collectObjectMembers(literal, entity);
      if (objects.length === 0) this.collectInside(value, entity);
    }
    return entity;
  }

  private collectObjectMembers(literal: ts.ObjectLiteralExpression, container: CodeEntity) {
    for (const property of literal.properties) {
      if (ts.isPropertyAssignment(property)) {
        this.collectValue(propertyNameText(property.name), property, property.initializer, container, property, false);
      } else if (ts.isMethodDeclaration(property) || ts.isAccessor(property)) {
        this.collectInside(property, this.create('method', propertyNameText(property.name), property, container));
      } else if (ts.isShorthandPropertyAssignment(property)) {
        this.create('property', property.name.text, property, container).forwards = true;
      } else if (ts.isSpreadAssignment(property)) {
        this.collectInside(property.expression, container);
      }
    }
  }

  private collectClass(
    node: ts.ClassLikeDeclaration,
    name: string,
    container: CodeEntity,
    exported: boolean,
    range: ts.Node = node
  ): CodeEntity {
    const entity = this.create('class', name, node, container, { range, exported });
    for (const member of node.members) {
      if (ts.isConstructorDeclaration(member)) {
        if (member.body) this.collectInside(member, this.create('method', 'constructor', member, entity));
      } else if (ts.isMethodDeclaration(member) || ts.isAccessor(member)) {
        this.collectInside(member, this.create('method', propertyNameText(member.name), member, entity));
      } else if (ts.isPropertyDeclaration(member)) {
        const fn = member.initializer && unwrapFunction(member.initializer);
        const child = this.create(fn ? 'method' : 'property', propertyNameText(member.name), member, entity);
        if (member.initializer) this.collectInside(member.initializer, child);
      } else if (ts.isClassStaticBlockDeclaration(member)) {
        this.collectInside(member, entity);
      }
    }
    return entity;
  }

  private collectTypeMembers(members: ts.NodeArray<ts.TypeElement>, container: CodeEntity) {
    for (const member of members) {
      if ((ts.isPropertySignature(member) || ts.isMethodSignature(member)) && member.name) {
        const field = this.create('field', propertyNameText(member.name), member, container, { typeOnly: true });
        if (ts.isPropertySignature(member) && member.type) this.collectTypeNode(member.type, field);
      }
    }
  }

  private collectTypeNode(node: ts.TypeNode, container: CodeEntity) {
    if (ts.isTypeLiteralNode(node)) this.collectTypeMembers(node.members, container);
    else if (ts.isIntersectionTypeNode(node) || ts.isUnionTypeNode(node)) node.types.forEach((type) => this.collectTypeNode(type, container));
    else if (ts.isArrayTypeNode(node)) this.collectTypeNode(node.elementType, container);
    else if (ts.isParenthesizedTypeNode(node)) this.collectTypeNode(node.type, container);
  }

  private collectExpressionStatement(statement: ts.ExpressionStatement, container: CodeEntity, topLevel: boolean) {
    const expression = unwrapExpression(statement.expression);

    if (ts.isCallExpression(expression) && this.isRouteCall(expression)) {
      this.collectInside(statement, container);
      return;
    }
    if (ts.isCallExpression(expression)) {
      const callee = calleeText(expression);
      if (TEST_CASE.test(callee) || TEST_SUITE.test(callee)) {
        this.collectTestCall(expression, container);
        return;
      }
    }
    if (topLevel && ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      const left = expression.left;
      const text = left.getText();
      if (ts.isPropertyAccessExpression(left) || ts.isElementAccessExpression(left)) {
        const isModuleExports = text === 'module.exports';
        const isExport = isModuleExports || /^(module\.)?exports\./.test(text);
        const isAlias = ts.isIdentifier(unwrapExpression(expression.right));
        const required = requireSpecifier(expression.right);
        if (isExport && (isAlias || required)) {
          this.create('import', text, statement, container);
          return;
        }
        if (isExport || unwrapFunction(expression.right)) {
          const name = isModuleExports ? 'module.exports' : text.replace(/^(module\.)?exports\./, '');
          const entity = this.collectValue(name, statement, expression.right, container, statement, isExport);
          // The checker reports either the assignment or its left side as the declaration.
          this.register(expression, entity);
          this.register(left, entity);
          return;
        }
      }
    }
    if (topLevel) {
      const entity = this.create('statement', statementName(statement), statement, container);
      this.collectInside(statement, entity);
      return;
    }
    this.collectInside(statement, container);
  }

  private collectTestCall(call: ts.CallExpression, container: CodeEntity) {
    const isSuite = TEST_SUITE.test(calleeText(call));
    const title = call.arguments[0] ? literalText(call.arguments[0]) || call.arguments[0].getText().slice(0, 80) : 'test';
    const entity = this.create(isSuite ? 'statement' : 'test', title, call, container);
    const body = call.arguments.find((argument) => ts.isArrowFunction(argument) || ts.isFunctionExpression(argument)) as
      | ts.ArrowFunction
      | ts.FunctionExpression
      | undefined;
    if (!body) return;
    if (isSuite && ts.isBlock(body.body)) {
      for (const statement of body.body.statements) this.collectStatement(statement, entity, false);
    } else {
      this.collectInside(body, entity);
    }
  }

  /** Finds named functions, classes, routes and page routes nested in an entity's own code. */
  private collectInside(root: ts.Node, container: CodeEntity) {
    const visit = (node: ts.Node): void => {
      if (ts.isFunctionDeclaration(node) && node.name && node !== root) {
        this.collectInside(node, this.create(this.functionKind(node.name.text, node), node.name.text, node, container));
        return;
      }
      if (ts.isClassDeclaration(node) && node !== root) {
        this.collectClass(node, node.name?.text || 'default', container, false);
        return;
      }
      if (ts.isVariableStatement(node)) {
        this.collectVariables(node.declarationList, node, container, false, false);
        return;
      }
      if (ts.isCallExpression(node)) {
        const route = this.isRouteCall(node);
        if (route) {
          this.collectRoute(node, route, container, visit);
          return;
        }
      }
      if (ts.isJsxOpeningLikeElement(node) && node.tagName.getText() === 'Route') {
        const attribute = (name: string) =>
          node.attributes.properties.find(
            (item): item is ts.JsxAttribute => ts.isJsxAttribute(item) && item.name.getText() === name
          );
        const element = attribute('element') || attribute('component') || attribute('Component');
        const pathAttribute = attribute('path')?.initializer;
        const pathText = pathAttribute ? literalText(ts.isJsxExpression(pathAttribute) ? pathAttribute.expression : pathAttribute) : '';
        if (element) {
          const entity = this.create('ui_route', `page ${pathText || (attribute('index') ? '(index)' : '(layout)')}`, element, container);
          entity.routePaths = pathText ? [pathText] : [];
          return;
        }
      }
      ts.forEachChild(node, visit);
    };
    if (ts.isVariableStatement(root)) visit(root);
    else if (ts.isCallExpression(root) || ts.isJsxOpeningLikeElement(root)) visit(root);
    else ts.forEachChild(root, visit);
  }

  private isRouteCall(call: ts.CallExpression): { method: string; path: string; otherPaths: string[]; router: ts.Expression } | null {
    if (!ts.isPropertyAccessExpression(call.expression)) return null;
    const method = call.expression.name.text;
    const isUse = method === 'use';
    if (!isUse && !HTTP_METHODS.has(method)) return null;

    let receiver: ts.Expression = call.expression.expression;
    let routePath: string | undefined;
    let otherPaths: string[] = [];
    let handlers = call.arguments.length;
    // router.route('/users').get(list).post(create)
    let chained: ts.Expression = receiver;
    while (ts.isCallExpression(chained) && ts.isPropertyAccessExpression(chained.expression)) {
      if (chained.expression.name.text === 'route' && chained.arguments[0]) {
        routePath = literalText(chained.arguments[0]);
        receiver = chained.expression.expression;
        break;
      }
      chained = chained.expression.expression;
    }
    if (routePath === undefined) {
      const first = call.arguments[0];
      const literals = (first && ts.isArrayLiteralExpression(first) ? first.elements.map(literalText) : [literalText(first)]).filter((text): text is string => Boolean(text));
      if (literals.length > 0) {
        [routePath, ...otherPaths] = literals;
        handlers -= 1;
      } else if (isUse) {
        routePath = '';
      } else {
        return null;
      }
    }
    if (handlers < 1 || (routePath && !/^[/*]/.test(routePath))) return null;
    return this.isRouter(receiver) ? { method, path: routePath, otherPaths, router: receiver } : null;
  }

  private isRouter(expression: ts.Expression): boolean {
    const target = unwrapExpression(expression);
    if (ts.isCallExpression(target)) return ROUTER_FACTORY.test(target.getText().slice(0, 200)) && !/request|supertest/i.test(target.expression.getText());
    if (!ts.isIdentifier(target) && !ts.isPropertyAccessExpression(target)) return false;
    const declaration = this.declarationsOf(target)[0];
    const initializer = declaration && initializerOf(declaration);
    if (initializer) return ROUTER_FACTORY.test(initializer.getText().slice(0, 200));
    // Router passed in as a parameter or created by an unresolved helper: fall back to its name.
    const name = ts.isIdentifier(target) ? target.text : target.name.text;
    return ROUTER_NAME.test(name) && !isTestFile(this.project.relativePath(target.getSourceFile()) || '');
  }

  private collectRoute(
    call: ts.CallExpression,
    route: { method: string; path: string; otherPaths: string[]; router: ts.Expression },
    container: CodeEntity,
    visit: (node: ts.Node) => void
  ) {
    const router = this.routerDeclaration(route.router);
    const isUse = route.method === 'use';
    const range = ts.isExpressionStatement(call.parent) ? call.parent : call;
    const httpMethod = route.method.toUpperCase();
    const handlers = call.arguments.filter((argument) => !literalText(argument) && !ts.isArrayLiteralExpression(argument));
    const label = isUse
      ? `use ${[route.path, ...handlers.map((handler) => handler.getText().replace(/\s+/g, ' ').slice(0, 40))].filter(Boolean).join(' ')}`
      : `${httpMethod} ${route.path || '/'}`;
    const entity = this.create(isUse ? 'middleware' : 'route', label, call, container, {
      range,
      httpMethod: isUse ? undefined : httpMethod,
    });
    const record: RouteRecord = { entity, router, path: route.path, otherPaths: route.otherPaths, position: call.getStart() };
    if (isUse) {
      const child = handlers.map((handler) => this.routerDeclaration(handler)).find((node) => node && this.isRouterNode(node));
      const isErrorHandler = handlers.some((handler) => {
        const fn = this.functionOf(handler);
        return Boolean(fn && fn.parameters.length === 4);
      });
      for (const path of [route.path, ...route.otherPaths]) this.mounts.push({ ...record, path, child, isErrorHandler });
    } else {
      this.routes.push(record);
    }
    // Handlers written inline belong to the route; earlier links of a chained registration are their own routes.
    visit(call.expression);
    for (const argument of call.arguments) this.collectInside(argument, entity);
  }

  private isRouterNode(node: ts.Node): boolean {
    const initializer = initializerOf(node);
    return Boolean(initializer && ROUTER_FACTORY.test(initializer.getText().slice(0, 200)));
  }

  /** The declaration that identifies a router instance, following imports, `require()` calls and factory functions. */
  private routerDeclaration(expression: ts.Expression): ts.Node | undefined {
    const target = unwrapExpression(expression);
    const specifier = requireSpecifier(target);
    if (specifier && ts.isCallExpression(target)) {
      const moduleSymbol = this.checker.getSymbolAtLocation(target.arguments[0]);
      const exported = moduleSymbol?.exports?.get(ts.InternalSymbolName.ExportEquals) || moduleSymbol?.exports?.get(ts.InternalSymbolName.Default);
      return exported && this.followSymbol(exported)[0];
    }
    if (ts.isCallExpression(target)) {
      const factory = this.functionOf(target.expression);
      if (!factory?.body) return undefined;
      let result: ts.Node | undefined;
      forEachReturn(factory, (returned) => {
        result ||= ts.isIdentifier(returned) ? this.declarationsOf(returned)[0] : undefined;
      });
      return result;
    }
    return this.declarationsOf(target)[0];
  }

  private linkRoutes() {
    const prefixesOf = (router: ts.Node | undefined, seen: Set<ts.Node>): string[] => {
      if (!router || seen.has(router)) return [];
      const results: string[] = [];
      for (const mount of this.mounts) {
        if (mount.child !== router) continue;
        for (const prefix of prefixesOf(mount.router, new Set([...seen, router]))) results.push(joinRoutePath(prefix, mount.path));
      }
      if (results.length > 0) return results;
      const initializer = initializerOf(router)?.getText().slice(0, 200) || '';
      return ROUTER_FACTORY.test(initializer) && !/Router\s*\(/.test(initializer) ? [''] : [];
    };

    for (const route of this.routes) {
      const prefixes = prefixesOf(route.router, new Set());
      if (prefixes.length === 0) {
        this.store.unmountedRoutes.push(route.entity.id);
        prefixes.push('');
      }
      route.entity.routePaths = Array.from(new Set(prefixes.flatMap((prefix) => [route.path, ...route.otherPaths].map((path) => joinRoutePath(prefix, path)))));
      for (const path of [route.path, ...route.otherPaths]) this.linkMiddleware(route.entity, route.router, route.position, path, new Set());
    }
  }

  /** A route depends on every mount that exposes it and every middleware registered before it on the way. */
  private linkMiddleware(route: CodeEntity, router: ts.Node | undefined, position: number, routePath: string, seen: Set<ts.Node>) {
    if (!router || seen.has(router)) return;
    seen.add(router);
    for (const mount of this.mounts) {
      if (mount.router === router && !mount.child) {
        const sameFile = mount.entity.file === this.project.relativePath(router.getSourceFile());
        const runsBefore = !sameFile || mount.position < position;
        const coversPath = !mount.path || routePath === mount.path || routePath.startsWith(`${mount.path.replace(/\/$/, '')}/`);
        if (coversPath && (runsBefore || mount.isErrorHandler)) {
          this.store.addEdge({
            from: route.id,
            to: mount.entity.id,
            kind: 'ROUTE_MIDDLEWARE',
            file: mount.entity.file,
            line: mount.entity.line,
            description: mount.isErrorHandler ? 'errors are handled by this middleware' : 'requests pass through this middleware first',
            confidence: mount.isErrorHandler ? 'medium' : 'high',
          });
        }
      } else if (mount.child === router) {
        this.store.addEdge({
          from: route.id,
          to: mount.entity.id,
          kind: 'MOUNTED_BY',
          file: mount.entity.file,
          line: mount.entity.line,
          description: `is reachable through the mount at ${mount.path || '/'}`,
          confidence: 'high',
        });
        this.linkMiddleware(route, mount.router, mount.position, joinRoutePath(mount.path, routePath), seen);
      }
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Symbol resolution
  // ---------------------------------------------------------------------------------------------------------------

  private symbolAt(node: ts.Node): ts.Symbol | undefined {
    if (ts.isIdentifier(node) && ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node) {
      return this.checker.getShorthandAssignmentValueSymbol(node.parent);
    }
    return this.checker.getSymbolAtLocation(node);
  }

  /** Declarations behind an expression after following imports, re-exports and export assignments. */
  private declarationsOf(expression: ts.Node): ts.Node[] {
    const node = ts.isPropertyAccessExpression(expression) ? expression.name : expression;
    const symbol = this.symbolAt(node);
    return symbol ? this.followSymbol(symbol) : [];
  }

  private followSymbol(start: ts.Symbol, depth = 0): ts.Node[] {
    let symbol = start;
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
    const declarations = symbol.declarations || [];
    if (depth > 8) return declarations;
    const result: ts.Node[] = [];
    for (const declaration of declarations) {
      const next = this.forwardedSymbol(declaration);
      if (next && next !== symbol && next !== start) result.push(...this.followSymbol(next, depth + 1));
      else result.push(declaration);
    }
    return result;
  }

  /** `{ login }`, `module.exports = login`, `exports.login = login` and `export default login` only forward another symbol. */
  private forwardedSymbol(declaration: ts.Node): ts.Symbol | undefined {
    if (ts.isShorthandPropertyAssignment(declaration)) return this.checker.getShorthandAssignmentValueSymbol(declaration);
    let value: ts.Expression | undefined;
    if (ts.isExportAssignment(declaration)) value = declaration.expression;
    else {
      const assignment = ts.isBinaryExpression(declaration)
        ? declaration
        : declaration.parent && ts.isBinaryExpression(declaration.parent) && declaration.parent.left === declaration
          ? declaration.parent
          : undefined;
      if (assignment && /^(module\.)?exports\b/.test(assignment.left.getText())) value = assignment.right;
    }
    value = value && unwrapExpression(value);
    if (!value) return undefined;
    if (ts.isIdentifier(value)) return this.checker.getSymbolAtLocation(value);
    // `module.exports = require('./offers.routes')`
    if (!ts.isCallExpression(value) || !requireSpecifier(value)) return undefined;
    const exports = this.checker.getSymbolAtLocation(value.arguments[0])?.exports;
    return exports?.get(ts.InternalSymbolName.ExportEquals) || exports?.get(ts.InternalSymbolName.Default);
  }

  private enclosingEntity(node: ts.Node): CodeEntity | undefined {
    let current: ts.Node | undefined = node;
    while (current) {
      const entity = this.nodeToEntity.get(current);
      if (entity) return entity;
      current = current.parent;
    }
    return undefined;
  }

  private functionOf(expression: ts.Expression): FunctionNode | undefined {
    const target = unwrapExpression(expression);
    if (ts.isArrowFunction(target) || ts.isFunctionExpression(target)) return target;
    for (const declaration of this.declarationsOf(target)) {
      if (isFunctionNode(declaration)) return declaration;
      const initializer = initializerOf(declaration);
      const fn = initializer && unwrapFunction(initializer);
      if (fn) return fn;
    }
    return undefined;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 2: edges
  // ---------------------------------------------------------------------------------------------------------------

  private visit(node: ts.Node, owner: CodeEntity): void {
    const own = this.nodeToEntity.get(node);
    if (own && own !== owner) {
      if (own.kind === 'import') {
        this.visitImport(node, own);
        return;
      }
      if (own.kind === 'test') this.linkTestSetup(own);
      owner = own;
    }

    if (ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) {
        this.linkModule(node.moduleSpecifier, owner, { typeOnly: node.isTypeOnly });
        this.linkAsset(node.moduleSpecifier as ts.Expression, owner);
      }
      return;
    }
    if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) {
      this.visitIdentifier(node as ts.Identifier, owner);
      return;
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      this.visitText(node, node.text, owner);
      return;
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) this.visitStyleModuleAccess(node, owner);
    if (ts.isCallExpression(node)) this.visitCall(node, owner);
    else if (ts.isNewExpression(node)) this.visitModelConstruction(node, owner);
    else if (ts.isObjectBindingPattern(node)) this.visitObjectPattern(node, owner);
    else if (ts.isObjectLiteralExpression(node)) this.visitObjectLiteral(node, owner);
    else if (ts.isJsxAttributes(node)) this.visitJsxAttributes(node, owner);
    else if (ts.isElementAccessExpression(node)) this.visitElementAccess(node, owner);

    ts.forEachChild(node, (child) => this.visit(child, owner));
  }

  private edge(
    from: CodeEntity,
    to: CodeEntity,
    kind: EdgeKind,
    node: ts.Node,
    description: string,
    options: Partial<Pick<CodeEdge, 'confidence' | 'partial' | 'resultDiscarded' | 'capturedRange' | 'lazy' | 'specifier'>> = {}
  ) {
    this.store.addEdge({
      from: from.id,
      to: to.id,
      kind,
      file: this.project.relativePath(node.getSourceFile())!,
      line: this.lineOf(node),
      description,
      ...options,
      confidence: options.confidence || 'high',
    });
  }

  private site(name: string, node: ts.Node, owner: CodeEntity) {
    const file = this.project.relativePath(node.getSourceFile())!;
    const line = this.lineOf(node);
    return { name, file, line, snippet: this.store.snippet(file, line), entityId: owner.id };
  }

  private visitImport(node: ts.Node, entity: CodeEntity) {
    const moduleEntity = this.store.entities.get(entity.containerId!)!;
    let specifier: ts.Expression | undefined;
    if (ts.isImportDeclaration(node)) specifier = node.moduleSpecifier;
    else {
      const call = findRequireCall(node);
      specifier = call?.arguments[0];
    }
    if (!specifier) return;
    this.linkModule(specifier, moduleEntity, { typeOnly: ts.isImportDeclaration(node) && this.importsOnlyTypes(node) });
    this.linkAsset(specifier, entity);

    if (!ts.isImportDeclaration(node) || !node.importClause) return;
    // A named import that the target module does not export is broken today and may be fixed by the change.
    const target = this.project.resolveImport(entity.file, literalText(specifier) || '');
    if (!target) return;
    const bindings = node.importClause.namedBindings;
    const names = bindings && ts.isNamedImports(bindings) ? bindings.elements : [];
    for (const element of names) {
      const symbol = this.checker.getSymbolAtLocation(element.name);
      const resolved = symbol && this.checker.getAliasedSymbol(symbol);
      if (!resolved?.declarations?.length) {
        const missing = (element.propertyName || element.name).text;
        this.store.unresolvedImports.push(this.site(`${target}#${missing}`, element, entity));
      }
    }
  }

  /** `import type`, or names that are all types: TypeScript removes such an import, so nothing is loaded at runtime. */
  private importsOnlyTypes(node: ts.ImportDeclaration): boolean {
    const clause = node.importClause;
    if (!clause) return false;
    if (clause.isTypeOnly) return true;
    if (!/\.[cm]?tsx?$/.test(node.getSourceFile().fileName)) return false;
    const names = clause.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : [];
    if (clause.name || names.length === 0) return false;
    return names.every((element) => {
      if (element.isTypeOnly) return true;
      const symbol = this.checker.getSymbolAtLocation(element.name);
      const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : undefined;
      return Boolean(target?.declarations?.length) && !(target!.flags & ts.SymbolFlags.Value);
    });
  }

  private linkModule(specifier: ts.Expression, moduleEntity: CodeEntity, options: { typeOnly?: boolean; lazy?: boolean } = {}) {
    const text = literalText(specifier);
    if (!text) return;
    const target = this.project.resolveImport(moduleEntity.file, text);
    const targetSource = target && this.project.sourceFile(target);
    const targetEntity = targetSource && this.nodeToEntity.get(targetSource);
    if (targetEntity) {
      this.edge(moduleEntity, targetEntity, 'IMPORTS_MODULE', specifier, `imports ${target}`, { confidence: 'medium', partial: Boolean(options.typeOnly), lazy: options.lazy, specifier: text });
    } else if (!target && this.project.isBrokenInternalImport(moduleEntity.file, text)) {
      this.store.unresolvedImports.push(this.site(text, specifier, moduleEntity));
    }
  }

  /** Stylesheets, images and JSON are imported like modules; packages are recorded for package.json. */
  private linkAsset(specifier: ts.Expression, importer: CodeEntity) {
    const text = literalText(specifier);
    if (!text) return;
    const target = this.project.resolveImport(importer.file, text) || this.project.resolveAsset(importer.file, text);
    const asset = target && !TS_EXTENSIONS.test(target) ? this.store.entities.get(`${target}#<module>`) : undefined;
    if (asset) {
      this.edge(importer, asset, 'READS', specifier, `loads \`${target}\``);
      this.assetImports.set(importer.id, asset.file);
    } else if (!target && /^(@[\w.-]+\/)?[A-Za-z_][\w.-]*/.test(text)) {
      this.store.packageImports.push(this.site(text, specifier, importer));
    }
  }

  /** Class names and paths of public files are plain strings in the source. */
  private visitText(node: ts.Node, text: string, owner: CodeEntity) {
    if (/^\/[\w./-]+\.\w+$/.test(text)) {
      const target = resolveReference(text, path.posix.dirname(owner.file), this.knownFiles);
      const asset = target && this.store.entities.get(`${target}#<module>`);
      if (asset) this.edge(owner, asset, 'READS', node, `loads \`${target}\``);
    }
    if (this.store.styleClasses.size === 0) return;
    let inClassName: boolean | undefined;
    for (const name of text.split(/\s+/)) {
      const rules = this.store.styleClasses.get(name);
      if (!rules) continue;
      inClassName ??= isClassName(node);
      // Outside of className only names that cannot be ordinary words are accepted.
      if (!inClassName && !name.includes('-')) continue;
      for (const id of rules) {
        this.edge(owner, this.store.entities.get(id)!, 'REFERENCES', node, `uses the CSS class \`${name}\``, { confidence: inClassName ? 'high' : 'medium' });
      }
    }
  }

  /** `styles.card` where `styles` is an imported CSS module. */
  private visitStyleModuleAccess(node: ts.PropertyAccessExpression | ts.ElementAccessExpression, owner: CodeEntity) {
    if (this.assetImports.size === 0 || !ts.isIdentifier(node.expression)) return;
    const name = ts.isPropertyAccessExpression(node) ? node.name.text : literalText(node.argumentExpression);
    const rules = name && this.store.styleClasses.get(name);
    if (!rules) return;
    const declaration = this.symbolAt(node.expression)?.declarations?.[0];
    const imported = declaration && this.enclosingEntity(declaration);
    const file = imported && this.assetImports.get(imported.id);
    for (const id of rules) {
      const rule = this.store.entities.get(id)!;
      if (rule.file === file) this.edge(owner, rule, 'REFERENCES', node, `uses the CSS class \`${name}\``);
    }
  }

  private linkTestSetup(test: CodeEntity) {
    const setups: CodeEntity[] = [];
    let container = test.containerId ? this.store.entities.get(test.containerId) : undefined;
    while (container && container.kind === 'statement') {
      setups.push(container);
      container = container.containerId ? this.store.entities.get(container.containerId) : undefined;
    }
    for (const entity of this.store.entitiesByFile.get(test.file) || []) {
      if (entity.kind === 'statement' && /^(before|after)(Each|All)?\(/.test(entity.name)) setups.push(entity);
    }
    for (const setup of setups) {
      this.store.addEdge({
        from: test.id,
        to: setup.id,
        kind: 'TEST_SETUP',
        file: setup.file,
        line: setup.line,
        description: `runs with the setup in ${setup.name}`,
        confidence: 'high',
      });
    }
  }

  private visitIdentifier(id: ts.Identifier, owner: CodeEntity) {
    if (isDeclarationName(id)) return;
    const raw = this.symbolAt(id);
    const parent = id.parent;
    const isMemberName = (ts.isPropertyAccessExpression(parent) && parent.name === id) || (ts.isQualifiedName(parent) && parent.right === id);

    if (raw && !isMemberName) {
      const bindingDeclaration = raw.declarations?.[0];
      const binding = bindingDeclaration && bindingDeclaration.getSourceFile() === id.getSourceFile() && this.enclosingEntity(bindingDeclaration);
      if (binding && binding.kind === 'import' && binding !== owner) {
        this.edge(owner, binding, 'IMPORT_BINDING', id, `uses \`${id.text}\` from this import`);
      }
    }

    const targets = new Map<CodeEntity, ts.Node>();
    for (const declaration of raw ? this.followSymbol(raw) : []) {
      if (!this.project.relativePath(declaration.getSourceFile())) continue;
      const entity = this.enclosingEntity(declaration);
      if (entity && entity.kind !== 'import') targets.set(entity, declaration);
    }

    if (isMemberName && ts.isPropertyAccessExpression(parent)) {
      const special = this.memberThroughDataFlow(parent.expression, id.text);
      if (special) this.edge(owner, special.entity, special.kind, id, special.description, { confidence: special.confidence });
      if (targets.size === 0) {
        const child = this.childOfExpression(parent.expression, id.text);
        if (child) targets.set(child, this.entityNodes.get(child.id)!);
        else if (!special) this.recordUnresolvedCall(id, parent, owner);
      } else {
        // `config.port` typed through an interface resolves to the interface field; the literal is used as well.
        const child = this.childOfExpression(parent.expression, id.text);
        if (child && !targets.has(child)) targets.set(child, this.entityNodes.get(child.id)!);
      }
    }

    for (const [target, declaration] of targets) {
      if (target === owner) continue;
      if (this.isInside(owner, target)) {
        this.linkCapture(id, owner, target, declaration);
        continue;
      }
      this.linkReference(id, owner, target, targets);
    }
  }

  private isInside(entity: CodeEntity, possibleAncestor: CodeEntity): boolean {
    let current = entity.containerId;
    while (current) {
      if (current === possibleAncestor.id) return true;
      current = this.store.entities.get(current)?.containerId;
    }
    return false;
  }

  /** A nested function reading a local of its parent depends on that local, not on everything the parent does. */
  private linkCapture(id: ts.Identifier, owner: CodeEntity, target: CodeEntity, declaration: ts.Node) {
    if (this.nodeToEntity.get(declaration) === target || target.kind === 'module') return;
    const statement = enclosingStatement(declaration);
    this.edge(owner, target, 'CAPTURES', id, `uses the local \`${id.text}\` of ${target.qualifiedName}`, {
      capturedRange: [this.lineOf(statement), this.lineOf(statement, 'end')],
    });
  }

  private linkReference(id: ts.Identifier, owner: CodeEntity, target: CodeEntity, allTargets: Map<CodeEntity, ts.Node>) {
    const use = this.classify(id, target);
    const ambiguous = allTargets.size > 1 && !Array.from(allTargets.keys()).every((entity) => entity.typeOnly || entity.name === target.name);
    const options = {
      confidence: (target.kind === 'module' || ambiguous ? 'medium' : 'high') as Confidence,
      partial: use.partial,
      resultDiscarded: use.resultDiscarded,
    };
    let kind = use.kind;
    let description = `${use.verb} \`${id.text}\``;

    if (owner.kind === 'route' || owner.kind === 'middleware') {
      const argument = this.routeArgument(id, owner);
      if (argument) {
        kind = argument === 'handler' ? 'ROUTE_HANDLER' : 'ROUTE_MIDDLEWARE';
        description = argument === 'handler' ? `is handled by \`${id.text}\`` : `runs \`${id.text}\` before the handler`;
      }
    } else if (owner.kind === 'ui_route' && kind === 'RENDERS') {
      description = `displays \`${id.text}\``;
    }

    this.edge(owner, target, kind, id, description, options);
    if (use.kind === 'INSTANTIATES') {
      const constructor = this.childIndex.get(target.id)?.get('constructor');
      if (constructor) this.edge(owner, constructor, 'INSTANTIATES', id, `constructs \`${id.text}\``, options);
    }

    // The value of shared state depends on whoever writes it.
    const isState = target.kind === 'variable' || target.kind === 'property';
    if (!isState || target.typeOnly) return;
    const root = this.mutatedRoot(id);
    // app.use()/app.get()/app.set() have edges of their own; they do not alter the app for every other route.
    if (root && !LISTENER_METHODS.has(root) && (root === '=' || !this.isRouter(id))) {
      const statementOnOwnVariable = owner.kind === 'statement' && owner.file === target.file;
      if (kind === 'WRITES' || MUTATING_METHODS.has(root) || statementOnOwnVariable) {
        this.edge(target, owner, 'MUTATED_BY', id, `\`${target.name}\` is modified by ${owner.qualifiedName}`, { confidence: 'medium' });
      }
    }
  }

  /** For `x.push(..)` returns `push`; for `x = ..`/`x.y = ..` returns `=`; otherwise undefined. */
  private mutatedRoot(id: ts.Identifier): string | undefined {
    let node: ts.Node = id;
    let method = '=';
    if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) node = node.parent;
    while (ts.isPropertyAccessExpression(node.parent) && node.parent.expression === node) {
      node = node.parent;
      method = (node as ts.PropertyAccessExpression).name.text;
    }
    if (ts.isCallExpression(node.parent) && node.parent.expression === node) return method;
    return isWriteTarget(node) ? '=' : undefined;
  }

  private routeArgument(id: ts.Identifier, owner: CodeEntity): 'handler' | 'middleware' | undefined {
    const call = this.entityNodes.get(owner.id);
    if (!call || !ts.isCallExpression(call)) return undefined;
    let node: ts.Node = id;
    while (node.parent && node.parent !== call) {
      if (isFunctionNode(node.parent)) return undefined;
      node = node.parent;
    }
    const index = call.arguments.indexOf(node as ts.Expression);
    if (index < 0) return undefined;
    if (owner.kind === 'middleware') return 'middleware';
    return index === call.arguments.length - 1 ? 'handler' : 'middleware';
  }

  private classify(id: ts.Identifier, target: CodeEntity): { kind: EdgeKind; verb: string; partial: boolean; resultDiscarded: boolean } {
    const heritage = findAncestor(id, ts.isHeritageClause, 4);
    if (heritage) {
      return heritage.token === ts.SyntaxKind.ExtendsKeyword
        ? { kind: 'EXTENDS', verb: 'extends', partial: false, resultDiscarded: false }
        : { kind: 'TYPE_REF', verb: 'implements', partial: false, resultDiscarded: false };
    }
    if (target.typeOnly && target.kind === 'field') {
      return { kind: 'READS', verb: isWriteTarget(memberExpression(id)) ? 'assigns field' : 'uses field', partial: false, resultDiscarded: false };
    }
    if (isInTypePosition(id)) return { kind: 'TYPE_REF', verb: 'uses type', partial: false, resultDiscarded: false };

    const expression = memberExpression(id);
    let outer: ts.Node = expression;
    while (ts.isParenthesizedExpression(outer.parent) || ts.isNonNullExpression(outer.parent) || ts.isAsExpression(outer.parent)) outer = outer.parent;
    const parent = outer.parent;
    const isBase =
      ((ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) &&
        parent.expression === outer &&
        !(ts.isElementAccessExpression(parent) && !literalText(parent.argumentExpression))) ||
      (ts.isVariableDeclaration(parent) &&
        parent.initializer === outer &&
        ts.isObjectBindingPattern(parent.name) &&
        !parent.name.elements.some((element) => element.dotDotDotToken));

    if (ts.isCallExpression(parent) && parent.expression === outer) {
      return { kind: 'CALLS', verb: 'calls', partial: false, resultDiscarded: isDiscarded(parent) };
    }
    if (ts.isNewExpression(parent) && parent.expression === outer) return { kind: 'INSTANTIATES', verb: 'instantiates', partial: false, resultDiscarded: false };
    if (ts.isTaggedTemplateExpression(parent) && parent.tag === outer) return { kind: 'CALLS', verb: 'calls', partial: false, resultDiscarded: false };
    if (ts.isJsxOpeningLikeElement(parent) || ts.isJsxClosingElement(parent)) return { kind: 'RENDERS', verb: 'renders', partial: false, resultDiscarded: false };
    if (isWriteTarget(outer)) return { kind: 'WRITES', verb: 'assigns', partial: false, resultDiscarded: false };
    const isCallable = ['function', 'method', 'component', 'hook', 'class'].includes(target.kind);
    return { kind: isCallable && !isBase ? 'REFERENCES' : 'READS', verb: isCallable && !isBase ? 'passes on' : 'reads', partial: isBase, resultDiscarded: false };
  }

  private recordUnresolvedCall(id: ts.Identifier, access: ts.PropertyAccessExpression, owner: CodeEntity) {
    const isCall = ts.isCallExpression(access.parent) && access.parent.expression === access;
    if (!isCall) return;
    // Calls on values that come from an external package cannot reach repository code by name.
    let root: ts.Expression = access.expression;
    while (ts.isPropertyAccessExpression(root) || ts.isCallExpression(root) || ts.isNonNullExpression(root) || ts.isElementAccessExpression(root)) root = root.expression;
    const symbol = ts.isIdentifier(root) ? this.symbolAt(root) : undefined;
    const binding = symbol?.declarations?.[0] && this.enclosingEntity(symbol.declarations[0]);
    if (binding && binding.kind === 'import') return;
    const type = this.checker.getTypeAtLocation(access.expression);
    if (!(type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown))) return;
    const exported = symbol && access.expression === root ? this.moduleAssignedTo(symbol)?.getProperty(id.text) : undefined;
    if (exported) {
      this.linkProperty(exported, id, id.text, owner, 'CALLS', 'calls');
      return;
    }
    this.store.unresolvedCalls.push(this.site(id.text, id, owner));
  }

  /** `let mailer = null; try { mailer = require('./mailer') } catch {}`: the checker gives up on such a variable. */
  private moduleAssignedTo(variable: ts.Symbol): ts.Type | undefined {
    const known = this.assignedModules.get(variable);
    if (known !== undefined) return known || undefined;
    let found: ts.Type | undefined;
    const source = variable.valueDeclaration?.getSourceFile();
    const search = (node: ts.Node): void => {
      if (found) return;
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
        const value = unwrapExpression(node.right);
        if (ts.isCallExpression(value) && requireSpecifier(value) && this.checker.getSymbolAtLocation(node.left) === variable) {
          const module = this.checker.getSymbolAtLocation(value.arguments[0]);
          const exported = module?.exports?.get(ts.InternalSymbolName.ExportEquals) || module;
          found = exported && this.checker.getTypeOfSymbolAtLocation(exported, value);
        }
      }
      ts.forEachChild(node, search);
    };
    if (source && this.project.relativePath(source)) search(source);
    this.assignedModules.set(variable, found || null);
    return found;
  }

  private childOfExpression(expression: ts.Expression, name: string): CodeEntity | undefined {
    const target = unwrapExpression(expression);
    if (!ts.isIdentifier(target) && !ts.isPropertyAccessExpression(target)) return undefined;
    const base = ts.isPropertyAccessExpression(target)
      ? this.childOfExpression(target.expression, target.name.text) || this.entityOfDeclarations(target)
      : this.entityOfDeclarations(target);
    if (!base || !['variable', 'property', 'enum'].includes(base.kind)) return undefined;
    return this.childIndex.get(base.id)?.get(name);
  }

  private entityOfDeclarations(expression: ts.Expression): CodeEntity | undefined {
    for (const declaration of this.declarationsOf(expression)) {
      const entity = this.nodeToEntity.get(declaration);
      if (entity) return entity;
    }
    return undefined;
  }

  private visitObjectPattern(pattern: ts.ObjectBindingPattern, owner: CodeEntity) {
    const type = this.checker.getTypeAtLocation(pattern);
    const source = ts.isVariableDeclaration(pattern.parent) ? pattern.parent.initializer : undefined;
    if (source && requireSpecifier(source)) return;
    for (const element of pattern.elements) {
      if (element.dotDotDotToken) continue;
      const key = element.propertyName || element.name;
      const name = ts.isIdentifier(key) || ts.isStringLiteral(key) ? key.text : undefined;
      if (!name) continue;
      // Destructured parameters of a component read the fields of its props type.
      this.linkProperty(type.getProperty(name), element, name, owner, 'READS', 'reads');
      if (source) {
        const special = this.memberThroughDataFlow(source, name);
        if (special) this.edge(owner, special.entity, special.kind, element, special.description, { confidence: special.confidence });
        const child = this.childOfExpression(source, name);
        if (child && child !== owner) this.edge(owner, child, 'READS', element, `reads \`${name}\``);
      }
    }
  }

  private linkProperty(symbol: ts.Symbol | undefined, node: ts.Node, name: string, owner: CodeEntity, kind: EdgeKind, verb: string) {
    if (!symbol) return;
    for (const declaration of this.followSymbol(symbol)) {
      if (!this.project.relativePath(declaration.getSourceFile())) continue;
      const entity = this.enclosingEntity(declaration);
      if (!entity || entity === owner || entity.kind === 'import' || entity.kind === 'module' || this.isInside(owner, entity)) continue;
      this.edge(owner, entity, entity.kind === 'field' && kind === 'WRITES' ? 'WRITES' : kind, node, `${verb} \`${name}\``);
    }
  }

  private visitObjectLiteral(literal: ts.ObjectLiteralExpression, owner: CodeEntity) {
    const contextual = this.checker.getContextualType(literal);
    if (!contextual) return;
    for (const property of literal.properties) {
      if (!property.name || ts.isComputedPropertyName(property.name)) continue;
      const name = propertyNameText(property.name);
      const symbol = contextual.getProperty(name);
      if (!symbol) continue;
      const propertyOwner = this.nodeToEntity.get(property) || owner;
      this.linkProperty(symbol, property, name, propertyOwner, 'WRITES', 'provides field');
      if (propertyOwner === owner) continue;
      // const repo: Repo = { find() {...} } — calls through `Repo.find` end up in this member.
      for (const declaration of symbol.declarations || []) {
        const field = this.nodeToEntity.get(declaration);
        if (field && field.kind === 'field') {
          this.edge(field, propertyOwner, 'IMPLEMENTED_BY', property, `is implemented by ${propertyOwner.qualifiedName}`, { confidence: 'medium' });
        }
      }
    }
  }

  private visitJsxAttributes(attributes: ts.JsxAttributes, owner: CodeEntity) {
    // Props of DOM elements and library components are never declared in the repository, and resolving them is slow.
    const tag = attributes.parent.tagName as ts.Expression;
    if (attributes.properties.length === 0 || (ts.isIdentifier(tag) && /^[a-z]/.test(tag.text)) || !this.entityOfDeclarations(tag)) return;
    const contextual = this.checker.getContextualType(attributes);
    if (!contextual) return;
    for (const attribute of attributes.properties) {
      if (!ts.isJsxAttribute(attribute)) continue;
      const name = attribute.name.getText();
      this.linkProperty(contextual.getProperty(name), attribute, name, owner, 'WRITES', 'passes prop');
    }
  }

  private visitElementAccess(access: ts.ElementAccessExpression, owner: CodeEntity) {
    const key = literalText(access.argumentExpression);
    const base = unwrapExpression(access.expression);
    if (!ts.isIdentifier(base) && !ts.isPropertyAccessExpression(base)) return;
    if (key) {
      const symbol = this.checker.getSymbolAtLocation(access.argumentExpression);
      if (symbol) this.linkProperty(symbol, access, key, owner, 'READS', 'reads');
      const child = this.childOfExpression(base, key);
      if (child && child !== owner) this.edge(owner, child, 'READS', access, `reads \`${key}\``);
      return;
    }
    const target = this.entityOfDeclarations(base);
    if (target && (this.childIndex.get(target.id)?.size || target.kind === 'class')) {
      this.store.dynamicAccesses.push({ ...this.site(access.getText().slice(0, 80), access, owner), targetId: target.id });
    }
  }

  private visitCall(call: ts.CallExpression, owner: CodeEntity) {
    if (call.expression.kind === ts.SyntaxKind.ImportKeyword) {
      this.visitDynamicImport(call, owner);
      return;
    }
    const callee = calleeText(call);
    const first = call.arguments[0];

    if (/^(jest|vi)\.(mock|doMock)$/.test(callee) && first) {
      const target = this.project.resolveImport(owner.file, literalText(first) || '');
      if (target) {
        const mocked = this.store.mocks.get(owner.file) || new Set<string>();
        mocked.add(target);
        this.store.mocks.set(owner.file, mocked);
      }
      return;
    }
    if (callee === 'require' && first) {
      const moduleEntity = this.store.entities.get(`${owner.file}#<module>`);
      if (!literalText(first)) this.computedImport(call, first, owner);
      else if (moduleEntity) {
        this.linkModule(first, moduleEntity, { lazy: runsLater(call) });
        this.linkAsset(first, owner);
      }
    }
    if (ts.isPropertyAccessExpression(call.expression) && first && literalText(first)) {
      const method = call.expression.name.text;
      if (method === 'emit' || method === 'on' || method === 'once') {
        this.store.eventSites.push({
          ...this.site(literalText(first)!, call, owner),
          direction: method === 'emit' ? 'emit' : 'on',
          receiver: call.expression.expression.getText().slice(0, 80),
        });
      }
      if ((method === 'set' && call.arguments.length === 2) || (method === 'get' && call.arguments.length === 1)) {
        if (/(^|\.)app$/.test(call.expression.expression.getText())) {
          this.store.appSettings.push({ ...this.site(literalText(first)!, call, owner), direction: method });
        }
      }
    }
    const http = this.httpCallOf(call);
    if (http && !this.isWrapperUrl(call, http.url)) {
      const url = http.url.replace(PARAMETER_MARKER, WILDCARD);
      this.store.httpCalls.push({ entityId: owner.id, url, method: http.method, ...this.sitePosition(call) });
    }

    this.visitModelQuery(call, owner);
  }

  private sitePosition(node: ts.Node) {
    const file = this.project.relativePath(node.getSourceFile())!;
    const line = this.lineOf(node);
    return { file, line, snippet: this.store.snippet(file, line) };
  }

  /** A module path put together at runtime. Its fixed beginning (`./locales/`) tells which files it can load. */
  private computedImport(call: ts.CallExpression, specifier: ts.Expression, owner: CodeEntity) {
    let start = unwrapExpression(specifier);
    while (ts.isBinaryExpression(start)) start = unwrapExpression(start.left);
    const head = ts.isTemplateExpression(start) ? start.head.text : literalText(start) || '';
    const prefix = head.startsWith('.') ? path.posix.join(path.posix.dirname(owner.file), head) : undefined;
    this.store.dynamicImports.push({ ...this.site(call.getText().slice(0, 80), call, owner), prefix });
  }

  private visitDynamicImport(call: ts.CallExpression, owner: CodeEntity) {
    const specifier = call.arguments[0];
    const text = specifier && literalText(specifier);
    if (!text) {
      if (specifier) this.computedImport(call, specifier, owner);
      return;
    }
    const moduleEntity = Array.from(this.store.entitiesByFile.get(owner.file) || []).find((entity) => entity.kind === 'module');
    if (moduleEntity) this.linkModule(specifier, moduleEntity, { lazy: runsLater(call) });
    // `.then((m) => m.Page)` and destructuring resolve through the checker; a bare import() uses the default export.
    const awaited = ts.isAwaitExpression(call.parent);
    const chained = ts.isPropertyAccessExpression(call.parent);
    if (awaited || chained) return;
    const exported = this.checker.getSymbolAtLocation(specifier)?.exports?.get(ts.InternalSymbolName.Default);
    for (const declaration of exported ? this.followSymbol(exported) : []) {
      const target = this.project.relativePath(declaration.getSourceFile()) && this.enclosingEntity(declaration);
      if (target && target !== owner) this.edge(owner, target, 'REFERENCES', call, `loads \`${target.name}\` lazily`);
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // React context
  // ---------------------------------------------------------------------------------------------------------------

  private indexProviders() {
    for (const file of this.project.files) {
      if (!/\.[jt]sx?$/.test(file)) continue;
      const source = this.project.sourceFile(file);
      if (!source || !source.text.includes('Provider')) continue;
      const visit = (node: ts.Node): void => {
        if (ts.isJsxOpeningLikeElement(node) && ts.isPropertyAccessExpression(node.tagName) && node.tagName.name.text === 'Provider') {
          const context = this.entityOfDeclarations(node.tagName.expression as ts.Expression);
          const value = node.attributes.properties.find(
            (item): item is ts.JsxAttribute => ts.isJsxAttribute(item) && item.name.getText() === 'value'
          )?.initializer;
          const expression = value && ts.isJsxExpression(value) ? value.expression : undefined;
          if (context && expression) this.providers.set(context.id, [...(this.providers.get(context.id) || []), expression]);
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  }

  /** The context whose value `expression` holds: `useContext(X)`, a custom hook returning it, or a variable initialised from either. */
  private contextOf(expression: ts.Expression, depth = 0): ts.Symbol | undefined {
    if (depth > 5) return undefined;
    const target = unwrapExpression(expression);
    if (ts.isIdentifier(target)) {
      const declaration = this.symbolAt(target)?.declarations?.[0];
      return declaration && ts.isVariableDeclaration(declaration) && declaration.initializer && ts.isIdentifier(declaration.name)
        ? this.contextOf(declaration.initializer, depth + 1)
        : undefined;
    }
    if (!ts.isCallExpression(target)) return undefined;
    if (/^(React\.)?useContext$/.test(calleeText(target)) && target.arguments[0]) return this.symbolAt(target.arguments[0]);
    if (!/^use[A-Z]/.test(calleeText(target))) return undefined;
    const fn = this.functionOf(target.expression);
    if (!fn?.body) return undefined;
    if (!this.contextOfFunction.has(fn)) {
      this.contextOfFunction.set(fn, null);
      let found: ts.Symbol | undefined;
      forEachReturn(fn, (returned) => {
        found ||= this.contextOf(returned, depth + 1);
      });
      this.contextOfFunction.set(fn, found || null);
    }
    return this.contextOfFunction.get(fn) || undefined;
  }

  /** Values that reach an expression through a React context or a database record, which types alone do not reveal. */
  private memberThroughDataFlow(
    expression: ts.Expression,
    name: string
  ): { entity: CodeEntity; kind: EdgeKind; description: string; confidence: Confidence } | undefined {
    const context = this.providers.size > 0 ? this.contextOf(expression) : undefined;
    const contextEntity = context && this.followSymbol(context).map((node) => this.nodeToEntity.get(node)).find(Boolean);
    for (const value of contextEntity ? this.providers.get(contextEntity.id) || [] : []) {
      const symbol = this.checker.getTypeAtLocation(value).getProperty(name);
      const declaration = symbol && this.followSymbol(symbol)[0];
      const entity = declaration && this.project.relativePath(declaration.getSourceFile()) && this.enclosingEntity(declaration);
      if (entity && entity.kind !== 'field') {
        return { entity, kind: 'CONTEXT_VALUE', description: `reads \`${name}\` from ${contextEntity!.name}`, confidence: 'high' };
      }
    }
    const fieldId = this.isModelField(name) ? this.modelOf(expression)?.fields.get(name) : undefined;
    const field = fieldId && this.store.entities.get(fieldId);
    if (field) return { entity: field, kind: 'READS', description: `reads \`${name}\` from a ${field.qualifiedName.split('.')[0]} record`, confidence: 'medium' };
    return undefined;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Database models
  // ---------------------------------------------------------------------------------------------------------------

  private fieldNames?: Set<string>;

  private isModelField(name: string): boolean {
    this.fieldNames ||= new Set([...this.prismaModels.values(), ...this.mongooseModels.values()].flatMap((model) => [...model.fields.keys()]));
    return this.fieldNames.has(name);
  }

  /** `const userSchema = new Schema({...}); model('User', userSchema)` */
  private linkMongooseModels() {
    for (const [node, entity] of Array.from(this.nodeToEntity)) {
      if (entity.kind !== 'variable') continue;
      const initializer = initializerOf(node);
      if (!initializer || !/\bmodel\s*(<[^>]*>)?\s*\(/.test(initializer.getText().slice(0, 300))) continue;
      const call = findCall(initializer, (item) => /(^|\.)model$/.test(calleeText(item)) && item.arguments.length >= 2 && Boolean(literalText(item.arguments[0])));
      if (!call) continue;
      const schemaArgument = unwrapExpression(call.arguments[1]);
      const schemaEntity = ts.isIdentifier(schemaArgument) ? this.entityOfDeclarations(schemaArgument) : entity;
      const schemaNode = schemaEntity && initializerOf(this.entityNodes.get(schemaEntity.id)!);
      if (!schemaEntity || !schemaNode || !/Schema\s*(<[^>]*>)?\s*\(/.test(schemaNode.getText())) continue;
      const model: DataModel = { name: literalText(call.arguments[0])!, entityId: entity.id, fields: new Map(), relations: new Map() };
      entity.kind = 'model';
      for (const child of this.childIndex.get(schemaEntity.id)?.values() || []) {
        if (!['property', 'field'].includes(child.kind)) continue;
        child.kind = 'field';
        child.qualifiedName = `${model.name}.${child.name}`;
        // Reads of whole documents matter to the field; other uses of the schema variable do not.
        child.containerId = entity.id;
        model.fields.set(child.name, child.id);
      }
      this.mongooseModels.set(node, model);
    }
  }

  private mongooseModelOf(expression: ts.Expression): DataModel | undefined {
    if (this.mongooseModels.size === 0) return undefined;
    const target = unwrapExpression(expression);
    if (!ts.isIdentifier(target) && !ts.isPropertyAccessExpression(target)) return undefined;
    for (const declaration of this.declarationsOf(target)) {
      const model = this.mongooseModels.get(declaration) || (declaration.parent && this.mongooseModels.get(declaration.parent));
      if (model) return model;
      const entity = this.nodeToEntity.get(declaration);
      const node = entity && this.entityNodes.get(entity.id);
      if (node && this.mongooseModels.has(node)) return this.mongooseModels.get(node);
    }
    return undefined;
  }

  private prismaCall(call: ts.CallExpression): { model: DataModel; operation: string; resolved: boolean } | undefined {
    if (this.prismaModels.size === 0 || !ts.isPropertyAccessExpression(call.expression)) return undefined;
    const operation = call.expression.name.text;
    if (!PRISMA_READS.has(operation) && !PRISMA_OTHER.has(operation)) return undefined;
    const delegate = unwrapExpression(call.expression.expression);
    if (!ts.isPropertyAccessExpression(delegate)) return undefined;
    const model = this.prismaModels.get(delegate.name.text);
    if (!model) return undefined;
    const client = unwrapExpression(delegate.expression);
    const initializer = this.declarationsOf(client).map(initializerOf).find(Boolean);
    const resolved = Boolean(initializer && /PrismaClient/.test(initializer.getText()));
    if (!resolved && !/(prisma|db|tx|client|transaction)$/i.test(client.getText())) return undefined;
    return { model, operation, resolved };
  }

  private visitModelQuery(call: ts.CallExpression, owner: CodeEntity) {
    const prisma = this.prismaCall(call);
    if (prisma) {
      const target = this.store.entities.get(prisma.model.entityId)!;
      const argument = call.arguments[0] && unwrapExpression(call.arguments[0]);
      const literal = argument && ts.isObjectLiteralExpression(argument) ? argument : undefined;
      const hasSelect = Boolean(literal?.properties.some((property) => property.name && propertyNameText(property.name) === 'select'));
      this.edge(owner, target, 'QUERIES', call, `runs ${prisma.model.name}.${prisma.operation}()`, {
        confidence: prisma.resolved ? 'high' : 'medium',
        // Without `select`, Prisma returns every column, including the changed one.
        partial: hasSelect || PRISMA_OTHER.has(prisma.operation),
      });
      if (literal) this.linkQueryFields(literal, prisma.model, owner);
      return;
    }
    if (!ts.isPropertyAccessExpression(call.expression)) return;
    const operation = call.expression.name.text;
    const model = MONGOOSE_QUERIES.has(operation) ? this.mongooseModelOf(call.expression.expression) : undefined;
    if (model) {
      const returnsRecords = /^(find|create|insert)/.test(operation);
      this.edge(owner, this.store.entities.get(model.entityId)!, 'QUERIES', call, `runs ${model.name}.${operation}()`, { partial: !returnsRecords });
      for (const argument of call.arguments) {
        const value = unwrapExpression(argument);
        if (ts.isObjectLiteralExpression(value)) this.linkQueryFields(value, model, owner);
      }
    } else if (operation === 'select' && call.arguments[0]) {
      const selected = this.modelOf(call.expression.expression);
      for (const name of (literalText(call.arguments[0]) || '').split(/\s+/)) {
        const field = selected?.fields.get(name.replace(/^[+-]/, ''));
        if (field) this.edge(owner, this.store.entities.get(field)!, 'READS', call, `selects \`${name}\``);
      }
    }
  }

  private visitModelConstruction(node: ts.NewExpression, owner: CodeEntity) {
    const model = this.mongooseModelOf(node.expression);
    const argument = node.arguments?.[0] && unwrapExpression(node.arguments[0]);
    if (model && argument && ts.isObjectLiteralExpression(argument)) this.linkQueryFields(argument, model, owner);
  }

  private linkQueryFields(literal: ts.ObjectLiteralExpression, model: DataModel, owner: CodeEntity) {
    for (const property of literal.properties) {
      if (!property.name || ts.isComputedPropertyName(property.name)) continue;
      const name = propertyNameText(property.name).split('.')[0];
      const value = ts.isPropertyAssignment(property) ? unwrapExpression(property.initializer) : undefined;
      const field = model.fields.get(name);
      if (field) this.edge(owner, this.store.entities.get(field)!, 'READS', property, `uses \`${model.name}.${name}\` in a query`);
      if (!value) continue;
      const related = field ? this.relatedModel(model, name) : undefined;
      const nested = ts.isArrayLiteralExpression(value) ? value.elements.map(unwrapExpression) : [value];
      for (const item of nested) {
        // Descend through where/data/select/AND/$set/... and switch model when crossing a relation.
        if (ts.isObjectLiteralExpression(item) && (!field || related)) this.linkQueryFields(item, related || model, owner);
      }
    }
  }

  private relatedModel(model: DataModel, field: string): DataModel | undefined {
    const name = model.relations.get(field);
    return name ? this.prismaModels.get(name.charAt(0).toLowerCase() + name.slice(1)) : undefined;
  }

  /** The database model whose record(s) an expression evaluates to. */
  private modelOf(expression: ts.Expression, depth = 0): DataModel | undefined {
    if (depth > 8) return undefined;
    const target = unwrapExpression(expression);
    if (ts.isBinaryExpression(target)) return this.modelOf(target.left, depth + 1) || this.modelOf(target.right, depth + 1);
    if (ts.isConditionalExpression(target)) return this.modelOf(target.whenTrue, depth + 1) || this.modelOf(target.whenFalse, depth + 1);
    if (ts.isElementAccessExpression(target)) return this.modelOf(target.expression, depth + 1);
    if (ts.isNewExpression(target)) return this.mongooseModelOf(target.expression);
    if (ts.isPropertyAccessExpression(target)) {
      const base = this.isModelField(target.name.text) ? this.modelOf(target.expression, depth + 1) : undefined;
      return base && this.relatedModel(base, target.name.text);
    }
    if (ts.isCallExpression(target)) {
      const prisma = this.prismaCall(target);
      if (prisma) return PRISMA_READS.has(prisma.operation) ? prisma.model : undefined;
      if (ts.isPropertyAccessExpression(target.expression)) {
        const operation = target.expression.name.text;
        const model = /^(find|create|insert)/.test(operation) ? this.mongooseModelOf(target.expression.expression) : undefined;
        if (model) return model;
        if (QUERY_CHAIN.has(operation) || operation === 'filter' || operation === 'find') {
          const chained = this.modelOf(target.expression.expression, depth + 1);
          if (chained) return chained;
        }
      }
      const fn = this.functionOf(target.expression);
      return fn && this.modelReturnedBy(fn, depth + 1);
    }
    if (!ts.isIdentifier(target)) return undefined;

    const declaration = this.symbolAt(target)?.declarations?.[0];
    if (!declaration) return undefined;
    if (ts.isVariableDeclaration(declaration) && ts.isIdentifier(declaration.name)) {
      if (declaration.initializer) return this.modelOf(declaration.initializer, depth + 1);
      const loop = declaration.parent.parent;
      return ts.isForOfStatement(loop) ? this.modelOf(loop.expression, depth + 1) : undefined;
    }
    if (ts.isBindingElement(declaration) && ts.isArrayBindingPattern(declaration.parent) && ts.isVariableDeclaration(declaration.parent.parent)) {
      const source = declaration.parent.parent.initializer && unwrapExpression(declaration.parent.parent.initializer);
      if (source && ts.isCallExpression(source) && calleeText(source) === 'Promise.all' && ts.isArrayLiteralExpression(source.arguments[0])) {
        const item = source.arguments[0].elements[declaration.parent.elements.indexOf(declaration)];
        return item && this.modelOf(item, depth + 1);
      }
    }
    if (ts.isParameter(declaration) && isFunctionNode(declaration.parent) && declaration.parent.parameters[0] === declaration) {
      const call = declaration.parent.parent;
      if (ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) && ARRAY_CALLBACKS.has(call.expression.name.text)) {
        return this.modelOf(call.expression.expression, depth + 1);
      }
    }
    return undefined;
  }

  private modelReturnedBy(fn: FunctionNode, depth: number): DataModel | undefined {
    if (!this.modelOfFunction.has(fn)) {
      this.modelOfFunction.set(fn, null);
      let found: DataModel | undefined;
      forEachReturn(fn, (returned) => {
        found ||= this.modelOf(returned, depth);
      });
      this.modelOfFunction.set(fn, found || null);
    }
    return this.modelOfFunction.get(fn) || undefined;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // HTTP clients
  // ---------------------------------------------------------------------------------------------------------------

  /** Functions that forward a parameter into the URL of a request, e.g. `request(endpoint)` around fetch(). */
  private indexHttpWrappers() {
    for (let round = 0; round < 3; round++) {
      const before = this.httpWrappers.size;
      for (const file of this.project.files) {
        const source = this.project.sourceFile(file);
        if (!source || (round === 0 && !/\b(fetch|axios|request|http|api|client)\b/i.test(source.text))) continue;
        const visit = (node: ts.Node): void => {
          if (ts.isCallExpression(node)) {
            const call = this.httpCallOf(node);
            const marker = call?.url.match(/^[^?#]*?\u0002(\d+)\u0002/);
            const fn = marker && enclosingFunctionWithParameter(node, Number(marker[1]));
            // `/users/${id}` fills in a route parameter; `${base}${path}` forwards the path itself.
            const isRouteParameter = call && matchesRouteParameter(this.store, call.url.replace(PARAMETER_MARKER, WILDCARD), call.method);
            if (call && fn && !isRouteParameter && !this.httpWrappers.has(fn)) {
              const parameter = fn.parameters.findIndex((item) => item.pos === Number(marker![1]));
              this.httpWrappers.set(fn, { parameter, template: call.url, method: call.method });
            }
          }
          ts.forEachChild(node, visit);
        };
        visit(source);
      }
      if (this.httpWrappers.size === before) break;
    }
  }

  private isWrapperUrl(call: ts.CallExpression, url: string): boolean {
    const marker = url.match(/\u0002(\d+)\u0002/);
    const fn = marker && enclosingFunctionWithParameter(call, Number(marker[1]));
    return Boolean(fn && this.httpWrappers.has(fn));
  }

  private httpCallOf(call: ts.CallExpression): { url: string; method?: string } | undefined {
    const callee = unwrapExpression(call.expression);
    const first = call.arguments[0];
    if (!first) return undefined;

    const calleeName = callee.getText();
    if (ts.isIdentifier(callee) || /^(window|globalThis)\.fetch$/.test(calleeName)) {
      // A repository function called `fetch` is a wrapper, not the global; the global is declared in lib.dom.
      const local = this.functionOf(callee);
      const isFetch = /(^|\.)fetch$/.test(calleeName) && !(local && this.project.relativePath(local.getSourceFile()));
      if (isFetch) {
        const option = this.methodOption(call.arguments[1]);
        return { url: this.evaluateUrl(first), method: option === null ? undefined : option || 'GET' };
      }
      if (calleeName === 'axios') {
        const config = unwrapExpression(first);
        if (!ts.isObjectLiteralExpression(config)) return { url: this.evaluateUrl(first), method: this.methodOption(call.arguments[1]) || 'GET' };
        const url = config.properties.find((item): item is ts.PropertyAssignment => ts.isPropertyAssignment(item) && item.name.getText() === 'url');
        return url && { url: this.evaluateUrl(url.initializer), method: this.methodOption(config) || 'GET' };
      }
    }
    if (ts.isPropertyAccessExpression(callee) && HTTP_METHODS.has(callee.name.text)) {
      const client = unwrapExpression(callee.expression);
      const base = this.httpClientBase(client);
      if (base !== undefined) return { url: joinUrl(base, this.evaluateUrl(first)), method: callee.name.text.toUpperCase() };
    }
    const fn = this.functionOf(call.expression);
    const wrapper = fn && this.httpWrappers.get(fn);
    const argument = wrapper && call.arguments[wrapper.parameter];
    if (!wrapper || !argument) return undefined;
    const literalOption = call.arguments.map((item) => this.methodOption(item)).find((item) => typeof item === 'string');
    return {
      url: wrapper.template.replace(/\u0002\d+\u0002/, () => this.evaluateUrl(argument)).replace(/(?<!:)\/{2,}/g, '/'),
      method: literalOption || wrapper.method || 'GET',
    };
  }

  /** Base URL when `client` is an HTTP client (axios, an axios instance, supertest), undefined otherwise. */
  private httpClientBase(client: ts.Expression): string | undefined {
    if (ts.isCallExpression(client)) {
      // request(app).get('/users') and chai.request(app).get('/users')
      return /(^|\.)(request|supertest|agent)$/.test(calleeText(client)) ? '' : undefined;
    }
    if (ts.isIdentifier(client) && client.text === 'axios') return '';
    if (!ts.isIdentifier(client) && !ts.isPropertyAccessExpression(client)) return undefined;
    const initializer = this.declarationsOf(client).map(initializerOf).find(Boolean);
    const created = initializer && unwrapExpression(initializer);
    if (!created || !ts.isCallExpression(created)) return undefined;
    if (/(^|\.)(request|supertest|agent)$/.test(calleeText(created))) return '';
    if (!/^(axios|ky|got)\.(create|extend)$/.test(calleeText(created))) return undefined;
    const config = created.arguments[0] && unwrapExpression(created.arguments[0]);
    if (!config || !ts.isObjectLiteralExpression(config)) return '';
    const baseUrl = config.properties.find(
      (item): item is ts.PropertyAssignment => ts.isPropertyAssignment(item) && /^(baseURL|prefixUrl)$/.test(item.name.getText())
    );
    return baseUrl ? this.evaluateUrl(baseUrl.initializer) : '';
  }

  /** `method` from an options object: a string, undefined when absent, null when it is present but not a literal. */
  private methodOption(options: ts.Expression | undefined): string | undefined | null {
    if (!options) return undefined;
    let target = unwrapExpression(options);
    if (ts.isIdentifier(target)) {
      const initializer = this.declarationsOf(target).map(initializerOf).find(Boolean);
      if (!initializer) return null;
      target = unwrapExpression(initializer);
    }
    if (!ts.isObjectLiteralExpression(target)) return undefined;
    let hasSpread = false;
    for (const property of target.properties) {
      if (ts.isSpreadAssignment(property)) hasSpread = true;
      if (property.name?.getText() !== 'method') continue;
      const text = ts.isPropertyAssignment(property) ? literalText(property.initializer) : undefined;
      return text ? text.toUpperCase() : null;
    }
    return hasSpread ? null : undefined;
  }

  /** Evaluates a URL expression as far as literals and constants allow. */
  private evaluateUrl(expression: ts.Expression, depth = 0): string {
    if (depth > 8) return WILDCARD;
    const target = unwrapExpression(expression);
    const literal = literalText(target);
    if (literal !== undefined) return literal;
    if (ts.isTemplateExpression(target)) {
      return target.head.text + target.templateSpans.map((span) => this.evaluateUrl(span.expression, depth + 1) + span.literal.text).join('');
    }
    if (ts.isBinaryExpression(target)) {
      if (target.operatorToken.kind === ts.SyntaxKind.PlusToken) return this.evaluateUrl(target.left, depth + 1) + this.evaluateUrl(target.right, depth + 1);
      if (target.operatorToken.kind === ts.SyntaxKind.BarBarToken || target.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
        // env.API_URL || 'http://localhost:4000/api': the fallback documents the shape of the configured value.
        return this.evaluateUrl(target.right, depth + 1);
      }
      return WILDCARD;
    }
    if (ts.isCallExpression(target) && ts.isPropertyAccessExpression(target.expression) && /^(replace|trim|trimEnd|toString)$/.test(target.expression.name.text)) {
      return this.evaluateUrl(target.expression.expression, depth + 1).replace(/\/$/, '');
    }
    if (ts.isIdentifier(target) || ts.isPropertyAccessExpression(target)) {
      const declaration = this.declarationsOf(target)[0];
      if (declaration && ts.isParameter(declaration)) return `\u0002${declaration.pos}\u0002`;
      const initializer = declaration && initializerOf(declaration);
      if (initializer && isConstant(declaration)) return this.evaluateUrl(initializer, depth + 1);
    }
    return WILDCARD;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Polymorphism
  // ---------------------------------------------------------------------------------------------------------------

  /** Calls through a base class or interface may land in any override. */
  private linkOverrides(files: Set<string>) {
    for (const [node, entity] of this.nodeToEntity) {
      if (entity.kind !== 'class' || !files.has(entity.file) || !ts.isClassLike(node)) continue;
      for (const clause of node.heritageClauses || []) {
        for (const heritage of clause.types) {
          const base = this.checker.getTypeAtLocation(heritage);
          for (const child of this.childIndex.get(entity.id)?.values() || []) {
            if (child.name === 'constructor') continue;
            for (const declaration of base.getProperty(child.name)?.declarations || []) {
              const overridden = this.nodeToEntity.get(declaration);
              if (overridden && overridden !== child) {
                this.edge(overridden, child, 'IMPLEMENTED_BY', this.entityNodes.get(child.id)!, `may dispatch to ${child.qualifiedName}`, { confidence: 'medium' });
              }
            }
          }
        }
      }
    }
  }
}

// -----------------------------------------------------------------------------------------------------------------
// Syntax helpers
// -----------------------------------------------------------------------------------------------------------------

/** True inside `className={...}` and in arguments of the usual class name helpers. */
function isClassName(node: ts.Node): boolean {
  return Boolean(
    findAncestor(node, (item): item is ts.Node => {
      if (ts.isJsxAttribute(item)) return /^(class|className)$/.test(item.name.getText());
      return ts.isCallExpression(item) && /^(clsx|cn|cx|cva|twMerge|classNames|classnames)$/.test(item.expression.getText());
    }, 12)
  );
}

export function isFunctionNode(node: ts.Node): node is FunctionNode {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isAccessor(node)
  );
}

export function unwrapExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isAwaitExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

/** The function behind `() => {}`, `memo(() => {})`, `asyncHandler(async () => {})`. */
export function unwrapFunction(expression: ts.Expression): ts.ArrowFunction | ts.FunctionExpression | undefined {
  const target = unwrapExpression(expression);
  if (ts.isArrowFunction(target) || ts.isFunctionExpression(target)) return target;
  if (ts.isCallExpression(target) && FUNCTION_WRAPPER.test(calleeText(target))) {
    for (const argument of target.arguments) {
      const fn = unwrapFunction(argument);
      if (fn) return fn;
    }
  }
  return undefined;
}

export function literalText(node: ts.Node | undefined): string | undefined {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined;
}

function calleeText(call: ts.CallExpression): string {
  return call.expression.getText().replace(/\s+/g, '').replace(/\?\./g, '.');
}

function propertyNameText(name: ts.PropertyName | ts.BindingName): string {
  return ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name) || ts.isPrivateIdentifier(name) ? name.text : name.getText();
}

function hasExportModifier(statement: ts.Statement): boolean {
  return ts.canHaveModifiers(statement) && Boolean(ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword));
}

function statementName(statement: ts.Statement): string {
  const text = statement.getText().replace(/\s+/g, ' ');
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

function findRequireCall(node: ts.Node): ts.CallExpression | undefined {
  return findCall(node, (call) => calleeText(call) === 'require' && Boolean(literalText(call.arguments[0])));
}

/** Specifier when the expression is `require('x')` or `require('x').y`. */
function requireSpecifier(expression: ts.Expression): string | undefined {
  let target = unwrapExpression(expression);
  while (ts.isPropertyAccessExpression(target)) target = unwrapExpression(target.expression);
  return ts.isCallExpression(target) && ts.isIdentifier(target.expression) && target.expression.text === 'require'
    ? literalText(target.arguments[0])
    : undefined;
}

/** True for code that cannot stop its file from loading, because it is inside a function body or a `try` block. */
export function runsLater(node: ts.Node): boolean {
  for (let child = node, current = node.parent; current; child = current, current = current.parent) {
    // An error in here is caught, so loading goes on.
    if (ts.isTryStatement(current) && current.catchClause && current.tryBlock === child) return true;
    if (ts.isPropertyDeclaration(current) && !current.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword)) return true;
    if (!isFunctionNode(current)) continue;
    // `(async () => { ... })()` runs at once.
    let outer: ts.Node = current;
    while (ts.isParenthesizedExpression(outer.parent)) outer = outer.parent;
    if (!(ts.isCallExpression(outer.parent) && outer.parent.expression === outer)) return true;
  }
  return false;
}

function findCall(root: ts.Node, test: (call: ts.CallExpression) => boolean): ts.CallExpression | undefined {
  if (ts.isCallExpression(root) && test(root)) return root;
  return ts.forEachChild(root, (child) => findCall(child, test));
}

function bindingIdentifiers(name: ts.BindingName): ts.BindingElement[] {
  if (ts.isIdentifier(name)) return [];
  return name.elements.flatMap((element) => {
    if (ts.isOmittedExpression(element)) return [];
    return ts.isIdentifier(element.name) ? [element] : bindingIdentifiers(element.name);
  });
}

/** Object literals that make up a value: `{...}`, `Object.freeze({...})`, `new Schema({...})`. */
function objectLiteralsIn(value: ts.Expression): ts.ObjectLiteralExpression[] {
  if (ts.isObjectLiteralExpression(value)) return [value];
  const isTransparent =
    (ts.isCallExpression(value) && /^(Object\.freeze|Object\.seal|defineConfig|deepFreeze)$/.test(calleeText(value))) ||
    (ts.isNewExpression(value) && /Schema$/.test(value.expression.getText()));
  const first = isTransparent ? (value as ts.CallExpression | ts.NewExpression).arguments?.[0] : undefined;
  const literal = first && unwrapExpression(first);
  return literal && ts.isObjectLiteralExpression(literal) ? [literal] : [];
}

export function initializerOf(node: ts.Node): ts.Expression | undefined {
  if (ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node)) return node.initializer;
  if (ts.isExportAssignment(node)) return node.expression;
  const assignment = ts.isExpressionStatement(node)
    ? node.expression
    : ts.isBinaryExpression(node)
      ? node
      : node.parent && ts.isBinaryExpression(node.parent) && node.parent.left === node
        ? node.parent
        : undefined;
  return assignment && ts.isBinaryExpression(assignment) && assignment.operatorToken.kind === ts.SyntaxKind.EqualsToken ? assignment.right : undefined;
}

function isConstant(declaration: ts.Node): boolean {
  return !ts.isVariableDeclaration(declaration) || Boolean(declaration.parent.flags & ts.NodeFlags.Const);
}

function joinUrl(base: string, url: string): string {
  if (!base || /^https?:/i.test(url)) return url;
  return url.startsWith('/') || url.startsWith('?') ? `${base.replace(/\/$/, '')}${url}` : `${base.replace(/\/$/, '')}/${url}`;
}

function forEachReturn(fn: FunctionNode, callback: (expression: ts.Expression) => void) {
  if (!fn.body) return;
  if (!ts.isBlock(fn.body)) {
    callback(unwrapExpression(fn.body));
    return;
  }
  const visit = (node: ts.Node): void => {
    if (isFunctionNode(node) || ts.isClassLike(node)) return;
    if (ts.isReturnStatement(node) && node.expression) callback(unwrapExpression(node.expression));
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(fn.body, visit);
}

function enclosingFunctionWithParameter(node: ts.Node, parameterPosition: number): FunctionNode | undefined {
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (isFunctionNode(current) && current.parameters.some((item) => item.pos === parameterPosition)) return current;
    current = current.parent;
  }
  return undefined;
}

function findAncestor<T extends ts.Node>(node: ts.Node, test: (candidate: ts.Node) => candidate is T, limit: number): T | undefined {
  let current: ts.Node | undefined = node.parent;
  for (let i = 0; current && i < limit; i++, current = current.parent) if (test(current)) return current;
  return undefined;
}

function enclosingStatement(node: ts.Node): ts.Node {
  let current = node;
  while (current.parent && !ts.isStatement(current) && !ts.isParameter(current)) current = current.parent;
  return current;
}

/** `a.b` when `id` is the `b` of `a.b`, otherwise the identifier itself. */
function memberExpression(id: ts.Identifier): ts.Node {
  return ts.isPropertyAccessExpression(id.parent) && id.parent.name === id ? id.parent : id;
}

function isWriteTarget(node: ts.Node): boolean {
  let target = node;
  while (ts.isPropertyAccessExpression(target.parent) && target.parent.expression === target) target = target.parent;
  const parent = target.parent;
  if (ts.isBinaryExpression(parent) && parent.left === target) {
    return parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
  }
  if (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) {
    return parent.operator === ts.SyntaxKind.PlusPlusToken || parent.operator === ts.SyntaxKind.MinusMinusToken;
  }
  return ts.isDeleteExpression(parent);
}

function isInTypePosition(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent;
  while (current && !ts.isStatement(current)) {
    if (ts.isExpressionWithTypeArguments(current)) return false;
    if (ts.isTypeNode(current)) return true;
    if (ts.isExpression(current) && !ts.isIdentifier(current)) return false;
    current = current.parent;
  }
  return Boolean(current && (ts.isInterfaceDeclaration(current) || ts.isTypeAliasDeclaration(current)));
}

/** The result of the call is thrown away, so callers of the caller only see side effects. */
function isDiscarded(call: ts.CallExpression): boolean {
  let node: ts.Node = call;
  while (ts.isAwaitExpression(node.parent) || ts.isParenthesizedExpression(node.parent) || ts.isVoidExpression(node.parent)) node = node.parent;
  return ts.isExpressionStatement(node.parent);
}

function isDeclarationName(id: ts.Identifier): boolean {
  const parent = id.parent;
  if (ts.isPropertyAccessExpression(parent) || ts.isShorthandPropertyAssignment(parent)) return false;
  if (ts.isExportSpecifier(parent) || ts.isImportSpecifier(parent) || ts.isLabeledStatement(parent) || ts.isJsxAttribute(parent)) return true;
  if (ts.isBindingElement(parent)) return parent.name === id || parent.propertyName === id;
  return (parent as ts.NamedDeclaration).name === id && !ts.isExportAssignment(parent);
}
