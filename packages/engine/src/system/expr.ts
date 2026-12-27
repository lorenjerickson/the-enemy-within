/**
 * The bundle's expression language, parsed and run without `new Function`, so a bundle from another server can't run
 * code. It is JavaScript expression syntax, cut down, plus `and`, `or`, `not` and `none`:
 *
 * - literals: numbers, 'strings', "strings", true, false, none (null), Infinity; lists `[a, ...b]`; objects `{k: v, ...o}`;
 * - names, `a.b`, `a?.b`, `a[i]`, calls `f(a, ...b)`, arrow functions `x => …` and `(a, b) => …`;
 * - `not` `!` `-` `+`, `* / %`, `+ -`, `< <= > >= in`, `== != === !==`, `and &&`, `or ||`, `??`, `?:`.
 *
 * There are no assignments, loops, `new`, `this`, templates or regular expressions. A name is looked up only in the
 * scope the host gives (the system's formulas, the declared platform functions, a rule's inputs and lets): `globalThis`,
 * `process` and the rest are unknown names, which the loader reports before anything runs (`freeNames`). Properties are
 * read only when the object owns them, or from a short list of list and string methods; `constructor`, `prototype` and
 * `__proto__` are refused when parsing. `in` asks whether a list or string holds a value, or an object has a key.
 */

import { same, tidy } from "../numbers.ts";

export type Node =
  | { t: "lit"; v: unknown }
  | { t: "name"; n: string }
  | { t: "list"; items: Item[] }
  | { t: "obj"; props: ({ k: string; v: Node } | { spread: Node })[] }
  | { t: "get"; o: Node; k: string; opt: boolean }
  | { t: "index"; o: Node; i: Node; opt: boolean }
  | { t: "call"; f: Node; args: Item[]; opt: boolean }
  | { t: "arrow"; params: string[]; body: Node }
  | { t: "unary"; op: string; a: Node }
  | { t: "bin"; op: string; a: Node; b: Node }
  | { t: "cond"; c: Node; a: Node; b: Node };
type Item = Node | { spread: Node };

export class ExprError extends Error {}

const BANNED = new Set(["constructor", "prototype", "__proto__", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"]);
const WORDS: Record<string, Node> = { true: { t: "lit", v: true }, false: { t: "lit", v: false }, none: { t: "lit", v: null }, null: { t: "lit", v: null }, Infinity: { t: "lit", v: Infinity } };
const RESERVED = new Set(["new", "this", "function", "class", "delete", "typeof", "void", "instanceof", "await", "yield", "import", "export", "var", "let", "const", "return", "if", "else", "for", "while", "do", "with", "throw", "try", "catch", "super", "undefined"]);
const PUNCT = ["...", "===", "!==", "?.", "??", "=>", "==", "!=", "<=", ">=", "&&", "||", "(", ")", "[", "]", "{", "}", ",", ":", ".", "?", "+", "-", "*", "/", "%", "<", ">", "!"];

type Tok = { k: "num" | "str" | "id" | "p"; v: string; at: number };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i))!;
      out.push({ k: "num", v: m[0], at: i }); i += m[0].length; continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") { const n = src[j + 1]; s += n === "n" ? "\n" : n === "t" ? "\t" : n; j += 2; } else s += src[j++];
      }
      if (j >= src.length) throw new ExprError(`unclosed string at ${i}`);
      out.push({ k: "str", v: s, at: i }); i = j + 1; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i))!;
      out.push({ k: "id", v: m[0], at: i }); i += m[0].length; continue;
    }
    const p = PUNCT.find((p) => src.startsWith(p, i));
    if (!p) throw new ExprError(`unexpected "${c}" at ${i}`);
    // `?.` followed by a digit is `?` then a number (a ? .5 : 1)
    if (p === "?." && /[0-9]/.test(src[i + 2] ?? "")) { out.push({ k: "p", v: "?", at: i }); i++; continue; }
    out.push({ k: "p", v: p, at: i }); i += p.length;
  }
  return out;
}

/** Parses one expression; throws ExprError on anything outside the language. */
export function parse(src: string): Node {
  const toks = tokenize(src);
  let pos = 0;
  const peek = (o = 0) => toks[pos + o];
  const is = (v: string, o = 0) => { const t = peek(o); return !!t && (t.k === "p" || t.k === "id") && t.v === v; };
  const fail = (what: string): never => { const t = peek(); throw new ExprError(`${what} at ${t ? `"${t.v}" (${t.at})` : "the end"}`); };
  const eat = (v: string) => { if (!is(v)) fail(`expected "${v}"`); pos++; };
  const ident = () => { const t = peek(); if (!t || t.k !== "id" || t.v in WORDS || RESERVED.has(t.v) || isWordOp(t.v)) fail("expected a name"); pos++; return t!.v; };
  const isWordOp = (v: string) => v === "and" || v === "or" || v === "not" || v === "in";
  const prop = (k: string) => { if (BANNED.has(k)) throw new ExprError(`property "${k}" is not allowed`); return k; };

  // An arrow function starts here: `x =>` or `(` names `) =>`.
  const arrowAhead = () => {
    if (peek()?.k === "id" && is("=>", 1)) return true;
    if (!is("(")) return false;
    let j = 1;
    if (is(")", j)) return is("=>", j + 1);
    for (;;) {
      if (peek(j)?.k !== "id") return false;
      j++;
      if (is(")", j)) return is("=>", j + 1);
      if (!is(",", j)) return false;
      j++;
    }
  };

  const expr = (): Node => {
    if (arrowAhead()) {
      const params: string[] = [];
      if (is("(")) { eat("("); while (!is(")")) { params.push(ident()); if (!is(")")) eat(","); } eat(")"); } else params.push(ident());
      eat("=>");
      return { t: "arrow", params, body: expr() };
    }
    return cond();
  };
  const cond = (): Node => {
    const c = nullish();
    if (!is("?")) return c;
    pos++; const a = expr(); eat(":"); const b = expr();
    return { t: "cond", c, a, b };
  };
  const binary = (ops: string[], next: () => Node, alias: Record<string, string> = {}) => (): Node => {
    let a = next();
    for (;;) {
      const t = peek();
      if (!t || !ops.includes(t.v) || t.k === "str" || t.k === "num") return a;
      pos++;
      a = { t: "bin", op: alias[t.v] ?? t.v, a, b: next() };
    }
  };
  const unary = (): Node => {
    if (is("!") || is("not") || is("-") || is("+")) { const op = peek()!.v === "not" ? "!" : peek()!.v; pos++; return { t: "unary", op, a: unary() }; }
    return postfix();
  };
  const mul = binary(["*", "/", "%"], unary);
  const add = binary(["+", "-"], mul);
  const rel = binary(["<", "<=", ">", ">=", "in"], add);
  const eq = binary(["===", "!==", "==", "!="], rel);
  const and = binary(["&&", "and"], eq, { and: "&&" });
  const or = binary(["||", "or"], and, { or: "||" });
  const nullish = binary(["??"], or);

  const items = (close: string): Item[] => {
    const out: Item[] = [];
    while (!is(close)) {
      if (is("...")) { pos++; out.push({ spread: expr() }); } else out.push(expr());
      if (!is(close)) eat(",");
    }
    eat(close);
    return out;
  };
  const postfix = (): Node => {
    let n = primary();
    for (;;) {
      if (is(".")) { pos++; n = { t: "get", o: n, k: prop(name()), opt: false }; continue; }
      if (is("?.")) {
        pos++;
        if (is("(")) { pos++; n = { t: "call", f: n, args: items(")"), opt: true }; continue; }
        if (is("[")) { pos++; const i = expr(); eat("]"); n = { t: "index", o: n, i, opt: true }; continue; }
        n = { t: "get", o: n, k: prop(name()), opt: true }; continue;
      }
      if (is("[")) { pos++; const i = expr(); eat("]"); n = { t: "index", o: n, i, opt: false }; continue; }
      if (is("(")) { pos++; n = { t: "call", f: n, args: items(")"), opt: false }; continue; }
      return n;
    }
  };
  // A property name after a dot may be any word, `in` or `none` included.
  const name = () => { const t = peek(); if (!t || t.k !== "id") fail("expected a property name"); pos++; return t!.v; };
  const primary = (): Node => {
    const t = peek();
    if (!t) return fail("expected a value");
    if (t.k === "num") { pos++; return { t: "lit", v: Number(t.v) }; }
    if (t.k === "str") { pos++; return { t: "lit", v: t.v }; }
    if (t.k === "id") {
      if (t.v in WORDS) { pos++; return WORDS[t.v]; }
      return { t: "name", n: ident() };
    }
    if (is("(")) { pos++; const e = expr(); eat(")"); return e; }
    if (is("[")) { pos++; return { t: "list", items: items("]") }; }
    if (is("{")) {
      pos++;
      const props: ({ k: string; v: Node } | { spread: Node })[] = [];
      while (!is("}")) {
        if (is("...")) { pos++; props.push({ spread: expr() }); }
        else {
          const k = peek();
          if (!k || (k.k !== "id" && k.k !== "str" && k.k !== "num")) fail("expected a key");
          pos++;
          const key = prop(k!.k === "num" ? String(Number(k!.v)) : k!.v);
          if (is(":")) { pos++; props.push({ k: key, v: expr() }); }
          else if (k!.k === "id") props.push({ k: key, v: { t: "name", n: key } }); // shorthand {a}
          else fail('expected ":"');
        }
        if (!is("}")) eat(",");
      }
      eat("}");
      return { t: "obj", props };
    }
    return fail("expected a value");
  };

  const n = expr();
  if (pos < toks.length) fail("unexpected");
  return n;
}

/** The names an expression looks up in its scope (arrow parameters are its own, so not counted). */
export function freeNames(n: Node, bound: ReadonlySet<string> = new Set(), out = new Set<string>()): Set<string> {
  const go = (x: Node | { spread: Node }) => ("spread" in x ? freeNames(x.spread, bound, out) : freeNames(x, bound, out));
  switch (n.t) {
    case "lit": break;
    case "name": if (!bound.has(n.n)) out.add(n.n); break;
    case "list": n.items.forEach(go); break;
    case "obj": for (const p of n.props) go("spread" in p ? p : p.v); break;
    case "get": go(n.o); break;
    case "index": go(n.o); go(n.i); break;
    case "call": go(n.f); n.args.forEach(go); break;
    case "arrow": freeNames(n.body, new Set([...bound, ...n.params]), out); break;
    case "unary": go(n.a); break;
    case "bin": go(n.a); go(n.b); break;
    case "cond": go(n.c); go(n.a); go(n.b); break;
  }
  return out;
}

/** Looks a name up; throws on an unknown one. */
export type Lookup = (name: string) => unknown;

const LIST_METHODS = new Set(["map", "filter", "some", "every", "find", "findIndex", "includes", "indexOf", "reduce", "flat", "flatMap", "concat", "slice", "join", "at"]);
const STRING_METHODS = new Set(["startsWith", "endsWith", "includes", "indexOf", "slice", "split", "toLowerCase", "toUpperCase", "trim", "replace", "at"]);
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** What can be asked of a list that isn't there: it's an empty one. */
const EMPTY = new Set<string | number>(["length", "some", "every", "filter", "find"]);

function read(o: unknown, k: string | number): unknown {
  if (o == null && EMPTY.has(k)) return read([], k);
  if (o == null) throw new ExprError(`can't read "${k}" of ${o === null ? "none" : "nothing"}`);
  if (typeof k === "string" && BANNED.has(k)) throw new ExprError(`property "${k}" is not allowed`);
  if (Array.isArray(o)) {
    if (k === "length") return o.length;
    if (typeof k === "number" || /^\d+$/.test(k)) return o[Number(k)];
    if (LIST_METHODS.has(k)) return (o as any)[k].bind(o);
    return undefined;
  }
  if (typeof o === "string") {
    if (k === "length") return o.length;
    if (typeof k === "number" || /^\d+$/.test(k)) return o[Number(k)];
    if (STRING_METHODS.has(k)) return (o as any)[k].bind(o);
    return undefined;
  }
  if (typeof o === "object" || typeof o === "function") return own(o, String(k)) ? (o as any)[k] : undefined;
  return undefined;
}

const spreadOf = (v: unknown): unknown[] => {
  if (v == null) return [];
  if (!Array.isArray(v)) throw new ExprError("can only spread a list");
  return v;
};

export function evaluate(n: Node, look: Lookup): unknown {
  const ev = (x: Node) => evaluate(x, look);
  const list = (xs: Item[]) => xs.flatMap((x) => ("spread" in x ? spreadOf(ev(x.spread)) : [ev(x)]));
  switch (n.t) {
    case "lit": return n.v;
    case "name": return look(n.n);
    case "list": return list(n.items);
    case "obj": {
      const o: Record<string, unknown> = {};
      for (const p of n.props) {
        if ("spread" in p) { const s = ev(p.spread); if (s != null) for (const k of Object.keys(s as object)) if (!BANNED.has(k)) o[k] = (s as any)[k]; }
        else Object.defineProperty(o, p.k, { value: ev(p.v), enumerable: true, writable: true, configurable: true });
      }
      return o;
    }
    case "get": { const o = ev(n.o); return n.opt && o == null ? undefined : read(o, n.k); }
    case "index": {
      // Nothing to look in, or nothing to look for, finds nothing: the same as no entry.
      const o = ev(n.o); if (o == null) return undefined;
      const i = ev(n.i); if (i == null) return undefined;
      if (typeof i !== "string" && typeof i !== "number") throw new ExprError("an index must be a number or a word");
      return read(o, i);
    }
    case "call": {
      const f = ev(n.f);
      if (n.opt && f == null) return undefined;
      if (typeof f !== "function") throw new ExprError(`${n.f.t === "name" ? n.f.n : n.f.t === "get" ? n.f.k : "that"} is not a function`);
      return f(...list(n.args));
    }
    case "arrow": {
      const { params, body } = n;
      return (...args: unknown[]) => evaluate(body, (k) => { const i = params.indexOf(k); return i >= 0 ? args[i] : look(k); });
    }
    case "unary": {
      const a = ev(n.a);
      return n.op === "!" ? !a : n.op === "-" ? -(a as number) : +(a as number);
    }
    case "bin": {
      if (n.op === "&&") { const a = ev(n.a); return a ? ev(n.b) : a; }
      if (n.op === "||") { const a = ev(n.a); return a ? a : ev(n.b); }
      if (n.op === "??") { const a = ev(n.a); return a ?? ev(n.b); }
      const a = ev(n.a) as any, b = ev(n.b) as any;
      switch (n.op) {
        case "+": return a + b; case "-": return a - b; case "*": return a * b; case "/": return tidy(Number(b)) === 0 ? null : a / b; // by nothing, there is no answer
        case "%": return a % b;
        case "<": return a < b; case "<=": return a <= b; case ">": return a > b; case ">=": return a >= b;
        case "==": return same(a, b); case "!=": return !same(a, b); case "===": return a === b; case "!==": return a !== b;
        case "in":
          if (Array.isArray(b) || typeof b === "string") return b.includes(a);
          if (b && typeof b === "object") return own(b, String(a));
          return false;
      }
      throw new ExprError(`unknown operator ${n.op}`);
    }
    case "cond": return ev(n.c) ? ev(n.a) : ev(n.b);
  }
}

/** Parses once (cached) and returns a function over a lookup. */
const cache = new Map<string, Node>();
export function compile(src: string): (look: Lookup) => unknown {
  let n = cache.get(src);
  if (!n) { n = parse(src); cache.set(src, n); }
  const node = n;
  return (look) => evaluate(node, look);
}
