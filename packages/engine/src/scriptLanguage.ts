/**
 * The game's script language (the frozen app's, legacy/apps/web/lib/script.ts): its tokenizer and parser, moved here
 * as they are so the scripts library (F2f) can check a script without running it. The interpreter moves with play
 * (F3/F4). Also: the names a script runs with run('…'), and a script's line for its card. Pure.
 */

export class ScriptError extends Error {}

/** null if the script parses; otherwise what's wrong, as "Line 3: …". Nothing in it runs. */
export function checkScript(source: string): string | null {
  try {
    parse(source);
    return null;
  } catch (e) {
    if (e instanceof ScriptError) return e.message;
    throw e;
  }
}

const RUN = /\brun\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\s*\)/g;

/** The library scripts a script runs, by name, in order, each once. */
export function runsOf(source: string): string[] {
  const names = [...source.matchAll(RUN)].map((m) => m[1]!.slice(1, -1).replace(/\\(.)/g, "$1"));
  return [...new Set(names)];
}

/** "Runs: Open the vault, Sound the alarm (not in the library)." or "Runs no other script." */
export function scriptLine(runs: string[], missing: string[]): string {
  if (!runs.length) return "Runs no other script.";
  const gone = new Set(missing.map((m) => m.toLowerCase()));
  return `Runs: ${runs.map((r) => (gone.has(r.toLowerCase()) ? `${r} (not in the library)` : r)).join(", ")}.`;
}

// ---------- Tokens ----------

type Tok = { t: "num" | "str" | "id" | "op" | "nl" | "indent" | "dedent" | "eof"; v: string; line: number };

export const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_]\w*)|(\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||\+\+|--|[-+*/%<>=!?:.,()[\]]))/y;

function tokenize(source: string): Tok[] {
  const toks: Tok[] = [];
  const indents = [0];
  source.split("\n").forEach((raw, i) => {
    const line = i + 1;
    const text = raw.replace(/\t/g, "    ").replace(/\s*(#|\/\/).*$/, "");
    if (!text.trim()) return;
    const indent = text.length - text.trimStart().length;
    if (indent > indents[indents.length - 1]) {
      indents.push(indent);
      toks.push({ t: "indent", v: "", line });
    }
    while (indent < indents[indents.length - 1]) {
      indents.pop();
      toks.push({ t: "dedent", v: "", line });
    }
    if (indent !== indents[indents.length - 1]) throw new ScriptError(`Line ${line}: indentation doesn't match any outer line`);
    TOKEN.lastIndex = indent;
    while (TOKEN.lastIndex < text.trimEnd().length) {
      const at = TOKEN.lastIndex;
      const m = TOKEN.exec(text);
      if (!m) throw new ScriptError(`Line ${line}: unexpected "${text.slice(at).trim()[0]}"`);
      if (m[1]) toks.push({ t: "num", v: m[1], line });
      else if (m[2]) toks.push({ t: "str", v: m[2].slice(1, -1).replace(/\\(.)/g, "$1"), line });
      else if (m[3]) toks.push({ t: "id", v: m[3], line });
      else toks.push({ t: "op", v: m[4], line });
    }
    toks.push({ t: "nl", v: "", line });
  });
  for (let i = 1; i < indents.length; i++) toks.push({ t: "dedent", v: "", line: 0 });
  toks.push({ t: "eof", v: "", line: 0 });
  return toks;
}

// ---------- Syntax tree ----------

type Expr =
  | { k: "lit"; v: unknown }
  | { k: "id"; name: string }
  | { k: "mem"; obj: Expr; key: string }
  | { k: "idx"; obj: Expr; index: Expr }
  | { k: "call"; callee: Expr; args: Expr[] }
  | { k: "un"; op: string; e: Expr }
  | { k: "bin"; op: string; a: Expr; b: Expr }
  | { k: "tern"; c: Expr; a: Expr; b?: Expr };

type Stmt = { line: number } & (
  | { k: "expr"; e: Expr }
  | { k: "assign"; target: Expr; op: string; value?: Expr }
  | { k: "with"; e: Expr; as?: string; body: Stmt[] }
  | { k: "if"; c: Expr; then: Stmt[]; else?: Stmt[] }
  | { k: "on"; c: Expr; then: Stmt[] } // ON cond DO …
);

const ASSIGN_OPS = ["=", "+=", "-=", "*=", "/=", "++", "--"];
const kw = (tok: Tok, word: string) => tok.t === "id" && tok.v.toLowerCase() === word;

function parse(source: string): Stmt[] {
  const toks = tokenize(source);
  let p = 0;
  const peek = (o = 0) => toks[p + o];
  const next = () => toks[p++];
  const fail = (msg: string): never => {
    throw new ScriptError(`Line ${peek().line || toks[p - 1]?.line}: ${msg}`);
  };
  const isOp = (v: string) => peek().t === "op" && peek().v === v;
  const eatOp = (v: string) => (isOp(v) ? (p++, true) : false);
  const expectOp = (v: string) => eatOp(v) || fail(`expected "${v}"`);
  const eatKw = (w: string) => (kw(peek(), w) ? (p++, true) : false);
  /** Inside an IF or ON condition, where "=" can only mean "is equal to". */
  let inCondition = false;
  const condition = () => {
    inCondition = true;
    try {
      return expr();
    } finally {
      inCondition = false;
    }
  };

  function block(): Stmt[] {
    if (peek().t !== "indent") fail("expected an indented block");
    p++;
    const body: Stmt[] = [];
    while (peek().t !== "dedent" && peek().t !== "eof") body.push(statement());
    p++;
    return body;
  }

  /** The body of THEN or ELSE: the rest of the line, or an indented block below it. */
  function branch(): Stmt[] {
    if (peek().t === "nl") {
      p++;
      return block();
    }
    return [statement()];
  }

  function statement(): Stmt {
    const line = peek().line;
    if (eatKw("with")) {
      const e = expr();
      let as: string | undefined;
      if (eatKw("as")) as = peek().t === "id" ? next().v : fail("expected a name after AS");
      if (peek().t !== "nl") fail("expected the end of the line after WITH");
      p++;
      if (peek().t !== "indent") throw new ScriptError(`Line ${line}: WITH needs an indented block below it`);
      return { k: "with", e, as, body: block(), line };
    }
    // ON cond DO …: unless "on" is a name being used (on = false inside WITH light, or on.x).
    const isOn = kw(peek(), "on") && !(peek(1).t === "op" && [".", "[", "(", ...ASSIGN_OPS].includes(peek(1).v));
    if (isOn || eatKw("if")) {
      if (isOn) p++;
      const c = condition();
      // IF … THEN, ON … DO. It may follow on the same line, or start an indented line below.
      const opener = (t: Tok) => kw(t, isOn ? "do" : "then");
      let indented = false;
      if (peek().t === "nl" && toks[p + 1]?.t === "indent" && opener(toks[p + 2])) {
        p += 2;
        indented = true;
      }
      if (!eatKw(isOn ? "do" : "then")) fail(isOn ? "expected DO (ON … DO)" : "expected THEN");
      const then = branch();
      let otherwise: Stmt[] | undefined;
      if (kw(peek(), "else") && isOn) fail("ON has no ELSE");
      if (eatKw("else")) otherwise = branch();
      if (indented) {
        if (peek().t !== "dedent") fail(`expected the end of the ${isOn ? "ON" : "IF"} block`);
        p++;
      }
      return isOn ? { k: "on", c, then, line } : { k: "if", c, then, else: otherwise, line };
    }
    const e = expr();
    let s: Stmt = { k: "expr", e, line };
    if (peek().t === "op" && ASSIGN_OPS.includes(peek().v)) {
      const op = next().v;
      if (e.k !== "mem" && e.k !== "idx" && e.k !== "id") fail("can only assign to a property, like player.health");
      s = { k: "assign", target: e, op, value: op === "++" || op === "--" ? undefined : expr(), line };
    }
    // A statement ends at the end of its line, or at ELSE in "IF x THEN a ELSE b".
    if (peek().t === "nl") p++;
    else if (!kw(peek(), "else")) fail(`unexpected "${peek().v}"`);
    return s;
  }

  function expr(): Expr {
    const c = or();
    if (!eatOp("?")) return c;
    const a = or();
    return { k: "tern", c, a, b: eatOp(":") ? or() : undefined };
  }
  function or(): Expr {
    let a = and();
    while (eatOp("||") || eatKw("or")) a = { k: "bin", op: "or", a, b: and() };
    return a;
  }
  function and(): Expr {
    let a = not();
    while (eatOp("&&") || eatKw("and")) a = { k: "bin", op: "and", a, b: not() };
    return a;
  }
  function not(): Expr {
    return eatOp("!") || eatKw("not") ? { k: "un", op: "not", e: not() } : compare();
  }
  function compare(): Expr {
    let a = sum();
    // eslint-disable-next-line no-constant-condition
    for (;;) {
      if (peek().t === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(peek().v)) a = { k: "bin", op: next().v, a, b: sum() };
      else if (inCondition && isOp("=")) (p++, (a = { k: "bin", op: "==", a, b: sum() }));
      else return a;
    }
    return a;
  }
  function sum(): Expr {
    let a = product();
    while (isOp("+") || isOp("-")) a = { k: "bin", op: next().v, a, b: product() };
    return a;
  }
  function product(): Expr {
    let a = unary();
    while (isOp("*") || isOp("/") || isOp("%")) a = { k: "bin", op: next().v, a, b: unary() };
    return a;
  }
  function unary(): Expr {
    return eatOp("-") ? { k: "un", op: "-", e: unary() } : postfix();
  }
  function postfix(): Expr {
    let e = primary();
    for (;;) {
      if (eatOp(".")) e = { k: "mem", obj: e, key: peek().t === "id" ? next().v : fail("expected a name after .") };
      else if (eatOp("[")) {
        e = { k: "idx", obj: e, index: expr() };
        expectOp("]");
      } else if (eatOp("(")) {
        const args: Expr[] = [];
        if (!isOp(")")) do args.push(expr()); while (eatOp(","));
        expectOp(")");
        e = { k: "call", callee: e, args };
      } else return e;
    }
  }
  function primary(): Expr {
    const t = next();
    if (t.t === "num") return { k: "lit", v: Number(t.v) };
    if (t.t === "str") return { k: "lit", v: t.v };
    if (t.t === "id") {
      const w = t.v.toLowerCase();
      if (w === "true" || w === "false") return { k: "lit", v: w === "true" };
      if (w === "null") return { k: "lit", v: null };
      return { k: "id", name: t.v };
    }
    if (t.t === "op" && t.v === "(") {
      const e = expr();
      expectOp(")");
      return e;
    }
    p--;
    return fail(t.t === "nl" || t.t === "eof" ? "unexpected end of line" : `unexpected "${t.v}"`);
  }

  const program: Stmt[] = [];
  while (peek().t !== "eof") program.push(statement());
  return program;
}

