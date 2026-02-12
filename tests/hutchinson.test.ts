import { describe, expect, it } from "vitest";
import { hutchCbw, hutchG, roughnessHutch } from "../src/hutchinson.js";

describe("hutchG", () => {
  it("matches R reference values", () => {
    expect(Number(hutchG(1, { cbwCutOff: 1.2 }).toFixed(4))).toBe(0.0397);
    expect(Number(hutchG(0.5, { cbwCutOff: 1.2 }).toFixed(4))).toBe(0.5413);
    expect(Number(hutchG(1.5, { cbwCutOff: null }).toFixed(4))).toBe(0.0016);
    expect(Number(hutchG(1.5, { cbwCutOff: 1.2 }).toFixed(4))).toBe(0);
  });
});

describe("hutchCbw", () => {
  it("matches R reference values", () => {
    expect(Number(hutchCbw(400, 440).toFixed(3))).toBe(87.225);
    expect(Number(hutchCbw(400, 380).toFixed(3))).toBe(83.123);
  });
});

describe("roughnessHutch", () => {
  it("matches R roughness checks for MIDI input", () => {
    expect(roughnessHutch("60 61", { numHarmonics: 1 })).toBeCloseTo(0.499, 3);
    expect(roughnessHutch("69 70", { numHarmonics: 1 })).toBeCloseTo(0.491, 3);
    expect(roughnessHutch("60 61", { numHarmonics: 11 })).toBeCloseTo(0.484, 3);
    expect(roughnessHutch("60 64 67", { numHarmonics: 11 })).toBeCloseTo(0.12, 3);
    expect(roughnessHutch("60 63 67", { numHarmonics: 11 })).toBeCloseTo(0.13, 3);
  });

  it("supports custom dissonance function", () => {
    expect(
      roughnessHutch([60, 61], {
        dissonanceFunction: () => 0
      })
    ).toBe(0);
  });
});
