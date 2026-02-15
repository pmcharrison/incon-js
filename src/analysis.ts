import { type ChordInput, type Spectrum, type SpectrumInput } from "./music.js";
import { smoothLogPeriodicity } from "./stolzenburg.js";

export type Waveform = {
  time: number[];
  amplitude: number[];
};

export type WaveformOptions = {
  lengthSec?: number;
  sampleRate?: number;
};

function toSpectrum(input: SpectrumInput): Spectrum {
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

export function waveformFromSpectrum(
  input: SpectrumInput,
  options: WaveformOptions = {}
): Waveform {
  const spectrum = toSpectrum(input);
  const lengthSec = options.lengthSec ?? 0.05;
  const sampleRate = options.sampleRate ?? 44100;

  if (!Number.isFinite(lengthSec) || lengthSec <= 0) {
    throw new Error("lengthSec must be a positive finite number");
  }
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error("sampleRate must be a positive finite number");
  }
  if (spectrum.frequency.length !== spectrum.amplitude.length) {
    throw new Error("frequency and amplitude arrays must have the same length");
  }

  const numSamples = Math.floor(lengthSec * sampleRate) + 1;
  const time: number[] = new Array(numSamples);
  const amplitude: number[] = new Array(numSamples);
  const angularScale = 2 * Math.PI;

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    time[i] = t;

    let value = 0;
    for (let j = 0; j < spectrum.frequency.length; j += 1) {
      value += spectrum.amplitude[j] * Math.sin(angularScale * spectrum.frequency[j] * t);
    }
    amplitude[i] = value;
  }

  return { time, amplitude };
}

export function periodicityScore(input: ChordInput, d = 0.011): number {
  return periodLengthRelative(input, d);
}

export function periodLengthRelative(input: ChordInput, d = 0.011): number {
  return Math.pow(2, smoothLogPeriodicity(input, d));
}
