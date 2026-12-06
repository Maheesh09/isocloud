import type { Metric } from '../../engine/types.ts';

/** 2–4 small metric cards. Tone colours the left accent and the value. */
export function MetricCards({ metrics }: Readonly<{ metrics: Metric[] }>) {
  if (metrics.length === 0) return null;
  return (
    <ul className="metrics" aria-label="Metrics">
      {metrics.map((m) => (
        <li key={m.id} className="metric" data-tone={m.tone ?? 'neutral'}>
          <span className="label">{m.label}</span>
          <strong>{m.value}</strong>
        </li>
      ))}
    </ul>
  );
}
