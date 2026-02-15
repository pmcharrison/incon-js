import { describe, expect, it } from "vitest";
import { parseChordInput } from "../src/music.js";

describe("parseChordInput", () => {
  it("parses whitespace-delimited MIDI notes", () => {
    expect(parseChordInput("60 64 67")).toEqual([60, 64, 67]);
  });

  it("removes duplicates and sorts in ascending order", () => {
    expect(parseChordInput("67 60 64 60 67")).toEqual([60, 64, 67]);
    expect(parseChordInput([72, 60, 60, 67])).toEqual([60, 67, 72]);
  });
});
