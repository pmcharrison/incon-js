import {
  type ChordInput,
  expandMidiToSpectrum,
  type RoughnessInput,
  type Spectrum
} from "./music.js";

export type HutchOptions = {
  cbwCutOff?: number | null;
  a?: number;
  b?: number;
};

export type RoughnessHutchOptions = HutchOptions & {
  numHarmonics?: number;
  rollOff?: number;
  dissonanceFunction?: (f1: number, f2: number, options: Required<HutchOptions>) => number;
};

function getResolvedHutchOptions(options: HutchOptions = {}): Required<HutchOptions> {
  return {
    cbwCutOff: options.cbwCutOff === undefined ? 1.2 : options.cbwCutOff,
    a: options.a ?? 0.25,
    b: options.b ?? 2
  };
}

function isChordInput(input: RoughnessInput): input is ChordInput {
  return typeof input === "string" || Array.isArray(input) && (input.length === 0 || typeof input[0] === "number");
}

function toSpectrum(
  input: RoughnessInput,
  numHarmonics: number,
  rollOff: number
): Spectrum {
  if (isChordInput(input)) {
    return expandMidiToSpectrum(input, numHarmonics, rollOff);
  }

  if (Array.isArray(input)) {
    return {
      frequency: input[0].map(Number),
      amplitude: input[1].map(Number)
    };
  }

  return {
    frequency: input.frequency.map(Number),
    amplitude: input.amplitude.map(Number)
  };
}

export function hutchCbw(f1: number, f2: number): number {
  const meanF = (f1 + f2) / 2;
  return 1.72 * Math.pow(meanF, 0.65);
}

export function hutchY(f1: number, f2: number): number {
  const absFreqDiff = Math.abs(f1 - f2);
  const criticalBandwidth = hutchCbw(f1, f2);
  return absFreqDiff / criticalBandwidth;
}

export function hutchG(y: number, options: HutchOptions = {}): number {
  if (!Number.isFinite(y) || y < 0) {
    throw new Error("y must be a non-negative finite number");
  }

  const resolved = getResolvedHutchOptions(options);
  const base = (y / resolved.a) * Math.exp(1 - y / resolved.a);
  const value = Math.pow(base, resolved.b);
  if (resolved.cbwCutOff !== null && y > resolved.cbwCutOff) {
    return 0;
  }
  return value;
}

export function hutchDissonanceFunction(
  f1: number,
  f2: number,
  options: HutchOptions = {}
): number {
  return hutchG(hutchY(f1, f2), options);
}

export function roughnessHutch(
  input: RoughnessInput,
  options: RoughnessHutchOptions = {}
): number {
  const numHarmonics = options.numHarmonics ?? 11;
  const rollOff = options.rollOff ?? 1;
  const resolved = getResolvedHutchOptions(options);
  const dissonanceFunction = options.dissonanceFunction ?? hutchDissonanceFunction;
  const { frequency, amplitude } = toSpectrum(input, numHarmonics, rollOff);

  if (frequency.length !== amplitude.length) {
    throw new Error("frequency and amplitude arrays must have the same length");
  }
  if (frequency.length < 2) {
    return 0;
  }

  const denominator = amplitude.reduce((acc, value) => acc + value * value, 0);
  if (denominator === 0) {
    return 0;
  }

  let numerator = 0;
  for (let i = 0; i < frequency.length; i += 1) {
    for (let j = i + 1; j < frequency.length; j += 1) {
      numerator +=
        amplitude[i] *
        amplitude[j] *
        dissonanceFunction(frequency[i], frequency[j], resolved);
    }
  }

  return numerator / denominator;
}
