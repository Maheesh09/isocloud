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
        <span aria-hidden="true">↻</span> Replay
      </button>
      <button
        type="button"
        className="btn"
        onClick={onTogglePause}
        aria-pressed={paused}
        aria-keyshortcuts="Space"
      >
        <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span> {paused ? 'Play' : 'Pause'}
      </button>
    </div>
  );
}
