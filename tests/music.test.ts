import { describe, expect, it } from "vitest";
import { periodLengthRelative, periodicityScore } from "../src/analysis.js";
import { parseChordInput } from "../src/music.js";
import { smoothLogPeriodicity } from "../src/stolzenburg.js";

describe("parseChordInput", () => {
  it("parses whitespace-delimited MIDI notes", () => {
    expect(parseChordInput("60 64 67")).toEqual([60, 64, 67]);
  });

  it("removes duplicates and sorts in ascending order", () => {
    expect(parseChordInput("67 60 64 60 67")).toEqual([60, 64, 67]);
    expect(parseChordInput([72, 60, 60, 67])).toEqual([60, 67, 72]);
  });
});

describe("periodLengthRelative", () => {
  it("matches exponentiated smooth log periodicity", () => {
    const chord = [60, 64, 67];
    const expected = Math.pow(2, smoothLogPeriodicity(chord));
    expect(periodLengthRelative(chord)).toBeCloseTo(expected, 12);
  });

  it("keeps periodicityScore behavior aligned with periodLengthRelative", () => {
    const chord = [60, 64, 67];
    expect(periodicityScore(chord)).toBeCloseTo(periodLengthRelative(chord), 12);
  });
});
