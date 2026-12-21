export interface RngStep {
  state: number;
  value: number;
}

/**
 * Advances the serialized mulberry32 state one step and returns a value in
 * [0, 1). Pure: the caller is responsible for storing the returned state.
 */
export function stepRng(state: number): RngStep {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: nextState, value };
}

export interface DieStep {
  die: number;
  state: number;
}

export function nextDie(state: number, faces = 6): DieStep {
  const step = stepRng(state);
  const die = 1 + Math.floor(step.value * faces);
  return { die, state: step.state };
}

export function rollD6(state: number): DieStep {
  return nextDie(state, 6);
}

export function createSeededRng(seed: number) {
  let current = seed >>> 0;
  return {
    next(): number {
      const step = stepRng(current);
      current = step.state;
      return step.value;
    },
    int(maxExclusive: number): number {
      return Math.floor(this.next() * maxExclusive);
    },
    getState(): number {
      return current;
    },
  };
}
