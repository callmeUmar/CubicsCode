/**
 * Minimal types for the untyped `cubejs` package. In the app it is reached only
 * through src/cube3x3/solver.ts; tests and dev scripts also use it directly.
 */
declare module 'cubejs' {
  export default class Cube {
    constructor();
    static initSolver(): void;
    static fromString(facelets: string): Cube;
    move(algorithm: string): this;
    asString(): string;
    isSolved(): boolean;
    solve(maxDepth?: number): string;
  }
}
