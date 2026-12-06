import type { Metric } from '../../engine/types.ts';

/**
 * 2–4 small metric cards. Tone colours the left accent and the value.
 * The value is keyed by its text, so it "pops" when it changes (not with reduced motion).
 */
export function MetricCards({ metrics }: Readonly<{ metrics: Metric[] }>) {
  if (metrics.length === 0) return null;
  return (
    <ul className="metrics" aria-label="Metrics">
      {metrics.map((m) => (
        <li key={m.id} className="metric" data-tone={m.tone ?? 'neutral'}>
          <span className="label">{m.label}</span>
          <strong key={`${m.value}|${m.tone ?? ''}`} className="metric__value">
            {m.value}
          </strong>
        </li>
      ))}
    </ul>
  );
}
