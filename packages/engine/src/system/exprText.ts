/** An expression written back from its parsed form: parsing what this writes gives the same expression again. */
import type { Node } from "./expr.ts";

type Item = Node | { spread: Node };
const OPS: Record<string, string> = { "&&": "and", "||": "or" };
const SOLID = new Set(["name", "get", "index", "call", "list"]);

function literal(v: unknown): string {
  if (typeof v === "string") return `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n").replace(/\t/g, "\\t")}'`;
  return v === null ? "none" : String(v);
}

export function exprText(n: Node): string {
  const solid = (x: Node) => (SOLID.has(x.t) || (x.t === "lit" && typeof x.v !== "number") ? exprText(x) : `(${exprText(x)})`);
  // Comparisons and plain numbers read without brackets inside and/or and comparisons.
  const part = (x: Node) => (x.t === "lit" ? exprText(x) : solid(x));
  const item = (x: Item) => ("spread" in x ? `...${solid(x.spread)}` : exprText(x));
  switch (n.t) {
    case "lit": return literal(n.v);
    case "name": return n.n;
    case "list": return `[${n.items.map(item).join(", ")}]`;
    case "obj": return `({${n.props.map((p) => ("spread" in p ? `...${solid(p.spread)}` : `${/^[A-Za-z_$][\w$]*$/.test(p.k) ? p.k : literal(p.k)}: ${exprText(p.v)}`)).join(", ")}})`;
    case "get": return `${solid(n.o)}${n.opt ? "?." : "."}${n.k}`;
    case "index": return `${solid(n.o)}${n.opt ? "?." : ""}[${exprText(n.i)}]`;
    case "call": return `${solid(n.f)}${n.opt ? "?." : ""}(${n.args.map(item).join(", ")})`;
    case "arrow": return `${n.params.length === 1 ? n.params[0] : `(${n.params.join(", ")})`} => ${solid(n.body)}`;
    case "unary": return n.op === "!" ? `not ${solid(n.a)}` : `${n.op}${solid(n.a)}`;
    case "bin": return `${part(n.a)} ${OPS[n.op] ?? n.op} ${part(n.b)}`;
    case "cond": return `${solid(n.c)} ? ${solid(n.a)} : ${solid(n.b)}`;
  }
}
