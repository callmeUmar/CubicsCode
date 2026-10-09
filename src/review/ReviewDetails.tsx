/**
 * Review mode for the gallery: everything needed to check a problem without
 * opening it. Development builds only; nothing in this folder is part of a
 * production build (see GalleryPage).
 */
import { useEffect, useState } from 'react';
import { Cube3D } from '../components/Cube3D';
import { GoalCube } from '../components/GoalCube';
import { GoalNet } from '../components/GoalNet';
import { formatMove, fullMask } from '../engine';
import { EFFECT_SHAPES, PATTERN_CHECKS } from '../cube3x3';
import { PROVABLE_MOVES, describeConstraints, type ResolvedProblem } from '../problems';
import { VIEW_FACES } from '../render/staticCube';
import { useCubeSession } from '../session/useCubeSession';
import { checkProblem } from './validation';
import './review.css';

interface Props {
  resolved: ResolvedProblem;
  /** Whether this card is the one showing the replay. Only one card does at a time. */
  replaying: boolean;
  onReplay(): void;
  onCloseReplay(): void;
}

const EVERY_STICKER = fullMask();

function describeOptimality(resolved: ResolvedProblem): string {
  const { problem, reference } = resolved;
  if (problem.provenOptimal) {
    return `Proven optimal: the search of every sequence up to ${reference.length - 1} moves finds no solution.`;
  }
  return `Best known, not proven: only references of ${PROVABLE_MOVES} moves or fewer can be proven.`;
}

export default function ReviewDetails({ resolved, replaying, onReplay, onCloseReplay }: Props) {
  const { problem, start, reference } = resolved;
  const [failures, setFailures] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void checkProblem(problem).then((found) => {
      if (!cancelled) setFailures(found);
    });
    return () => {
      cancelled = true;
    };
  }, [problem]);

  return (
    <div className="review">
      <h3 className="card-section">Start</h3>
      <div className="card-cubes">
        {(['front', 'back'] as const).map((view) => (
          <figure key={view}>
            <GoalCube
              state={start}
              mask={EVERY_STICKER}
              view={view}
              label={`Start of ${problem.title} in 3D: ${VIEW_FACES[view]} faces`}
            />
            <figcaption className="muted">{VIEW_FACES[view]}</figcaption>
          </figure>
        ))}
      </div>
      <GoalNet state={start} mask={EVERY_STICKER} label={`Start of ${problem.title}, unfolded`} />
      <p className="muted review-line">
        {problem.start.kind === 'scramble' ? (
          <>
            Scramble: <span className="moves">{problem.start.moves || '(none: the solved cube)'}</span>
          </>
        ) : (
          'Given as a sticker state.'
        )}
      </p>
      {problem.effect && (
        <p className="review-line review-effect">
          <strong>Written effect.</strong> {problem.effect.says}
        </p>
      )}
      {problem.alreadySolved?.map((promise) => (
        <p className="muted review-line" key={promise.what}>
          Promised by the description and checked by the validator: {promise.what} already solved at the start.
        </p>
      ))}
      {problem.scrambleShown && (
        <p className="muted review-line">
          The description shows this scramble
          {problem.scrambleShown === 'shortcut' && ' and promises it can be undone in fewer moves than it has'}.
        </p>
      )}

      <h3 className="card-section">Reference solution</h3>
      <p className="moves">{problem.referenceSolution}</p>
      <p className="muted review-line">
        {reference.length} {reference.length === 1 ? 'move' : 'moves'}. Constraints:{' '}
        {describeConstraints(problem.constraints)}.
      </p>
      {replaying ? (
        <ReferenceReplay resolved={resolved} onClose={onCloseReplay} />
      ) : (
        <button type="button" className="button small" onClick={onReplay}>
          Replay reference
        </button>
      )}

      <h3 className="card-section">Verification</h3>
      <ul className="review-checks">
        <li>{describeOptimality(resolved)}</li>
        {failures === null && <li className="muted">Running the validator…</li>}
        {failures !== null && failures.length === 0 && <li className="check-pass">All validator checks passed.</li>}
        {failures?.map((failure) => (
          <li key={failure} className="check-fail">
            Failed: {failure}
          </li>
        ))}
        {problem.effect && (
          <li>
            The start is built from the written effect, not from the reference solution; the validator checks that the
            two are the same state.
            {problem.effect.shape && ` Kind of effect, also checked: ${EFFECT_SHAPES[problem.effect.shape].says}`}
          </li>
        )}
        {problem.commutator && (
          <li>
            The reference is a commutator, checked by the validator: A = {problem.commutator.a}, B ={' '}
            {problem.commutator.b}
            {problem.commutator.setup ? `, set-up ${problem.commutator.setup}` : ''}.
          </li>
        )}
        {problem.pattern && 'check' in problem.pattern && (
          <li>
            Pattern check &quot;{problem.pattern.check}&quot;, run by the validator on the goal:{' '}
            {PATTERN_CHECKS[problem.pattern.check].says}
          </li>
        )}
        {problem.pattern && 'visualOnly' in problem.pattern && (
          <li className="check-eye">Visual check only. {problem.pattern.visualOnly}</li>
        )}
        {problem.difficultyNote && <li>Difficulty note: {problem.difficultyNote}</li>}
      </ul>

      <h3 className="card-section">Provenance</h3>
      <dl className="provenance">
        {Object.entries(problem.provenance).map(([item, entry]) => (
          <div key={item}>
            <dt>
              {item}: <span className="provenance-source">{entry.source}</span>
            </dt>
            {entry.note && <dd>{entry.note}</dd>}
            {entry.verifiedBy && <dd>Verified by: {entry.verifiedBy}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The reference solution played on a 3D cube, using the same replay as the problem page. */
function ReferenceReplay({ resolved, onClose }: { resolved: ResolvedProblem; onClose(): void }) {
  const { state, replay } = useCubeSession(resolved, { replayAnytime: true });
  const { reference } = resolved;
  const played = state.replay?.index ?? 0;

  useEffect(() => {
    replay('reference', reference);
  }, [replay, reference]);

  return (
    <div className="review-replay">
      <div className="stage">
        <Cube3D state={state.cube} transition={state.transition} />
      </div>
      <p className="moves replay" aria-label="Reference solution being replayed">
        {reference.map((move, i) => (
          <span key={i} className={i < played ? 'played' : undefined} aria-current={i === played - 1 ? 'step' : undefined}>
            {formatMove(move)}
          </span>
        ))}
      </p>
      <div className="button-row">
        <button
          type="button"
          className="button small"
          disabled={state.status === 'replaying'}
          onClick={() => replay('reference', reference)}
        >
          {state.status === 'replaying' ? 'Replaying…' : 'Replay again'}
        </button>
        <button type="button" className="button small" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
