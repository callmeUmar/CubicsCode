/**
 * The 3D cube, drawn with three.js. It only displays: the engine owns the cube
 * state, and this class is told what to show.
 *
 *  - jumpTo(state)            redraw immediately
 *  - animateTurn(move, state) animate one face turn, then show `state`
 *  - resetView()              ease the camera back to the default angle
 *  - setView(rotation)        turn the whole cube, as if held (hand mode)
 *
 * Dragging orbits the camera and nothing else. There is no path from a drag to
 * the cube state.
 *
 * A turn is animated by spinning the nine cubies of that layer, then putting
 * them back where they were and repainting every sticker from the new state.
 * The picture is the same either way, and it means the view never has to track
 * which cubie went where.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FACES, FACE_NORMAL, STICKERS, inLayer, pieceKind, type Color, type CubeState, type Face, type Move } from '../engine';
import { STICKER_COLORS } from './colors';

/** Time for one face turn when nothing is waiting. */
const TURN_MS = 180;
/** Fastest a turn is allowed to go when moves are queued up. */
const MIN_TURN_MS = 70;
const RESET_VIEW_MS = 350;

/** Default camera direction: looking at the U, F and R faces. */
const DEFAULT_VIEW = new THREE.Vector3(0.62, 0.55, 0.86).normalize();
const FIELD_OF_VIEW = 35;
/** Camera distance at which the whole cube fits in a square view. */
const CAMERA_DISTANCE = 9.4;

const STICKER_SIZE = 0.86;
const STICKER_RADIUS = 0.1;
const BODY_COLOR = '#14161a';

/** How a sticker lying flat (facing +z) is turned to sit on each face, keeping letters upright. */
const FACE_ROTATION: Record<Face, [number, number, number]> = {
  F: [0, 0, 0],
  B: [0, Math.PI, 0],
  R: [0, Math.PI / 2, 0],
  L: [0, -Math.PI / 2, 0],
  U: [-Math.PI / 2, 0, 0],
  D: [Math.PI / 2, 0, 0],
};

/** A rotation as a unit quaternion (three.js's layout), so that callers need no 3D library. */
export interface Rotation {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

interface QueuedTurn {
  readonly move: Move;
  readonly after: CubeState;
}

interface ActiveTurn extends QueuedTurn {
  readonly startedAt: number;
  readonly duration: number;
  readonly axis: THREE.Vector3;
  readonly angle: number;
  readonly cubies: THREE.Object3D[];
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
  const geometry = new THREE.ShapeGeometry(shape, 4);
  // ShapeGeometry uses raw x/y as texture coordinates; stretch them to 0..1.
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / size + 0.5, position.getY(i) / size + 0.5);
  }
  return geometry;
}

/** A centre sticker carries its face letter, so the faces stay identifiable from any angle. */
function centerTexture(face: Face): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = STICKER_COLORS[face];
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.font = '600 64px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(face, 64, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export class CubeScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 100);
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;

  /** The whole cube: hand mode turns it as if held (setView). The camera is not moved. */
  private readonly cube = new THREE.Group();
  /** Holds the spinning layer during a turn. */
  private readonly pivot = new THREE.Group();
  private readonly cubies: { object: THREE.Group; home: readonly [number, number, number] }[] = [];
  /** Sticker meshes by engine sticker index (centres are not repainted). */
  private readonly stickerMeshes: (THREE.Mesh | null)[] = [];
  private readonly materials = {} as Record<Color, THREE.MeshBasicMaterial>;
  private readonly disposables: { dispose(): void }[] = [];

  private queue: QueuedTurn[] = [];
  private active: ActiveTurn | null = null;
  private viewReset: { from: THREE.Vector3; startedAt: number } | null = null;
  private distance = CAMERA_DISTANCE;
  private needsRender = true;
  private frame = 0;

  constructor(private readonly container: HTMLElement, initial: CubeState) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = this.renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', '3D view of the cube. Drag to look around it.');
    container.appendChild(canvas);

    this.buildCube();
    this.cube.add(this.pivot);
    this.scene.add(this.cube);
    this.paint(initial);

    this.camera.position.copy(DEFAULT_VIEW).multiplyScalar(this.distance);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.rotateSpeed = 0.9;
    this.controls.addEventListener('start', this.onDragStart);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.frame = requestAnimationFrame(this.tick);
  }

  /** Show `state` right away, dropping any turn still in progress. */
  jumpTo(state: CubeState): void {
    this.queue = [];
    this.finishActive();
    this.paint(state);
  }

  /** Animate `move`, ending on `after` (the engine's state once the move is applied). */
  animateTurn(move: Move, after: CubeState): void {
    this.queue.push({ move, after });
  }

  /** Ease the camera back to the default angle showing U, F and R. */
  resetView(): void {
    this.viewReset = { from: this.camera.position.clone(), startedAt: performance.now() };
  }

  /** Turn the whole cube, as if held in the hands: display only, never a move. No rotation = the cube as drawn today. */
  setView(rotation: Rotation): void {
    this.cube.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    this.needsRender = true;
  }

  /** Which way the camera looks, so hand mode can turn the cube about the screen's own directions. */
  cameraRotation(): Rotation {
    const { x, y, z, w } = this.camera.quaternion;
    return { x, y, z, w };
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.removeEventListener('start', this.onDragStart);
    this.controls.dispose();
    for (const item of this.disposables) item.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // --- building -----------------------------------------------------------

  private buildCube(): void {
    const bodyGeometry = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const bodyMaterial = new THREE.MeshBasicMaterial({ color: BODY_COLOR });
    const stickerGeometry = roundedSquare(STICKER_SIZE, STICKER_RADIUS);
    this.disposables.push(bodyGeometry, bodyMaterial, stickerGeometry);

    for (const face of FACES) {
      this.materials[face] = new THREE.MeshBasicMaterial({ color: STICKER_COLORS[face] });
      this.disposables.push(this.materials[face]);
    }

    const byPosition = new Map<string, THREE.Group>();
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue;
          const object = new THREE.Group();
          object.position.set(x, y, z);
          object.add(new THREE.Mesh(bodyGeometry, bodyMaterial));
          this.cube.add(object);
          this.cubies.push({ object, home: [x, y, z] });
          byPosition.set(`${x},${y},${z}`, object);
        }
      }
    }

    for (const sticker of STICKERS) {
      const isCenter = pieceKind(sticker.cubie) === 'center';
      let material: THREE.Material = this.materials[sticker.face];
      if (isCenter) {
        const texture = centerTexture(sticker.face);
        material = new THREE.MeshBasicMaterial({ map: texture });
        this.disposables.push(texture, material);
      }
      const mesh = new THREE.Mesh(stickerGeometry, material);
      const [nx, ny, nz] = sticker.normal;
      mesh.position.set(nx * 0.492, ny * 0.492, nz * 0.492);
      mesh.rotation.set(...FACE_ROTATION[sticker.face]);
      byPosition.get(sticker.cubie.join(','))!.add(mesh);
      this.stickerMeshes[sticker.index] = isCenter ? null : mesh;
    }
  }

  private paint(state: CubeState): void {
    this.stickerMeshes.forEach((mesh, index) => {
      if (mesh) mesh.material = this.materials[state[index]];
    });
    this.needsRender = true;
  }

  // --- turning ------------------------------------------------------------

  private startNext(now: number): void {
    const next = this.queue.shift();
    if (!next) return;
    const cubies = this.cubies.filter((c) => inLayer(c.home, next.move.face)).map((c) => c.object);
    for (const cubie of cubies) this.pivot.add(cubie);
    const [x, y, z] = FACE_NORMAL[next.move.face];
    // Clockwise seen from outside the face is a negative rotation about its outward axis.
    const quarterTurns = next.move.turns === 3 ? -1 : next.move.turns;
    this.active = {
      ...next,
      cubies,
      startedAt: now,
      // Catch up when moves are coming in faster than they can be shown.
      duration: Math.max(MIN_TURN_MS, TURN_MS / (this.queue.length + 1)),
      axis: new THREE.Vector3(x, y, z),
      angle: (-Math.PI / 2) * quarterTurns,
    };
  }

  /** Put the spinning layer back and show the state the turn ends on. */
  private finishActive(): void {
    if (!this.active) return;
    this.pivot.quaternion.identity();
    for (const cubie of this.active.cubies) this.cube.add(cubie);
    this.paint(this.active.after);
    this.active = null;
  }

  private stepTurn(now: number): boolean {
    if (!this.active) this.startNext(now);
    if (!this.active) return false;
    const progress = Math.min(1, (now - this.active.startedAt) / this.active.duration);
    if (progress >= 1) {
      this.finishActive();
      this.startNext(now);
    } else {
      this.pivot.quaternion.setFromAxisAngle(this.active.axis, this.active.angle * easeInOut(progress));
    }
    return true;
  }

  // --- camera -------------------------------------------------------------

  private onDragStart = (): void => {
    // Grabbing the cube takes over from a view reset in progress.
    this.viewReset = null;
  };

  private stepViewReset(now: number): boolean {
    if (!this.viewReset) return false;
    const progress = Math.min(1, (now - this.viewReset.startedAt) / RESET_VIEW_MS);
    const target = DEFAULT_VIEW.clone().multiplyScalar(this.distance);
    const position = this.viewReset.from.clone().lerp(target, easeInOut(progress));
    // Stay on the sphere around the cube instead of cutting through it.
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
    // In a narrow view, back away so the cube still fits side to side.
    this.distance = CAMERA_DISTANCE / Math.min(1, aspect);
    this.camera.position.setLength(this.distance);
    this.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const turning = this.stepTurn(now);
    const resetting = this.stepViewReset(now);
    const orbiting = this.controls.update();
    if (turning || resetting || orbiting || this.needsRender) {
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
  };
}
