// Gathers the variables of `createHeistPlay` in src/heist/play.ts into one object, `heist`, for its parts to move out
// (#386): every `let` of its own becomes a field of `HeistNow`, set where it was declared, under its own comment, and
// every use of it becomes `heist.<name>`. Nothing else changes. Whoever has edits to play.ts on their way runs this on
// their own copy before bringing in the batch that has it, and git then sees only their own lines:
//   node tools/gatherPlayState.ts
// Run on a play.ts that has had it already, it changes nothing. It reads play.ts with rolldown's parser (the
// repository's TypeScript has no compiler to call from a script), and is kept until play.ts's parts are all out.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseSync } from 'rolldown/utils';

const file = process.argv[2] ?? 'src/heist/play.ts';
const [OBJECT, TYPE, OWNER] = ['heist', 'HeistNow', 'createHeistPlay'];

// A node of the parse, as far as this script looks at one.
interface Node { type: string; start: number; end: number; [key: string]: any }

const text = readFileSync(file, 'utf8');
const parsed = parseSync(file, text, { lang: 'ts' });
if (parsed.errors.length) throw new Error(`${file} does not parse: ${parsed.errors[0].message}`);
const program = parsed.program as unknown as Node;
const comments = parsed.comments as unknown as Node[];
/** The comment just above a statement, if there is one. */
const commentOver = (at: number): Node | undefined => comments.find((one) => one.end <= at && !text.slice(one.end, at).trim());

const children = (node: Node): [string, Node][] => Object.entries(node).flatMap(([key, value]) => key === 'start' || key === 'end' || !value || typeof value !== 'object' ? [] : (Array.isArray(value) ? value : [value]).filter((one) => one && typeof one.type === 'string').map((one): [string, Node] => [key, one]));
const exported = (one: Node): Node => (one.type === 'ExportNamedDeclaration' && one.declaration ? one.declaration : one);
const ownerAt = (program.body as Node[]).find((one) => exported(one).type === 'FunctionDeclaration' && exported(one).id?.name === OWNER);
if (!ownerAt) throw new Error(`No ${OWNER} in ${file}.`);
const owner = exported(ownerAt);
if ((program.body as Node[]).some((one) => exported(one).type === 'TSInterfaceDeclaration' && exported(one).id.name === TYPE)) {
  console.log(`${file} has ${TYPE} already: nothing to do.`);
  process.exit(0);
}
const everyName = (node: Node): string[] => [...(node.type === 'Identifier' ? [node.name as string] : []), ...children(node).flatMap(([, child]) => everyName(child))];
if (everyName(program).some((name) => name === OBJECT || name === TYPE)) throw new Error(`${OBJECT} or ${TYPE} is a name in ${file} already.`);

/** Its own variables: the `let`s directly in its body, one name to each. */
const own = (owner.body.body as Node[]).filter((one) => one.type === 'VariableDeclaration' && one.kind === 'let');
const declarations = own.map((statement) => {
  if (statement.declarations.length !== 1 || statement.declarations[0].id.type !== 'Identifier') throw new Error(`A let that is not one name: ${text.slice(statement.start, statement.end)}`);
  const declaration: Node = statement.declarations[0];
  return { statement, declaration, name: declaration.id.name as string };
});
const names = new Set(declarations.map(({ name }) => name));

// The names that a scope declares: whatever is declared inside, nearer, is another of the same name.
const declared = (pattern: Node | null, into: Set<string>): void => {
  if (!pattern) return;
  if (pattern.type === 'Identifier') into.add(pattern.name);
  else if (pattern.type === 'ObjectPattern') for (const one of pattern.properties) declared(one.type === 'RestElement' ? one.argument : one.value, into);
  else if (pattern.type === 'ArrayPattern') for (const one of pattern.elements) declared(one, into);
  else if (pattern.type === 'AssignmentPattern') declared(pattern.left, into);
  else if (pattern.type === 'RestElement') declared(pattern.argument, into);
  else if (pattern.type === 'TSParameterProperty') declared(pattern.parameter, into);
};
const isFunction = (node: Node): boolean => ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type);
/** The `var`s of a function, wherever they are in it but in its own functions. */
const vars = (node: Node, into: Set<string>): void => {
  for (const [, child] of children(node)) {
    if (isFunction(child)) continue;
    if (child.type === 'VariableDeclaration' && child.kind === 'var') for (const one of child.declarations) declared(one.id, into);
    vars(child, into);
  }
};
/** The names declared by the statements of a block, as they are all through it. */
const inBlock = (statements: Node[], into: Set<string>): void => {
  for (const statement of statements) {
    const one = exported(statement);
    if (one.type === 'VariableDeclaration' && one.kind !== 'var') for (const each of one.declarations) declared(each.id, into);
    else if ((one.type === 'FunctionDeclaration' || one.type === 'ClassDeclaration') && one.id) into.add(one.id.name);
  }
};
const scopeOf = (node: Node): Set<string> | undefined => {
  const into = new Set<string>();
  if (isFunction(node)) {
    for (const one of node.params) declared(one, into);
    if (node.type === 'FunctionExpression' && node.id) into.add(node.id.name);
    if (node.body?.type === 'BlockStatement') vars(node.body, into);
  } else if (node.type === 'BlockStatement' || node.type === 'StaticBlock') inBlock(node.body, into);
  else if (node.type === 'SwitchStatement') for (const one of node.cases) inBlock(one.consequent, into);
  else if (node.type === 'ForStatement' && node.init?.type === 'VariableDeclaration' && node.init.kind !== 'var') for (const one of node.init.declarations) declared(one.id, into);
  else if ((node.type === 'ForInStatement' || node.type === 'ForOfStatement') && node.left.type === 'VariableDeclaration' && node.left.kind !== 'var') for (const one of node.left.declarations) declared(one.id, into);
  else if (node.type === 'CatchClause') declared(node.param, into);
  else if (node.type === 'ClassExpression' && node.id) into.add(node.id.name);
  else return undefined;
  return into;
};

interface Edit { from: number; to: number; text: string }
const edits: Edit[] = [];
const TYPE_KEYS = new Set(['typeAnnotation', 'returnType', 'typeParameters', 'typeArguments', 'superTypeArguments', 'implements']);
const TYPE_NODES = new Set(['TSInterfaceDeclaration', 'TSTypeAliasDeclaration', 'TSDeclareFunction', 'TSModuleDeclaration']);

/** Walks a part of the body: `value` where a name is used, `binding` where one is declared, `type` where only `typeof` names a value. */
const walk = (node: Node | null, mode: 'value' | 'binding' | 'type', shadowed: ReadonlySet<string>, parent?: Node): void => {
  if (!node) return;
  const scope = node === owner.body ? undefined : scopeOf(node);
  const inner = scope ? new Set([...shadowed, ...[...scope].filter((name) => names.has(name))]) : shadowed;
  const go = (child: Node | null, childMode = mode) => walk(child, childMode, inner, node);
  const rest = (skip: string[] = [], restMode = mode) => {
    for (const [key, child] of children(node)) if (!skip.includes(key)) go(child, TYPE_KEYS.has(key) || restMode === 'type' ? 'type' : restMode);
  };
  if (mode === 'type') {
    if (node.type !== 'TSTypeQuery') return rest();
    let name = node.exprName;
    while (name.type === 'TSQualifiedName') name = name.left;
    if (name.type === 'Identifier') go(name, 'value');
    return go(node.typeArguments);
  }
  if (TYPE_NODES.has(node.type)) return rest([], 'type');
  switch (node.type) {
    case 'Identifier': {
      if (mode === 'value' && names.has(node.name) && !shadowed.has(node.name)) {
        const isShorthand = parent?.type === 'Property' && parent.shorthand && parent.value === node;
        edits.push({ from: node.start, to: node.start + node.name.length, text: isShorthand ? `${node.name}: ${OBJECT}.${node.name}` : `${OBJECT}.${node.name}` });
      }
      return go(node.typeAnnotation, 'type');
    }
    case 'MemberExpression': go(node.object, 'value'); if (node.computed) go(node.property, 'value'); return;
    case 'Property':
      if (node.computed) go(node.key, 'value');
      return go(node.value);
    case 'MethodDefinition': case 'PropertyDefinition': case 'AccessorProperty': case 'TSAbstractMethodDefinition': case 'TSAbstractPropertyDefinition':
      if (node.computed) go(node.key, 'value');
      return rest(['key'], 'value');
    case 'VariableDeclarator': go(node.id, 'binding'); return go(node.init, 'value');
    case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression':
      for (const one of node.params) go(one, 'binding');
      return rest(['id', 'params'], 'value');
    case 'ClassDeclaration': case 'ClassExpression': return rest(['id'], 'value');
    case 'CatchClause': go(node.param, 'binding'); return go(node.body, 'value');
    case 'LabeledStatement': return go(node.body, 'value');
    case 'BreakStatement': case 'ContinueStatement': return;
    case 'AssignmentPattern': go(node.left); return go(node.right, 'value');
    case 'TSParameterProperty': return go(node.parameter);
    default: return rest();
  }
};
walk(owner.body, 'value', new Set());

// Each declaration, where it is, under its own comment: set, and no longer declared.
for (const { statement, declaration, name } of declarations) {
  if (declaration.init) edits.push({ from: statement.start, to: declaration.init.start, text: `${OBJECT}.${name} = ` });
  else edits.push({ from: statement.start, to: statement.end, text: `${OBJECT}.${name} = undefined;` });
}
// The object itself, before the first of them.
const first = own[0];
const lineOf = (at: number) => text.lastIndexOf('\n', at) + 1;
const indent = text.slice(lineOf(first.start), first.start);
const before = lineOf(commentOver(first.start)?.start ?? first.start);
edits.push({ from: before, to: before, text: `${indent}/** What the heist has now: each field is set where it is first said what it is (#386). */\n${indent}const ${OBJECT} = {} as ${TYPE};\n\n` });

/** The type of one that was not given one, from its value. */
const typeOf = (init: Node | null, name: string): string => {
  const at = (one: Node) => text.slice(one.start, one.end);
  if (init?.type === 'Literal' && ['number', 'boolean', 'string'].includes(typeof init.value)) return typeof init.value;
  if (init?.type === 'NewExpression' && init.typeArguments) return `${at(init.callee)}${at(init.typeArguments)}`;
  if (init?.type === 'CallExpression' && !init.typeArguments && /^[\w.]+$/.test(at(init.callee))) return `ReturnType<typeof ${at(init.callee)}>`;
  throw new Error(`Say what ${name} is, in its let: its type cannot be told from its value.`);
};
const fields = declarations.map(({ declaration, name }) => {
  const annotation = declaration.id.typeAnnotation?.typeAnnotation;
  return `  ${name}: ${annotation ? text.slice(annotation.start, annotation.end) : typeOf(declaration.init, name)};`;
});
const top = commentOver(ownerAt.start)?.start ?? ownerAt.start;
edits.push({ from: top, to: top, text: `/** What a heist has, from one moment to the next: the fields of \`${OBJECT}\` in \`${OWNER}\`, each said of where it is set there; for its parts in other files to be given (#386). */\nexport interface ${TYPE} {\n${fields.join('\n')}\n}\n\n` });

edits.sort((a, b) => b.from - a.from || b.to - a.to);
for (let i = 1; i < edits.length; i++) if (edits[i].to > edits[i - 1].from) throw new Error(`Two changes meet at ${edits[i].from}.`);
let out = text;
for (const { from, to, text: replacement } of edits) out = out.slice(0, from) + replacement + out.slice(to);
writeFileSync(file, out);
console.log(`${file}: ${declarations.length} variables gathered into ${OBJECT}, ${edits.length - declarations.length - 2} uses changed.`);
