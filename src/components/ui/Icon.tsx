/** Small UI icons (24×24 stroke paths, our own). Decorative: always aria-hidden. */
export const UI_ICONS = {
  replay: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
  pause: 'M9 5v14M15 5v14',
  play: 'M7 4.5v15l12-7.5-12-7.5Z',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12.5 10 17 19 7',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6', // key idea
  alert: 'M12 4 2.5 20h19L12 4ZM12 10v4M12 17h.01', // watch out
  pointer: 'M6 3l12 7-5 1.5L10.5 17 6 3ZM13 11.5 18 18', // try it
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
} as const;

export type IconName = keyof typeof UI_ICONS;

export function Icon({ name, size = 16 }: Readonly<{ name: IconName; size?: number }>) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <path d={UI_ICONS[name]} />
    </svg>
  );
}
