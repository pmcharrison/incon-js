import { describe, expect, it } from "vitest";
import { applyLinearFade, normalizePeak } from "../src/audio.js";

describe("applyLinearFade", () => {
  it("applies linear fade in and fade out", () => {
    const samples = [1, 1, 1, 1, 1, 1];
    const output = applyLinearFade(samples, 10, 0.2);

    expect(Array.from(output)).toEqual([0, 0.5, 1, 1, 0.5, 0]);
  });

  it("limits fade size for short waveforms", () => {
    const samples = [1, 1, 1];
    const output = applyLinearFade(samples, 1000, 1);

    expect(Array.from(output)).toEqual([0, 1, 0]);
  });

  it("validates fade options", () => {
    expect(() => applyLinearFade([0, 1], 0)).toThrow("sampleRate must be a positive finite number");
    expect(() => applyLinearFade([0, 1], 1000, -0.1)).toThrow(
      "fadeDurationSec must be a non-negative finite number"
    );
  });
});

describe("normalizePeak", () => {
  it("scales down samples above the target peak", () => {
    const output = normalizePeak([2, -1, 0.5], 0.5);

    expect(Array.from(output)).toEqual([0.5, -0.25, 0.125]);
  });

  it("does not scale when within target peak", () => {
    const output = normalizePeak([0.2, -0.3, 0.1], 0.5);

    expect(Array.from(output).map((x) => Number(x.toFixed(6)))).toEqual([0.2, -0.3, 0.1]);
  });

  it("validates targetPeak", () => {
    expect(() => normalizePeak([1], 0)).toThrow("targetPeak must be in the range (0, 1]");
    expect(() => normalizePeak([1], 1.1)).toThrow("targetPeak must be in the range (0, 1]");
  });
});
