/**
 * Review mode for the problems with several cubes or several stages: the
 * starts, the reference solutions, a replay that shows every cube and every
 * stage, the validator's verdict and the provenance. Development builds only
 * (see ProblemCard).
 */
import { useEffect } from 'react';
import { Cube3D } from '../components/Cube3D';
import { CubePictures } from '../components/CubePictures';
import { formatMove } from '../engine';
import {
  describeConstraints,
  referenceLines,
  resolveChain,
  resolveMulti,
  toPlayable,
  type ChainProblem,
  type MultiProblem,
  type Playable,
} from '../problems';
import { useCubeSession } from '../session/useCubeSession';
import { ProvenanceList, ValidatorResult, useValidatorFailures } from './shared';
import './review.css';

interface Props {
  problem: MultiProblem | ChainProblem;
  /** Whether this card is the one showing the replay. Only one card does at a time. */
  replaying: boolean;
  onReplay(): void;
  onCloseReplay(): void;
}

export default function PlayReviewDetails({ problem, replaying, onReplay, onCloseReplay }: Props) {
  const failures = useValidatorFailures(problem);
  const play = toPlayable(problem);
  const lines = referenceLines(problem) ?? [];
  const starts =
    problem.kind === 'multi'
      ? resolveMulti(problem).cubes.map((cube, i) => ({ name: `Start of cube ${i + 1}`, state: cube.start, shown: cube.viewFace }))
      : [{ name: 'Start', state: resolveChain(problem).start, shown: null }];
  const total = problem.referenceSolutions.reduce((sum, moves) => sum + moves.split(/\s+/).filter(Boolean).length, 0);

  return (
    <div className="review">
      {starts.map(({ name, state, shown }) => (
        <div key={name}>
          <h3 className="card-section">{name}</h3>
          <CubePictures state={state} label={`${name} of ${problem.title}`} netOnly />
          {shown && shown !== 'F' && <p className="muted review-line">Meant to be shown with its {shown} face towards the viewer.</p>}
        </div>
      ))}

      <h3 className="card-section">Reference {lines.length === 1 ? 'solution' : 'solutions'}</h3>
      {lines.map((line, i) => (
        <p key={i} className="moves">
          {line.label && <span className="reference-label">{line.label}</span>}
          {line.moves}
        </p>
      ))}
      <p className="muted review-line">
        {total} {total === 1 ? 'move' : 'moves'} in all. Constraints: {describeConstraints(problem.constraints)}.
      </p>
      {!play ? (
        <p className="muted review-line">Each cube has its own moves, and there is no page or replay for that yet.</p>
      ) : replaying ? (
        <Replay play={play} onClose={onCloseReplay} />
      ) : (
        <button type="button" className="button small" onClick={onReplay}>
          Replay reference
        </button>
      )}

      <h3 className="card-section">Verification</h3>
      <ul className="review-checks">
        <li>Best known, not proven: nothing checks that a shorter way does not exist.</li>
        <ValidatorResult failures={failures} />
        {problem.kind === 'multi' && (
          <li>
            {problem.moveMode === 'shared'
              ? 'One move list turns every cube; the validator plays it on each cube and checks each goal.'
              : 'Each cube has its own move list; the validator plays each on its own cube.'}
          </li>
        )}
        {problem.kind === 'chain' && (
          <li>
            The validator plays the stage references in order and checks each stage's goal where its reference ends, that
            no stage is already met when it begins, and that every stage keeps what the one before it made.
          </li>
        )}
        {problem.difficultyNote && <li>Difficulty note: {problem.difficultyNote}</li>}
      </ul>

      <h3 className="card-section">Provenance</h3>
      <ProvenanceList problem={problem} />
    </div>
  );
}

/** The reference played on every cube at once, with the stage it has reached. */
function Replay({ play, onClose }: { play: Playable; onClose(): void }) {
  const { state, replay } = useCubeSession(play.setup, { replayAnytime: true });
  const { reference, referenceByStage, stageTitles, cubeLabels } = play;
  const played = state.replay?.index ?? 0;

  useEffect(() => {
    replay('reference', reference);
  }, [replay, reference]);

  /** Where each stage's moves begin in the whole reference. */
  const offsets = referenceByStage.map((_, i) => referenceByStage.slice(0, i).reduce((sum, moves) => sum + moves.length, 0));

  return (
    <div className="review-replay">
      <div className={state.cubes.length > 1 ? 'cube-row' : undefined}>
        {state.cubes.map((cube, i) => (
          <div className="stage" key={i}>
            <Cube3D state={cube} transition={state.transition} />
            {cubeLabels[i] && <p className="stage-label">{cubeLabels[i]}</p>}
          </div>
        ))}
      </div>
      {referenceByStage.map((moves, stage) => (
        <p key={stage} className="moves replay" aria-label={stageTitles[stage] ?? 'Reference solution being replayed'}>
          {stageTitles[stage] && (
            <span className="reference-label">
              Stage {stage + 1}: {stageTitles[stage]}
              {played >= offsets[stage] + moves.length ? ' ✓' : ''}
            </span>
          )}
          {moves.map((move, i) => {
            const index = offsets[stage] + i;
            return (
              <span key={i} className={index < played ? 'played' : undefined} aria-current={index === played - 1 ? 'step' : undefined}>
                {formatMove(move)}
              </span>
            );
          })}
        </p>
      ))}
      <div className="button-row">
        <button type="button" className="button small" disabled={state.status === 'replaying'} onClick={() => replay('reference', reference)}>
          {state.status === 'replaying' ? 'Replaying…' : 'Replay again'}
        </button>
        <button type="button" className="button small" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
