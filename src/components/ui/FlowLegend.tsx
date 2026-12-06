import type { FlowKind } from '../../engine/types.ts';

const ITEMS: { kind: FlowKind; label: string; color: string }[] = [
  { kind: 'request', label: 'request', color: 'var(--flow-request)' },
  { kind: 'response', label: 'response', color: 'var(--flow-response)' },
  { kind: 'event', label: 'event', color: 'var(--flow-event)' },
  { kind: 'blocked', label: 'blocked', color: 'var(--flow-blocked)' },
  { kind: 'dropped', label: 'dropped', color: 'var(--flow-dropped)' },
];

/** Legend for the flow kinds used in this lesson. */
export function FlowLegend({ kinds }: Readonly<{ kinds: ReadonlySet<FlowKind> }>) {
  const items = ITEMS.filter((i) => kinds.has(i.kind));
  if (items.length === 0) return null;
  return (
    <ul className="legend" aria-label="Legend">
      {items.map((i) => (
        <li key={i.kind}>
          <span className="legend__dot" style={{ ['--dot' as string]: i.color }} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
