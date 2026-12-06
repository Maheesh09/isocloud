import { parseInline } from './inline.ts';

/** Renders lesson text with **bold** and `code` (see inline.ts). */
export function RichText({ text }: Readonly<{ text: string }>) {
  return (
    <>
      {parseInline(text).map((s, i) => {
        if (s.kind === 'bold') return <strong key={i}>{s.text}</strong>;
        if (s.kind === 'code') return <code key={i}>{s.text}</code>;
        return <span key={i}>{s.text}</span>;
      })}
    </>
  );
}
