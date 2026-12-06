import { Icon } from './Icon.tsx';

interface ControlsProps {
  paused: boolean;
  onReplay: () => void;
  onTogglePause: () => void;
}

/** Replay (R) and Pause/Play (Space) for the scene animation. */
export function Controls({ paused, onReplay, onTogglePause }: Readonly<ControlsProps>) {
  return (
    <div className="controls">
      <button type="button" className="btn" onClick={onReplay} aria-keyshortcuts="R">
        <Icon name="replay" /> Replay
      </button>
      {/* The label itself changes (Pause ↔ Play), so no aria-pressed: that would double-signal. */}
      <button
        type="button"
        className="btn controls__toggle"
        onClick={onTogglePause}
        aria-keyshortcuts="Space"
      >
        <Icon name={paused ? 'play' : 'pause'} /> {paused ? 'Play' : 'Pause'}
      </button>
    </div>
  );
}
