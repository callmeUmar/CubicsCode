/** Minimal types for the untyped `cubejs` package (used only by tests and dev scripts). */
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
