/**
 * Minimal inline formatting for lesson text: **bold** and `code`. Pure functions only.
 * Unmatched markers stay literal. No HTML is ever produced from strings (safe by design).
 */

export type Segment = { kind: 'text' | 'bold' | 'code'; text: string };

const TOKEN = /\*\*(.+?)\*\*|`([^`]+?)`/g;

export function parseInline(input: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of input.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: 'text', text: input.slice(last, at) });
    if (m[1] !== undefined) out.push({ kind: 'bold', text: m[1] });
    else out.push({ kind: 'code', text: m[2]! });
    last = at + m[0].length;
  }
  if (last < input.length) out.push({ kind: 'text', text: input.slice(last) });
  return out;
}

/** The text without formatting markers (for titles, meta tags, aria labels). */
export function plainText(input: string): string {
  return parseInline(input)
    .map((s) => s.text)
    .join('');
}
