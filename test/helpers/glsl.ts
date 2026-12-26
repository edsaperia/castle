// Reads a little GLSL and works it out, so that a test can check what a shader does and not a copy of its sums. It knows
// functions, numbers, vectors, pictures and a plain `if (a > b)`. Anything else, such as a loop, is refused with an error.

export type Value = number | number[];
/** A picture is a function from a place on it to a colour. */
export type Picture = (place: number[]) => number[];
type Scope = Map<string, Value | Picture>;
type Work = (scope: Scope) => Value;
type Own = { parameters: string[]; body: Work };

/** A sum on numbers, done for each part of vectors. */
const each = (f: (...x: number[]) => number) => (...args: Value[]): Value => {
  const long = args.find((arg): arg is number[] => Array.isArray(arg));
  return long ? long.map((_, i) => f(...args.map((arg) => (Array.isArray(arg) ? arg[i] : arg)))) : f(...(args as number[]));
};
const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);

const SUMS: Record<string, (a: Value, b: Value) => Value> = {
  '+': each((a, b) => a + b), '-': each((a, b) => a - b), '*': each((a, b) => a * b), '/': each((a, b) => a / b),
};
const BUILT_IN = new Map<string, (...args: Value[]) => Value>(Object.entries({
  abs: each(Math.abs), floor: each(Math.floor), fract: each((x) => x - Math.floor(x)), exp: each(Math.exp), sin: each(Math.sin), max: each(Math.max), min: each(Math.min),
  mix: each((a, b, t) => a + (b - a) * t),
  smoothstep: each((from, to, x) => { const t = Math.min(Math.max((x - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); }),
  dot: (a, b) => dot(a as number[], b as number[]),
  normalize: (a) => (a as number[]).map((x) => x / Math.hypot(...(a as number[]))),
  length: (a) => Math.hypot(...(a as number[])),
  // The land's own fine noise, which this can't read: always at its middle.
  grain: () => 0.5,
  ...Object.fromEntries([2, 3, 4].map((size) => [`vec${size}`, (...args: Value[]) => {
    const parts = args.flat();
    return parts.length === 1 ? Array(size).fill(parts[0]) as number[] : parts.slice(0, size);
  }])),
}));

class Reader {
  private readonly tokens: string[];
  private at = 0;

  /** `pixel` is how far one pixel goes across a picture, or up it: the only slopes there are. */
  constructor(source: string, private readonly own: Map<string, Own>, private readonly pixel = 0) {
    this.tokens = source.replace(/\/\/.*$/gm, '').match(/[A-Za-z_]\w*|\d+\.?\d*|\.\d+|[-+*/]=|\S/g) ?? [];
  }
  private get next() { return this.tokens[this.at]; }
  get isDone() { return this.at >= this.tokens.length; }
  private take(...wanted: string[]): string {
    const token = this.tokens[this.at++];
    if (token === undefined || (wanted.length && !wanted.includes(token))) {
      throw new Error(`Shader: found ${token} where ${wanted.join(' or ') || 'more'} should be, after "${this.tokens.slice(Math.max(0, this.at - 9), this.at - 1).join(' ')}"`);
    }
    return token;
  }
  private type() { return this.take('float', 'vec2', 'vec3', 'vec4'); }
  private get isType() { return /^(float|vec[234])$/.test(this.next); }

  private parts(): number[] {
    const letters = [...this.take()];
    const names = ['xyzw', 'rgba'].find((set) => letters.every((letter) => set.includes(letter)));
    if (!names) throw new Error(`Shader: unknown part .${letters.join('')}`);
    return letters.map((letter) => names.indexOf(letter));
  }

  private call(name: string): Work {
    this.take('(');
    if (name === 'texture2D' || name === 'textureGrad') {
      const picture = this.take();
      this.take(',');
      const [place] = this.rest();
      return (scope) => (scope.get(picture) as Picture)(place(scope) as number[]);
    }
    const args = this.rest();
    if (name === 'dFdx') return () => [this.pixel, 0];
    if (name === 'dFdy') return () => [0, this.pixel];
    // Of one number, which goes along with one side of the picture.
    if (name === 'fwidth') return () => this.pixel;
    const [own, builtIn] = [this.own.get(name), BUILT_IN.get(name)];
    if (own) return (scope) => own.body(new Map([...scope, ...own.parameters.map((parameter, i) => [parameter, args[i](scope)] as const)]));
    if (!builtIn) throw new Error(`Shader: unknown function ${name}`);
    return (scope) => builtIn(...args.map((arg) => arg(scope)));
  }
  /** What is left of a list in brackets. */
  private rest(): Work[] {
    const list = [this.sum()];
    while (this.take(',', ')') === ',') list.push(this.sum());
    return list;
  }

  private single(): Work {
    const token = this.take();
    if (token === '-') { const what = this.single(); return (scope) => SUMS['*'](what(scope), -1); }
    let work: Work;
    if (token === '(') { work = this.sum(); this.take(')'); }
    else if (/[\d.]/.test(token[0])) { const number = Number(token); work = () => number; }
    else if (this.next === '(') work = this.call(token);
    else work = (scope) => {
      const value = scope.get(token);
      if (value === undefined || typeof value === 'function') throw new Error(`Shader: unknown name ${token}`);
      return value;
    };
    while (this.next === '.') {
      this.take('.');
      const [whole, parts] = [work, this.parts()];
      work = (scope) => { const value = whole(scope) as number[]; return parts.length === 1 ? value[parts[0]] : parts.map((k) => value[k]); };
    }
    return work;
  }
  private chain(part: () => Work, signs: readonly string[]): Work {
    let work = part();
    while (signs.includes(this.next)) {
      const [sum, left, right] = [SUMS[this.take()], work, part()];
      work = (scope) => sum(left(scope), right(scope));
    }
    return work;
  }
  private sum(): Work { return this.chain(() => this.chain(() => this.single(), ['*', '/']), ['+', '-']); }

  /** Statements up to a closing brace or the end. */
  statements(): Work {
    const steps: ((scope: Scope) => Value | undefined)[] = [];
    while (!this.isDone && this.next !== '}') {
      if (this.next === 'return') { this.take(); steps.push(this.sum()); this.take(';'); continue; }
      if (this.next === 'if') {
        this.take();
        this.take('(');
        const left = this.sum();
        this.take('>');
        const right = this.sum();
        this.take(')');
        this.take('{');
        const inside = this.statements();
        this.take('}');
        // Names made inside stay known after it. No shader here uses one name for two things.
        steps.push((scope) => { if ((left(scope) as number) > (right(scope) as number)) inside(scope); return undefined; });
        continue;
      }
      const isNew = this.isType;
      if (isNew) this.type();
      const name = this.take();
      let parts: number[] | undefined;
      if (this.next === '.') { this.take('.'); parts = this.parts(); }
      const sign = this.take('=', '+=', '-=', '*=', '/=');
      const value = this.sum();
      this.take(';');
      steps.push((scope) => {
        const old = scope.get(name) as Value | undefined;
        if (!isNew && old === undefined) throw new Error(`Shader: unknown name ${name}`);
        const before = parts ? parts.map((k) => (old as number[])[k]) : old!;
        const now = sign === '=' ? value(scope) : SUMS[sign[0]](before, value(scope));
        if (parts) {
          const changed = [...(old as number[])];
          parts.forEach((k, i) => { changed[k] = Array.isArray(now) ? now[i] : now; });
          scope.set(name, changed);
        } else scope.set(name, now);
        return undefined;
      });
    }
    return (scope) => {
      for (const step of steps) { const result = step(scope); if (result !== undefined) return result; }
      return 0;
    };
  }

  functions(): void {
    while (!this.isDone) {
      this.type();
      const name = this.take();
      const parameters: string[] = [];
      this.take('(');
      do { this.type(); parameters.push(this.take()); } while (this.take(',', ')') === ',');
      this.take('{');
      this.own.set(name, { parameters, body: this.statements() });
      this.take('}');
    }
  }
}

/** Works out `statements`, which may call what `functions` defines, and gives what `result` is then. */
export function runGlsl(functions: string, statements: string, result: string, pixel = 0): (values: Iterable<readonly [string, Value | Picture]>) => Value {
  const own = new Map<string, Own>();
  new Reader(functions, own, pixel).functions();
  const work = new Reader(statements, own, pixel).statements();
  return (values) => {
    const scope: Scope = new Map(values);
    work(scope);
    return scope.get(result) as Value;
  };
}
