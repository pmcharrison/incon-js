import { parseChordInput, type ChordInput } from "./music.js";

export type Fraction = [number, number];
export type RationalChord = [number[], number[]];

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function lcmPair(a: number, b: number): number {
  if (a === 0 || b === 0) {
    return 0;
  }
  return Math.abs((a * b) / gcd(a, b));
}

export function stolz15Fraction(x: number, d: number, verbose = false): Fraction {
  const xMin = (1 - d) * x;
  const xMax = (1 + d) * x;
  let aL = Math.floor(x);
  let bL = 1;
  let aR = Math.floor(x) + 1;
  let bR = 1;
  let a = Math.round(x);
  let b = 1;

  while (a / b < xMin || xMax < a / b) {
    const x0 = 2 * x - a / b;
    if (x < a / b) {
      aR = a;
      bR = b;
      const k = Math.floor((x0 * bL - aL) / (aR - x0 * bR));
      aL = aL + k * aR;
      bL = bL + k * bR;
    } else {
      aL = a;
      bL = b;
      const k = Math.floor((aR - x0 * bR) / (x0 * bL - aL));
      aR = aR + k * aL;
      bR = bR + k * bL;
    }
    a = aL + aR;
    b = bL + bR;
    if (verbose) {
      // eslint-disable-next-line no-console
      console.log(`a = ${a}, b = ${b}`);
    }
  }

  return [a, b];
}

export function halfFraction(x: Fraction): Fraction {
  const [numerator, denominator] = x;
  if (numerator % 2 === 0) {
    return [numerator / 2, denominator];
  }
  return [numerator, denominator * 2];
}

export function doubleFraction(x: Fraction): Fraction {
  const [numerator, denominator] = x;
  if (denominator % 2 === 0) {
    return [numerator, denominator / 2];
  }
  return [numerator * 2, denominator];
}

export function getRationalInterval(x: number, d = 0.011): Fraction {
  let octave = Math.floor(x / 12);
  const pitchClass = ((x % 12) + 12) % 12;
  let res = stolz15Fraction(Math.pow(2, pitchClass / 12), d);
  while (octave !== 0) {
    if (octave < 0) {
      res = halfFraction(res);
      octave += 1;
    } else {
      res = doubleFraction(res);
      octave -= 1;
    }
  }
  return res;
}

export function stolz15Lcm(values: number[]): number {
  if (values.length === 0) {
    throw new Error("values must be non-empty");
  }
  return values.reduce((acc, value) => lcmPair(acc, value));
}

export function stolz15RationaliseChord(x: number[], d = 0.011): RationalChord {
  const numerators: number[] = [];
  const denominators: number[] = [];
  for (const y of x) {
    const [n, den] = getRationalInterval(y, d);
    numerators.push(n);
    denominators.push(den);
  }
  return [numerators, denominators];
}

export function relativePeriodicity(x: RationalChord): number {
  const [numerators, denominators] = x;
  if (numerators.length === 0 || denominators.length === 0) {
    throw new Error("rational chord must not be empty");
  }
  if (numerators.length !== denominators.length) {
    throw new Error("rational chord arrays must have the same length");
  }
  return (stolz15Lcm(denominators) * numerators[0]) / denominators[0];
}

export function smoothLogPeriodicity(input: ChordInput, d = 0.011): number {
  const chord = parseChordInput(input);
  if (chord.length === 0) {
    throw new Error("chord must not be empty");
  }

  const values: number[] = [];
  for (let i = 0; i < chord.length; i += 1) {
    const base = chord[i];
    const tmpChord = chord.map((note) => note - base);
    const periodicity = relativePeriodicity(stolz15RationaliseChord(tmpChord, d));
    values.push(Math.log2(periodicity));
  }

  return values.reduce((acc, value) => acc + value, 0) / values.length;
}
