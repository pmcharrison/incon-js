export type Spectrum = {
  frequency: number[];
  amplitude: number[];
};

export type ChordInput = number[] | string;
export type SpectrumInput = Spectrum | [number[], number[]];
export type RoughnessInput = ChordInput | SpectrumInput;

function normalizeChord(midi: number[]): number[] {
  return Array.from(new Set(midi)).sort((a, b) => a - b);
}

export function parseChordInput(input: ChordInput): number[] {
  if (Array.isArray(input)) {
    return normalizeChord(input.map(Number));
  }

  return normalizeChord(
    input
      .trim()
      .split(/\s+/)
      .filter((token) => token.length > 0)
      .map((token) => Number(token))
  );
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function expandMidiToSpectrum(
  midiInput: ChordInput,
  numHarmonics: number,
  rollOff: number
): Spectrum {
  const midi = parseChordInput(midiInput);
  const frequency: number[] = [];
  const amplitude: number[] = [];

  for (const note of midi) {
    const fundamental = midiToFrequency(note);
    for (let harmonic = 1; harmonic <= numHarmonics; harmonic += 1) {
      frequency.push(fundamental * harmonic);
      amplitude.push(1 / Math.pow(harmonic, rollOff));
    }
  }

  return { frequency, amplitude };
}
