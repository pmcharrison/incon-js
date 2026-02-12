import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  doubleFraction,
  getRationalInterval,
  halfFraction,
  smoothLogPeriodicity,
  stolz15Fraction,
  stolz15Lcm
} from "../src/stolzenburg.js";

describe("stolz15Fraction", () => {
  it("matches reference examples from Stolzenburg", () => {
    expect(stolz15Fraction(1.059, 0.01)).toEqual([16, 15]);
    expect(stolz15Fraction(1.122, 0.01)).toEqual([9, 8]);
    expect(stolz15Fraction(1.189, 0.01)).toEqual([6, 5]);
    expect(stolz15Fraction(1.26, 0.01)).toEqual([5, 4]);
    expect(stolz15Fraction(1.335, 0.011)).toEqual([4, 3]);
    expect(stolz15Fraction(1.414, 0.011)).toEqual([7, 5]);
    expect(stolz15Fraction(1.498, 0.011)).toEqual([3, 2]);
    expect(stolz15Fraction(1.587, 0.011)).toEqual([8, 5]);
  });
});

describe("fraction operations", () => {
  it("doubles fractions", () => {
    expect(doubleFraction([3, 4])).toEqual([3, 2]);
    expect(doubleFraction([3, 7])).toEqual([6, 7]);
  });

  it("halves fractions", () => {
    expect(halfFraction([6, 5])).toEqual([3, 5]);
    expect(halfFraction([3, 7])).toEqual([3, 14]);
  });
});

describe("getRationalInterval", () => {
  it("matches reference values", () => {
    expect(getRationalInterval(0)).toEqual([1, 1]);
    expect(getRationalInterval(12)).toEqual([2, 1]);
    expect(getRationalInterval(-3)).toEqual([5, 6]);
    expect(getRationalInterval(-9)).toEqual([3, 5]);
    expect(getRationalInterval(-6)).toEqual([7, 10]);
  });
});

describe("stolz15Lcm", () => {
  it("computes least common multiple", () => {
    expect(stolz15Lcm([4, 6])).toBe(12);
    expect(stolz15Lcm([21, 6])).toBe(42);
    expect(stolz15Lcm([8, 9, 21])).toBe(504);
  });
});

describe("smoothLogPeriodicity", () => {
  it("matches spot checks from R tests", () => {
    expect(Number(smoothLogPeriodicity([0, 3, 9]).toFixed(1))).toBe(3.7);
    expect(smoothLogPeriodicity([48, 64, 67])).toBe(1);
    expect(smoothLogPeriodicity([0, 3, 7])).toBeCloseTo(Math.log2(10), 12);
    expect(Number(smoothLogPeriodicity([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).toFixed(1))).toBe(7.4);
  });

  it("matches fixture regression values", () => {
    const fixturePath = resolve(process.cwd(), "tests/fixtures/stolz15-data-formatted.csv");
    const content = readFileSync(fixturePath, "utf8");
    const lines = content.trim().split(/\r?\n/);
    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i];
      const quoted = line.startsWith("\"");
      const commaAfterChord = quoted ? line.indexOf("\",") : line.indexOf(",");
      const chordRaw = line
        .slice(0, commaAfterChord + (quoted ? 1 : 0))
        .replaceAll("\"", "")
        .trim();
      const expectedField = line
        .slice(commaAfterChord + (quoted ? 2 : 1))
        .split(",")[0]
        .trim();
      const values = chordRaw
        .replace("{", "")
        .replace("}", "")
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isFinite(v));
      const expected = Number(expectedField);

      expect(smoothLogPeriodicity(values)).toBeCloseTo(expected, 3);
    }
  });
});
