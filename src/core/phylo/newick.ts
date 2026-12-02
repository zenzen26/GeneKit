export interface NewickNode {
  name: string;
  length: number | null;
  children: NewickNode[];
}

class Reader {
  pos = 0;

  constructor(readonly text: string) {}

  fail(message: string): never {
    throw new Error(`Newick error at character ${this.pos + 1}: ${message}`);
  }

  skip(): void {
    for (;;) {
      while (this.pos < this.text.length && /\s/.test(this.text[this.pos])) this.pos++;
      if (this.text[this.pos] !== '[') return;
      const end = this.text.indexOf(']', this.pos);
      if (end === -1) this.fail('a comment that starts with "[" is never closed.');
      this.pos = end + 1;
    }
  }

  peek(): string | undefined {
    this.skip();
    return this.text[this.pos];
  }

  label(): string {
    this.skip();
    if (this.text[this.pos] === "'") {
      let name = '';
      this.pos++;
      for (;;) {
        if (this.pos >= this.text.length) this.fail('a quoted name is never closed.');
        const char = this.text[this.pos++];
        if (char === "'") {
          if (this.text[this.pos] !== "'") return name;
          name += "'";
          this.pos++;
        } else {
          name += char;
        }
      }
    }
    const start = this.pos;
    while (this.pos < this.text.length && !/[\s(),:;[]/.test(this.text[this.pos])) this.pos++;
    return this.text.slice(start, this.pos);
  }

  number(): number {
    this.skip();
    const start = this.pos;
    while (this.pos < this.text.length && /[-+0-9.eE]/.test(this.text[this.pos])) this.pos++;
    const value = Number(this.text.slice(start, this.pos));
    if (this.pos === start || !Number.isFinite(value)) {
      this.pos = start;
      this.fail('expected a branch length after ":".');
    }
    return value;
  }

  node(): NewickNode {
    const children: NewickNode[] = [];
    if (this.peek() === '(') {
      this.pos++;
      for (;;) {
        children.push(this.node());
        const next = this.peek();
        if (next === ',') {
          this.pos++;
          continue;
        }
        if (next === ')') {
          this.pos++;
          break;
        }
        this.fail(next === undefined ? 'the tree ends before its parentheses are closed.' : `expected "," or ")" but found "${next}".`);
      }
    }
    const name = this.label();
    let length: number | null = null;
    if (this.peek() === ':') {
      this.pos++;
      length = this.number();
    }
    return { name, length, children };
  }
}

export function parseNewick(text: string): NewickNode {
  const reader = new Reader(text);
  if (reader.peek() === undefined) throw new Error('Enter a tree in Newick format, such as (A:0.1,B:0.2,C:0.3);');
  const root = reader.node();
  if (reader.peek() === ';') reader.pos++;
  if (reader.peek() !== undefined) reader.fail('unexpected text after the end of the tree.');
  return root;
}

export function leaves(node: NewickNode): NewickNode[] {
  return node.children.length === 0 ? [node] : node.children.flatMap(leaves);
}

export function internalCount(node: NewickNode): number {
  return node.children.length === 0 ? 0 : 1 + node.children.reduce((sum, child) => sum + internalCount(child), 0);
}

export function missingLengths(node: NewickNode, isRoot = true): number {
  const own = !isRoot && node.length === null ? 1 : 0;
  return own + node.children.reduce((sum, child) => sum + missingLengths(child, false), 0);
}

export function totalLength(node: NewickNode): number {
  return (node.length ?? 0) + node.children.reduce((sum, child) => sum + totalLength(child), 0);
}

export function leafDistances(root: NewickNode): { names: string[]; values: number[][] } {
  const chains: { id: number; depth: number }[][] = [];
  const names: string[] = [];
  const depthOf = new Map<number, number>();
  let counter = 0;

  const visit = (node: NewickNode, chain: { id: number; depth: number }[], depth: number) => {
    const id = counter++;
    depthOf.set(id, depth);
    const here = [...chain, { id, depth }];
    if (node.children.length === 0) {
      names.push(node.name);
      chains.push(here);
      return;
    }
    for (const child of node.children) visit(child, here, depth + (child.length ?? 0));
  };
  visit(root, [], 0);

  const values = chains.map((a) =>
    chains.map((b) => {
      if (a === b) return 0;
      let shared = 0;
      while (shared < a.length && shared < b.length && a[shared].id === b[shared].id) shared++;
      return a[a.length - 1].depth + b[b.length - 1].depth - 2 * depthOf.get(a[shared - 1].id)!;
    }),
  );
  return { names, values };
}

function formatName(name: string): string {
  return /[\s(),:;'[\]]/.test(name) ? `'${name.replaceAll("'", "''")}'` : name;
}

export function toNewick(node: NewickNode, decimals = 6): string {
  const write = (current: NewickNode): string => {
    const inner = current.children.length ? `(${current.children.map(write).join(',')})` : '';
    const length = current.length === null ? '' : `:${Number(current.length.toFixed(decimals))}`;
    return `${inner}${formatName(current.name)}${length}`;
  };
  return `${write(node)};`;
}
