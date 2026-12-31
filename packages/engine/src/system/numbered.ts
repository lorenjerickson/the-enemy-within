/** What the next one of these on a level is called: its own name, or with the first number that none there has. */
export function numberedIn(name: string, there: string[]): string {
  const plain = (s: string) => s.trim().toLowerCase(), has = new Set(there.map(plain));
  if (!has.has(plain(name))) return name;
  for (let n = 2; ; n++) if (!has.has(plain(`${name} ${n}`))) return `${name} ${n}`;
}
