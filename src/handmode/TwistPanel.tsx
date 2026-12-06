/**
 * The lab page's panel for layer turns (M2): what the detector sees now, its
 * thresholds (editable while it runs; back to the defaults with one click),
 * the last 20 twists with their values, and saving the last 30 seconds of
 * hand data (landmarks only) as a file.
 */
import { TWIST, type TwistSettings } from './config';
import type { TwistFeatures, TwistPhase } from './twist';

/** One twist, counted or not, as the page logs it. */
export interface Detection {
  readonly id: number;
  /** Clock time, for matching against what the user did. */
  readonly at: string;
  /** The view-relative move the hands made (R, R', R2, R'2), or null if the twist did not count. */
  readonly viewMove: string | null;
  /** The engine's move made, if any. */
  readonly made: string | null;
  /** Why no move was made, if none was. */
  readonly reason: string | null;
  readonly peak: number;
  readonly swing: number;
  readonly otherMoved: number;
  readonly ms: number;
}

const FIELDS: readonly { readonly key: keyof TwistSettings; readonly label: string; readonly unit: string }[] = [
  { key: 'twistDegrees', label: 'Twist that counts', unit: '°' },
  { key: 'startDegrees', label: 'Twist starts at', unit: '°' },
  { key: 'maxTwistMs', label: 'From start to count, at most', unit: 'ms' },
  { key: 'swingMaxDegrees', label: 'Off-axis turn, at most', unit: '°' },
  { key: 'otherMaxDegrees', label: 'Other hand may turn, at most', unit: '°' },
  { key: 'otherShare', label: '...and at most this share of the twist', unit: '' },
  { key: 'returnDegrees', label: 'Back within (before the next)', unit: '°' },
  { key: 'cooldownMs', label: 'Cooldown after a move', unit: 'ms' },
  { key: 'doubleDegrees', label: 'Twist on to this for R2', unit: '°' },
  { key: 'maxDoubleMs', label: '...within (from the start)', unit: 'ms' },
  { key: 'armMs', label: 'Both hands quiet first', unit: 'ms' },
  { key: 'quietSpeed', label: '"Quiet": turning relative to each other slower than', unit: '°/s' },
];

const PHASES: Record<TwistPhase, string> = {
  idle: 'waiting for both hands to grip',
  arming: 'both grip: hold them quiet a moment',
  ready: 'ready: twist the right hand',
  twisting: 'twisting',
  returning: 'bring the hand back (or let go) before the next',
};

const n = (value: number, digits = 0) => (Number.isFinite(value) ? value.toFixed(digits) : '–');

interface Props {
  readonly phase: TwistPhase | null;
  readonly features: TwistFeatures | null;
  readonly settings: TwistSettings;
  readonly onSettings: (settings: TwistSettings) => void;
  readonly log: readonly Detection[];
  readonly recorded: number;
  readonly onSave: () => void;
  /** The live layer: how far the right layer would be shown turned (degrees). */
  readonly preview: number;
}

export function TwistPanel({ phase, features, settings, onSettings, log, recorded, onSave, preview }: Props) {
  return (
    <details className="hands-panel" open>
      <summary>Layer turns: what the detector sees</summary>
      <dl className="hands-readout">
        <div>
          <dt>Detector</dt>
          <dd data-stat="twist-phase">{phase ? PHASES[phase] : '–'}</dd>
        </div>
        <div>
          <dt>Right hand's twist (+ is R, – is R'; counts at ±{settings.twistDegrees}°)</dt>
          <dd data-stat="twist">{features ? `${n(features.twist)}°` : '–'}</dd>
        </div>
        <div>
          <dt>Off-axis turn (at most {settings.swingMaxDegrees}°)</dt>
          <dd data-stat="swing">{features ? `${n(features.swing)}°` : '–'}</dd>
        </div>
        <div>
          <dt>Left hand's turn during the twist (at most {settings.otherMaxDegrees}°)</dt>
          <dd data-stat="other">{features ? `${n(features.otherMoved)}°` : '–'}</dd>
        </div>
        <div>
          <dt>Live layer (the right layer shown turned along; on the cube once the renderer change is approved)</dt>
          <dd data-stat="preview">{n(preview)}°</dd>
        </div>
        <div>
          <dt>Hands turning relative to each other</dt>
          <dd data-stat="relative-speed">{features ? `${n(features.relativeSpeed)}°/s` : '–'}</dd>
        </div>
      </dl>

      <fieldset className="hands-thresholds">
        <legend>Thresholds (this visit only)</legend>
        {FIELDS.map(({ key, label, unit }) => (
          <label key={key}>
            <span>{label}</span>
            <input
              type="number"
              value={settings[key]}
              min={0}
              step={key.endsWith('Ms') ? 50 : key === 'otherShare' ? 0.05 : 5}
              onChange={(event) => {
                const value = Number(event.target.value);
                if (Number.isFinite(value) && value >= 0) onSettings({ ...settings, [key]: value });
              }}
            />
            <span className="muted">{unit}</span>
          </label>
        ))}
        <button type="button" className="button small" onClick={() => onSettings(TWIST)}>
          Back to the defaults
        </button>
      </fieldset>

      <h3 className="hands-panel-title">The last {log.length || 20} twists</h3>
      {log.length === 0 ? (
        <p className="muted">None yet.</p>
      ) : (
        <div className="hands-log-wrap">
          <table className="hands-log" data-stat="log">
            <thead>
              <tr>
                <th>When</th>
                <th>Hands made</th>
                <th>Cube turned</th>
                <th>Largest twist</th>
                <th>Off-axis</th>
                <th>Other hand</th>
                <th>Took</th>
              </tr>
            </thead>
            <tbody>
              {log.map((d) => (
                <tr key={d.id} className={d.made ? '' : 'muted'}>
                  <td>{d.at}</td>
                  <td>{d.viewMove ?? 'no move'}</td>
                  <td>{d.made ?? d.reason}</td>
                  <td>{n(d.peak)}°</td>
                  <td>{n(d.swing)}°</td>
                  <td>{n(d.otherMoved)}°</td>
                  <td>{n(d.ms)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="hands-record">
        <button type="button" className="button small" onClick={onSave} disabled={recorded === 0}>
          Save the last {Math.round(recorded)} s of hand data
        </button>
        <span className="muted">
          A file of the tracked points of your hands only (no picture), made in this browser and saved where you choose; send it to me to
          turn your own turns into tests.
        </span>
      </div>
    </details>
  );
}
