/**
 * Review mode for the problems with several cubes or several stages: the
 * starts, the reference solutions, a replay that shows every cube and every
 * stage, the validator's verdict and the provenance. Development builds only
 * (see ProblemCard).
 */
import { useEffect } from 'react';
import { Cube3D } from '../components/Cube3D';
import { CubePictures } from '../components/CubePictures';
import { FaceMosaic } from '../components/FaceMosaic';
import { formatMove } from '../engine';
import { referenceLines, resolveChain, resolveMulti, toPlayable, type Playable } from '../problems/resolve';
import type { ChainProblem, MultiProblem } from '../problems/types';
import { describeConstraints } from '../problems/validate';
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
      {problem.kind === 'multi' && problem.moveMode === 'independent' && (
        <ul className="review-checks">
          {problem.cubes.map((cube, i) => (
            <li key={i}>
              Cube {i + 1}: {problem.referenceSolutions[i].split(/\s+/).filter(Boolean).length} moves,{' '}
              {cube.provenOptimal
                ? 'proven shortest (the validator searches every shorter sequence).'
                : 'best known, not proven shortest.'}
            </li>
          ))}
        </ul>
      )}
      {!play ? (
        <p className="muted review-line">This kind of problem has no replay.</p>
      ) : replaying ? (
        <Replay play={play} onClose={onCloseReplay} />
      ) : (
        <button type="button" className="button small" onClick={onReplay}>
          Replay reference
        </button>
      )}

      <h3 className="card-section">Verification</h3>
      <ul className="review-checks">
        <li>
          {play?.provenOptimal
            ? 'Proven optimal: every cube has its own moves and each reference is proven shortest, so the total is the fewest possible.'
            : 'Best known, not proven: nothing checks that a shorter way does not exist.'}
        </li>
        <ValidatorResult failures={failures} />
        {problem.kind === 'multi' && (
          <li>
            {problem.moveMode === 'shared'
              ? 'One move list turns every cube; the validator plays it on each cube and checks each goal.'
              : 'Each cube has its own move list; the validator plays each on its own cube and checks that cube\'s goal.'}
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
  const { reference, referenceTargets, referenceByStage, stageTitles, cubeLabels, faceGoals } = play;
  const played = state.replay?.index ?? 0;
  const independent = play.setup.mode === 'independent';

  useEffect(() => {
    replay('reference', reference, referenceTargets);
  }, [replay, reference, referenceTargets]);

  // With independent moves the reference is one list per cube, played one cube after another:
  // show them cube by cube, a picture of all the cubes, and one live cube for the one being turned.
  if (independent) {
    const lists = cubeLabels.map((label, cube) => ({ label, moves: reference.filter((_, i) => referenceTargets?.[i] === cube) }));
    return (
      <div className="review-replay">
        {faceGoals && (
          <FaceMosaic
            tiles={state.cubes.map((cube, i) => ({ state: cube, face: faceGoals[i], label: cubeLabels[i] }))}
            columns={Math.ceil(Math.sqrt(state.cubes.length))}
            label="The picture while the reference is replayed"
            selected={state.active}
            onSelect={() => undefined}
          />
        )}
        <div className="stage">
          <Cube3D state={state.cube} transition={state.transition} />
          <p className="stage-label">{cubeLabels[state.active]}</p>
        </div>
        {lists.map((list, cube) => {
          const offset = lists.slice(0, cube).reduce((sum, earlier) => sum + earlier.moves.length, 0);
          return (
            <p key={cube} className="moves replay" aria-label={`Reference for ${list.label}`}>
              <span className="reference-label">
                {list.label}
                {played >= offset + list.moves.length ? ' ✓' : ''}
              </span>
              {list.moves.map((move, i) => (
                <span key={i} className={offset + i < played ? 'played' : undefined} aria-current={offset + i === played - 1 ? 'step' : undefined}>
                  {formatMove(move)}
                </span>
              ))}
            </p>
          );
        })}
        <div className="button-row">
          <button
            type="button"
            className="button small"
            disabled={state.status === 'replaying'}
            onClick={() => replay('reference', reference, referenceTargets)}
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
