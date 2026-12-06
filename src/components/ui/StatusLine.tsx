import type { Metric } from '../../engine/types.ts';

/**
 * The step's metrics as one quiet status line on the scene ("Reachable No · Stops at Gateway"),
 * instead of a row of cards: same facts, far less visual weight (Mayer: coherence).
 * The value pops when it changes (not with reduced motion).
 */
export function StatusLine({ metrics }: Readonly<{ metrics: Metric[] }>) {
  if (metrics.length === 0) return null;
  return (
    <ul className="status" aria-label="Status">
      {metrics.map((m) => (
        <li key={m.id} className="status__item" data-tone={m.tone ?? 'neutral'}>
          <span className="status__dot" aria-hidden="true" />
          <span className="status__label">{m.label}</span>
          <strong key={`${m.value}|${m.tone ?? ''}`} className="status__value">
            {m.value}
          </strong>
        </li>
      ))}
    </ul>
  );
}
