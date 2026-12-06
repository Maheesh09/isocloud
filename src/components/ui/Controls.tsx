import { Icon } from './Icon.tsx';

interface ControlsProps {
  paused: boolean;
  onReplay: () => void;
  onTogglePause: () => void;
}

/**
 * Replay (R) and Pause/Play (Space): small icon buttons tucked into the scene corner —
 * secondary actions, so they don't compete with Next. Names come from aria-label.
 */
export function Controls({ paused, onReplay, onTogglePause }: Readonly<ControlsProps>) {
  return (
    <div className="controls">
      <button
        type="button"
        className="icon-btn"
        onClick={onReplay}
        aria-label="Replay animation"
        title="Replay (R)"
        aria-keyshortcuts="R"
      >
        <Icon name="replay" />
      </button>
      {/* The label itself changes (Pause ↔ Play), so no aria-pressed: that would double-signal. */}
      <button
        type="button"
        className="icon-btn controls__toggle"
        onClick={onTogglePause}
        aria-label={paused ? 'Play animation' : 'Pause animation'}
        title={paused ? 'Play (Space)' : 'Pause (Space)'}
        aria-keyshortcuts="Space"
      >
        <Icon name={paused ? 'play' : 'pause'} />
      </button>
    </div>
  );
}
