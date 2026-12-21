// F6c1: the parts of @3d-dice/dice-box-threejs the play screen uses (the package ships no types).
declare module "@3d-dice/dice-box-threejs" {
  type Rolled = { notation: string; total: number; sets: { type: string; rolls: { value: number; reason: string }[] }[] };
  export default class DiceBox {
    constructor(selector: string, config?: Record<string, unknown>);
    initialize(): Promise<void>;
    /** "1d20@17": dice that land on the numbers given. */
    roll(notation: string): Promise<Rolled>;
  }
}
