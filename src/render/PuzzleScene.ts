/**
 * The 3D view of any puzzle of the shared core, drawn with three.js.
 *
 * It knows nothing about cubes. It is given a puzzle (pieces, poses, axes and
 * layers) and a few sizes and colours, and it draws each piece at its pose.
 *
 *  - jumpTo(state)             redraw immediately
 *  - animateMove(move, after)  animate one move, then show `after`
 *  - resetView()               ease the camera back to the default angle
 *
 * DRAWING. Every piece body is one instance of a single mesh, and every sticker
 * one instance of another, so the whole puzzle is two draw calls however many
 * pieces it has. A piece's pose is a rotation of the whole puzzle, so placing a
 * piece is one matrix product: the pose's rotation times the piece's home
 * placement. During a turn only the pieces in the turning layers are touched.
 *
 * DRAGGING. A drag that starts on the puzzle turns a layer; a drag that starts
 * on the background moves the camera. Which layer turns is worked out from the
 * puzzle's own axes and layers (see dragTurn.ts): the layers holding the piece
 * under the pointer are the candidates, and the drag picks the one it follows.
 * When the pointer is let go the layer comes to rest on the nearest whole turn
 * and, if that is not where it started, `onMove` is told the move that was made.
 * The view has then already shown that move: its owner should apply it to its
 * own state and need not ask for it to be animated again.
 *
 * The 3x3 problem pages do not use this file. They keep CubeScene.ts.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { checkMove, type PuzzleMove } from '../core/frame';
import { applyMove, sameState, type Puzzle, type PuzzleState } from '../core/model';
import { alongFace, chooseCandidate, dragAngle, snapAngle, tangent, type TurnCandidate } from './dragTurn';

/** Time for one move when nothing is waiting. */
const TURN_MS = 180;
/** Fastest a move is allowed to go when moves are queued up. */
const MIN_TURN_MS = 70;
/** Time for a dragged layer to come to rest. */
const SETTLE_MS = 110;
const RESET_VIEW_MS = 350;

/** Default camera direction: looking at the top, front and right. */
const DEFAULT_VIEW = new THREE.Vector3(0.62, 0.55, 0.86).normalize();
const FIELD_OF_VIEW = 35;
/** Camera distance, per unit of the puzzle's width, at which the whole puzzle fits in a square view. */
const CAMERA_DISTANCE_PER_WIDTH = 9.4 / 3;


/** The sizes and colours a puzzle is drawn with. Lengths are in piece widths unless they say otherwise. */
export interface SceneLook {
  /** Piece widths per unit of the core's grid. */
  readonly scale: number;
  /** The puzzle's width, for placing the camera. */
  readonly width: number;
  /** Edge of a piece's body. A little under 1 leaves a seam between pieces. */
  readonly bodySize: number;
  readonly bodyColour: string;
  readonly stickerSize: number;
  readonly stickerRadius: number;
  /** Distance from a piece's centre to its stickers. */
  readonly stickerLift: number;
  /** The colour to draw for each colour name of the puzzle. */
  readonly colours: Readonly<Record<string, string>>;
}

export interface PuzzleSceneOptions {
  /** Called when a drag has turned a layer. The view already shows the move. */
  onMove?(move: PuzzleMove): void;
}

export interface FrameStats {
  /** Frames counted while something was moving. */
  readonly frames: number;
  readonly medianMs: number;
  readonly longestMs: number;
}

interface QueuedMove {
  readonly move: PuzzleMove;
  readonly after: PuzzleState;
}

interface Turning {
  readonly axis: THREE.Vector3;
  readonly pieces: readonly number[];
  readonly from: number;
  readonly to: number;
  readonly startedAt: number;
  readonly duration: number;
  /** What to do when it arrives. */
  readonly done: () => void;
}

interface Drag {
  readonly pointer: number;
  readonly startX: number;
  readonly startY: number;
  readonly candidates: readonly (TurnCandidate & { readonly pieces: readonly number[] })[];
  chosen: number;
  angle: number;
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function roundedSquare(size: number, radius: number): THREE.ShapeGeometry {
  const h = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-h + radius, -h);
  shape.lineTo(h - radius, -h);
  shape.quadraticCurveTo(h, -h, h, -h + radius);
  shape.lineTo(h, h - radius);
  shape.quadraticCurveTo(h, h, h - radius, h);
  shape.lineTo(-h + radius, h);
  shape.quadraticCurveTo(-h, h, -h, h - radius);
  shape.lineTo(-h, -h + radius);
  shape.quadraticCurveTo(-h, -h, -h + radius, -h);
  return new THREE.ShapeGeometry(shape, 4);
}

export class PuzzleScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 400);
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;
  private readonly canvas: HTMLCanvasElement;
  private readonly disposables: { dispose(): void }[] = [];

  private readonly bodies: THREE.InstancedMesh;
  private readonly stickers: THREE.InstancedMesh;
  /** Home placement of each piece's body, and of each sticker. */
  private readonly bodyHome: THREE.Matrix4[] = [];
  private readonly stickerHome: THREE.Matrix4[] = [];
  /** The first sticker instance of each piece. */
  private readonly firstSticker: number[] = [];
  /** Each rotation of the puzzle as a matrix. */
  private readonly rotation: THREE.Matrix4[];
  /** The centre of each sticker place, for finding what is under the pointer. */
  private readonly sitePoint: THREE.Vector3[];
  /**
   * The flat faces of the puzzle: their sticker places, and the grid those lie on (two directions along the
   * face and half the spacing between neighbouring places), for telling which place a point of the face is in.
   */
  private readonly faces: { normal: THREE.Vector3; distance: number; sites: number[]; across: THREE.Vector3; up: THREE.Vector3; half: number }[] = [];
  /** Which piece shows at each sticker place, in the state shown. */
  private readonly siteOwner: Int32Array;
  private readonly axisDirection: THREE.Vector3[];

  /** The state on show once every move in progress has finished. */
  private shown: PuzzleState;
  private queue: QueuedMove[] = [];
  private turning: Turning | null = null;
  private drag: Drag | null = null;
  /** While true, dragging a piece does not turn its layer (the puzzle is only being shown). */
  private locked = false;
  private readonly pointers = new Set<number>();
  private viewReset: { from: THREE.Vector3; startedAt: number } | null = null;
  private readonly baseDistance: number;
  private distance: number;
  private needsRender = true;
  private frame = 0;

  private lastActiveTick = 0;
  private frameTimes: number[] = [];

  // Matrices reused on every frame, so that turning allocates nothing.
  private readonly scratch = new THREE.Matrix4();
  private readonly placed = new THREE.Matrix4();
  private readonly spin = new THREE.Matrix4();
  private readonly pickOffset = new THREE.Vector3();

  constructor(
    private readonly container: HTMLElement,
    private readonly puzzle: Puzzle,
    look: SceneLook,
    initial: PuzzleState,
    private readonly options: PuzzleSceneOptions = {},
  ) {
    this.shown = initial;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', `3D view of the ${puzzle.name}. Drag a piece to turn its layer; drag the background to look around.`);
    container.appendChild(this.canvas);

    this.rotation = puzzle.rotations.elements.map((m) =>
      new THREE.Matrix4().set(m[0][0], m[0][1], m[0][2], 0, m[1][0], m[1][1], m[1][2], 0, m[2][0], m[2][1], m[2][2], 0, 0, 0, 0, 1),
    );
    this.axisDirection = puzzle.axes.map((axis) => new THREE.Vector3(...axis.direction).normalize());

    // --- Instances: one body per piece, one sticker per sticker.
    const bodyGeometry = new THREE.BoxGeometry(look.bodySize, look.bodySize, look.bodySize);
    const bodyMaterial = new THREE.MeshBasicMaterial({ color: look.bodyColour });
    const stickerGeometry = roundedSquare(look.stickerSize, look.stickerRadius);
    const stickerMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.disposables.push(bodyGeometry, bodyMaterial, stickerGeometry, stickerMaterial);
    const stickerCount = puzzle.pieces.reduce((sum, piece) => sum + piece.stickers.length, 0);
    this.bodies = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, puzzle.pieces.length);
    this.stickers = new THREE.InstancedMesh(stickerGeometry, stickerMaterial, stickerCount);
    this.bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.stickers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances move; the meshes' own bounds would be wrong, so they are always drawn.
    this.bodies.frustumCulled = false;
    this.stickers.frustumCulled = false;

    const flat = new THREE.Vector3(0, 0, 1);
    const colour = new THREE.Color();
    let next = 0;
    for (const piece of puzzle.pieces) {
      const centre = new THREE.Vector3(...piece.home).multiplyScalar(look.scale);
      this.bodyHome.push(new THREE.Matrix4().makeTranslation(centre.x, centre.y, centre.z));
      this.firstSticker.push(next);
      for (const sticker of piece.stickers) {
        const normal = new THREE.Vector3(...sticker.normal).normalize();
        const at = centre.clone().addScaledVector(normal, look.stickerLift);
        this.stickerHome.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(flat, normal), new THREE.Vector3(1, 1, 1)));
        this.stickers.setColorAt(next, colour.set(look.colours[sticker.colour] ?? '#888888'));
        next++;
      }
    }
    this.scene.add(this.bodies, this.stickers);

    // --- Sticker places, grouped by the flat face they lie on, for picking.
    this.sitePoint = puzzle.sites.map((site) =>
      new THREE.Vector3(...site.position).multiplyScalar(look.scale).addScaledVector(new THREE.Vector3(...site.normal).normalize(), look.stickerLift),
    );
    puzzle.sites.forEach((site, index) => {
      const normal = new THREE.Vector3(...site.normal).normalize();
      let face = this.faces.find((f) => f.normal.distanceToSquared(normal) < 1e-9);
      if (!face) {
        face = { normal, distance: -Infinity, sites: [], across: new THREE.Vector3(), up: new THREE.Vector3(), half: 0.5 };
        this.faces.push(face);
      }
      face.sites.push(index);
      face.distance = Math.max(face.distance, normal.dot(this.sitePoint[index]));
    });
    for (const face of this.faces) {
      // The grid of a face runs along the line from one of its places to the nearest other one.
      const first = this.sitePoint[face.sites[0]];
      let spacing = Infinity;
      for (const site of face.sites.slice(1)) {
        const gap = this.sitePoint[site].distanceTo(first);
        if (gap < spacing) {
          spacing = gap;
          face.across.subVectors(this.sitePoint[site], first).normalize();
        }
      }
      if (!Number.isFinite(spacing)) {
        // A face with a single place: any direction along it will do.
        spacing = 1;
        face.across.set(face.normal.y, face.normal.z, face.normal.x).cross(face.normal).normalize();
      }
      face.up.crossVectors(face.normal, face.across);
      face.half = spacing / 2 + 1e-6;
    }
    this.siteOwner = new Int32Array(puzzle.sites.length).fill(-1);

    this.placeAll();

    this.baseDistance = CAMERA_DISTANCE_PER_WIDTH * look.width;
    this.distance = this.baseDistance;
    this.camera.position.copy(DEFAULT_VIEW).multiplyScalar(this.distance);

    // Registered before the camera controls, so that a press on the puzzle can keep them out of it.
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.rotateSpeed = 0.9;
    this.controls.addEventListener('start', this.onOrbitStart);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.frame = requestAnimationFrame(this.tick);
  }

  /** Show `state` right away, dropping anything still in progress. */
  jumpTo(state: PuzzleState): void {
    this.queue = [];
    this.turning = null;
    this.cancelDrag();
    this.shown = state;
    this.placeAll();
  }

  /** Animate `move`, ending on `after` (the state once the move is applied). */
  animateMove(move: PuzzleMove, after: PuzzleState): void {
    checkMove(this.puzzle, move);
    this.queue.push({ move, after });
  }

  /**
   * Switch drag-to-turn off or on. While it is off, a drag that starts on a
   * piece looks around, as a drag on the background always does.
   */
  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) this.cancelDrag();
  }

  /** True if the view shows exactly this state and nothing is moving. */
  shows(state: PuzzleState): boolean {
    return !this.turning && !this.drag && this.queue.length === 0 && sameState(this.shown, state);
  }

  /** Ease the camera back to the default angle. */
  resetView(): void {
    this.viewReset = { from: this.camera.position.clone(), startedAt: performance.now() };
  }

  /** Frame times measured while something was moving since the last reset. */
  frameStats(): FrameStats {
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    return { frames: sorted.length, medianMs: sorted[Math.floor(sorted.length / 2)] ?? 0, longestMs: sorted[sorted.length - 1] ?? 0 };
  }

  resetFrameStats(): void {
    this.frameTimes = [];
    this.lastActiveTick = 0;
  }

  /** Where the centre of a sticker place is in the browser window, in pixels: for tests and for pointing at it. */
  siteOnScreen(site: number): { x: number; y: number } {
    const box = this.canvas.getBoundingClientRect();
    const at = this.toScreen(this.sitePoint[site]);
    return { x: box.left + at.x, y: box.top + at.y };
  }

  /** What the renderer did for the last frame drawn. */
  drawInfo(): { calls: number; triangles: number } {
    return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.controls.removeEventListener('start', this.onOrbitStart);
    this.controls.dispose();
    this.bodies.dispose();
    this.stickers.dispose();
    for (const item of this.disposables) item.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }

  // --- placing pieces -------------------------------------------------------

  /** Put one piece where its pose says, optionally spun further about an axis (while its layer turns). */
  private place(piece: number, pose: number, spin?: THREE.Matrix4): void {
    const { rotations, pieces } = this.puzzle;
    const size = rotations.size;
    const fromHome = this.rotation[rotations.product[pose % size][rotations.inverse[pieces[piece].homePose % size]]];
    const turn = spin ? this.scratch.multiplyMatrices(spin, fromHome) : fromHome;
    const matrix = this.placed;
    this.bodies.setMatrixAt(piece, matrix.multiplyMatrices(turn, this.bodyHome[piece]));
    const first = this.firstSticker[piece];
    for (let s = 0; s < pieces[piece].stickers.length; s++) {
      this.stickers.setMatrixAt(first + s, matrix.multiplyMatrices(turn, this.stickerHome[first + s]));
    }
  }

  private flush(): void {
    this.bodies.instanceMatrix.needsUpdate = true;
    this.stickers.instanceMatrix.needsUpdate = true;
    this.needsRender = true;
  }

  /** Draw the shown state exactly, and note which piece is at each sticker place. */
  private placeAll(): void {
    const size = this.puzzle.rotations.size;
    this.puzzle.pieces.forEach((piece, index) => {
      this.place(index, this.shown[index]);
      const places = this.puzzle.stickerPlaces[index];
      const start = (this.shown[index] % size) * piece.stickers.length;
      for (let s = 0; s < piece.stickers.length; s++) this.siteOwner[places[start + s]] = index;
    });
    if (this.stickers.instanceColor) this.stickers.instanceColor.needsUpdate = true;
    this.flush();
  }

  /** The pieces that a turn of these layers carries, in the shown state. */
  private piecesInLayers(axis: number, from: number, to: number): number[] {
    const layerOf = this.puzzle.poseLayer[axis];
    const out: number[] = [];
    for (let piece = 0; piece < this.shown.length; piece++) {
      const layer = layerOf[this.shown[piece]];
      if (layer >= from && layer <= to) out.push(piece);
    }
    return out;
  }

  /** Draw some pieces spun by an angle about an axis (counter-clockwise seen from its positive end). */
  private spinPieces(pieces: readonly number[], axis: THREE.Vector3, angle: number): void {
    this.spin.makeRotationAxis(axis, angle);
    for (const piece of pieces) this.place(piece, this.shown[piece], this.spin);
    this.flush();
  }

  // --- moves ----------------------------------------------------------------

  private startNext(now: number): void {
    const next = this.queue.shift();
    if (!next) return;
    const { move, after } = next;
    const axis = this.puzzle.axes[move.axis];
    // The short way round: three quarter turns clockwise are shown as one the other way.
    const steps = move.turns <= axis.order / 2 ? move.turns : move.turns - axis.order;
    this.turning = {
      axis: this.axisDirection[move.axis],
      pieces: this.piecesInLayers(move.axis, move.from, move.to),
      from: 0,
      // A move's turns are clockwise seen from the positive end: a negative angle about the axis.
      to: -steps * THREE.MathUtils.degToRad(axis.turnAngle),
      startedAt: now,
      // Catch up when moves are coming in faster than they can be shown.
      duration: Math.max(MIN_TURN_MS, TURN_MS / (this.queue.length + 1)),
      done: () => {
        this.shown = after;
        this.placeAll();
      },
    };
  }

  private stepTurning(now: number): boolean {
    if (!this.turning && !this.drag) this.startNext(now);
    const turning = this.turning;
    if (!turning) return false;
    const progress = Math.min(1, (now - turning.startedAt) / turning.duration);
    if (progress >= 1) {
      this.turning = null;
      turning.done();
      if (!this.drag) this.startNext(now);
    } else {
      this.spinPieces(turning.pieces, turning.axis, turning.from + (turning.to - turning.from) * easeInOut(progress));
    }
    return true;
  }

  // --- dragging -------------------------------------------------------------

  /** The piece under a point of the canvas and where on it, or null if the point misses the puzzle. */
  private pick(clientX: number, clientY: number): { piece: number; point: THREE.Vector3; normal: THREE.Vector3 } | null {
    const box = this.canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, -(((clientY - box.top) / box.height) * 2 - 1));
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, this.camera);
    const { origin, direction } = raycaster.ray;
    let best: { piece: number; point: THREE.Vector3; normal: THREE.Vector3; along: number } | null = null;
    for (const face of this.faces) {
      const facing = face.normal.dot(direction);
      if (facing >= -1e-6) continue; // turned away from the camera
      const along = (face.distance - face.normal.dot(origin)) / facing;
      if (along <= 0 || (best && along >= best.along)) continue;
      const point = origin.clone().addScaledVector(direction, along);
      // The sticker place whose cell of the face's grid the point is in. In none: the ray crosses this face's
      // plane beside the puzzle, however close to its edge.
      let nearest = -1;
      for (const site of face.sites) {
        const offset = this.pickOffset.subVectors(point, this.sitePoint[site]);
        if (Math.abs(offset.dot(face.across)) <= face.half && Math.abs(offset.dot(face.up)) <= face.half) {
          nearest = site;
          break;
        }
      }
      if (nearest >= 0 && this.siteOwner[nearest] >= 0) best = { piece: this.siteOwner[nearest], point, normal: face.normal, along };
    }
    return best;
  }

  /** Where a point of the puzzle is on the canvas, in pixels. */
  private toScreen(point: THREE.Vector3): THREE.Vector2 {
    const projected = point.clone().project(this.camera);
    const box = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((projected.x + 1) / 2) * box.width, ((1 - projected.y) / 2) * box.height);
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.pointers.add(event.pointerId);
    if (this.pointers.size > 1) {
      // A second finger: this is a camera gesture, not a turn.
      this.cancelDrag();
      return;
    }
    if (this.locked || event.button !== 0 || this.turning || this.queue.length > 0) return;
    const hit = this.pick(event.clientX, event.clientY);
    if (!hit) return;

    // The layers that hold the piece and turn about an axis lying in the touched face.
    const candidates: Drag['candidates'][number][] = [];
    this.axisDirection.forEach((direction, index) => {
      if (Math.abs(direction.dot(hit.normal)) > 0.999) return; // would spin the piece under the finger, not carry it
      const layer = this.puzzle.poseLayer[index][this.shown[hit.piece]];
      // Where the turn carries the touched point across the face it is on (not the part that swings out of it).
      const [tx, ty, tz] = alongFace(
        tangent([direction.x, direction.y, direction.z], [hit.point.x, hit.point.y, hit.point.z]),
        [hit.normal.x, hit.normal.y, hit.normal.z],
      );
      // A short step in that direction, seen on the screen, scaled up to one radian.
      const step = 0.01;
      const from = this.toScreen(hit.point);
      const to = this.toScreen(hit.point.clone().add(new THREE.Vector3(tx, ty, tz).multiplyScalar(step)));
      candidates.push({
        axis: index,
        layer,
        screen: [(to.x - from.x) / step, (to.y - from.y) / step],
        pieces: this.piecesInLayers(index, layer, layer),
      });
    });
    if (candidates.length === 0) return;
    this.drag = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY, candidates, chosen: -1, angle: 0 };
    this.viewReset = null;
    // The camera controls see this press next; switched off, they ignore it.
    this.controls.enabled = false;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointer) return;
    const moved: [number, number] = [event.clientX - drag.startX, event.clientY - drag.startY];
    if (drag.chosen < 0) drag.chosen = chooseCandidate(drag.candidates, moved);
    if (drag.chosen < 0) return;
    const candidate = drag.candidates[drag.chosen];
    drag.angle = dragAngle(candidate, moved);
    this.spinPieces(candidate.pieces, this.axisDirection[candidate.axis], drag.angle);
  };

  private onPointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointer) return;
    this.drag = null;
    this.controls.enabled = true;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (drag.chosen < 0) return;

    // Come to rest on the nearest whole turn; if that is a move, make it.
    const candidate = drag.candidates[drag.chosen];
    const axis = this.puzzle.axes[candidate.axis];
    const rest = snapAngle(drag.angle, axis.order);
    const move: PuzzleMove | null = rest.turns === 0 ? null : { axis: candidate.axis, from: candidate.layer, to: candidate.layer, turns: rest.turns };
    this.turning = {
      axis: this.axisDirection[candidate.axis],
      pieces: candidate.pieces,
      from: drag.angle,
      to: rest.restAngle,
      startedAt: performance.now(),
      duration: SETTLE_MS,
      done: () => {
        if (move) this.shown = applyMove(this.puzzle, this.shown, move);
        this.placeAll();
        if (move) this.options.onMove?.(move);
      },
    };
  };

  /** Drop a drag in progress and put its layer back. */
  private cancelDrag(): void {
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    this.controls.enabled = true;
    if (this.canvas.hasPointerCapture(drag.pointer)) this.canvas.releasePointerCapture(drag.pointer);
    this.placeAll();
  }

  // --- camera ---------------------------------------------------------------

  private onOrbitStart = (): void => {
    // Grabbing the view takes over from a view reset in progress.
    this.viewReset = null;
  };

  private stepViewReset(now: number): boolean {
    if (!this.viewReset) return false;
    const progress = Math.min(1, (now - this.viewReset.startedAt) / RESET_VIEW_MS);
    const target = DEFAULT_VIEW.clone().multiplyScalar(this.distance);
    const position = this.viewReset.from.clone().lerp(target, easeInOut(progress));
    // Stay on the sphere around the puzzle instead of cutting through it.
    if (position.lengthSq() < 1e-6) position.set(0, 1, 0);
    this.camera.position.copy(position.setLength(this.distance));
    this.camera.lookAt(0, 0, 0);
    if (progress >= 1) this.viewReset = null;
    return true;
  }

  private resize(): void {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height);
    const aspect = width / height;
    this.camera.aspect = aspect;
    // In a narrow view, back away so the puzzle still fits side to side.
    this.distance = this.baseDistance / Math.min(1, aspect);
    this.camera.position.setLength(this.distance);
    this.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const turning = this.stepTurning(now);
    const resetting = this.stepViewReset(now);
    const orbiting = this.controls.update();
    const active = turning || resetting || orbiting || this.drag !== null;
    if (active || this.needsRender) {
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
    // Time between frames, counted only while something is moving from one frame to the next.
    if (active && this.lastActiveTick > 0 && this.frameTimes.length < 20_000) this.frameTimes.push(now - this.lastActiveTick);
    this.lastActiveTick = active ? now : 0;
  };
}
