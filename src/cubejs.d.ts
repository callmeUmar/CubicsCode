/**
 * Minimal types for the untyped `cubejs` package. In the app it is reached only
 * through src/cube3x3/solver.ts; tests and dev scripts also use it directly.
 */
declare module 'cubejs' {
  export default class Cube {
    constructor();
    /** Which corner piece is at each corner position, in the order URF UFL ULB UBR DFR DLF DBL DRB. */
    cp: number[];
    /** How the corner at each position is twisted: 0, 1 or 2. */
    co: number[];
    /** Which edge piece is at each edge position, in the order UR UF UL UB DR DF DL DB FR FL BL BR. */
    ep: number[];
    /** Whether the edge at each position is flipped: 0 or 1. */
    eo: number[];
    static initSolver(): void;
    static fromString(facelets: string): Cube;
    move(algorithm: string): this;
    asString(): string;
    isSolved(): boolean;
    solve(maxDepth?: number): string;
  }
}
