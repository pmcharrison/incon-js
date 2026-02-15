import { describe, expect, it } from "vitest";
import { periodLengthRelative, periodicityScore, waveformFromSpectrum } from "../src/analysis.js";
import { smoothLogPeriodicity } from "../src/stolzenburg.js";

describe("periodLengthRelative", () => {
  it("returns exponentiated smooth log periodicity", () => {
    const chord = [60, 64, 67];
    expect(periodLengthRelative(chord)).toBeCloseTo(Math.pow(2, smoothLogPeriodicity(chord)), 12);
  });
});

describe("periodicityScore", () => {
  it("matches periodLengthRelative as a compatibility alias", () => {
    const chord = [60, 64, 67];
    expect(periodicityScore(chord)).toBeCloseTo(periodLengthRelative(chord), 12);
  });
});

describe("waveformFromSpectrum", () => {
  it("generates expected samples for a 1 Hz sine wave", () => {
    const waveform = waveformFromSpectrum([[1], [1]], {
      sampleRate: 4,
      lengthSec: 1
    });

    expect(waveform.time).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(waveform.amplitude.map((x) => Number(x.toFixed(6)) + 0)).toEqual([0, 1, 0, -1, 0]);
  });

  it("accepts object-style spectrum input", () => {
    const waveform = waveformFromSpectrum(
      {
        frequency: [440, 880],
        amplitude: [1, 0.5]
      },
      { sampleRate: 1000, lengthSec: 0.01 }
    );

    expect(waveform.time.length).toBe(11);
    expect(waveform.amplitude.length).toBe(11);
  });

  it("validates input options", () => {
    expect(() => waveformFromSpectrum([[440], [1]], { sampleRate: 0 })).toThrow(
      "sampleRate must be a positive finite number"
    );
    expect(() => waveformFromSpectrum([[440], [1]], { lengthSec: 0 })).toThrow(
      "lengthSec must be a positive finite number"
    );
  });
});
