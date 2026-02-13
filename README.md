# incon-js

TypeScript port of selected consonance functions from `incon`:

- Hutchinson and Knopoff (1978) roughness
- Stolzenburg (2015) smoothed log periodicity

## Install

```bash
npm install
```

## Run tests

```bash
npm test
```

## Run the HTML demo

```bash
npm run demo
```

Build a production bundle for the demo:

```bash
npm run demo:build
```

## Usage

```ts
import {
  expandMidiToSpectrum,
  hutchCbw,
  hutchG,
  parseChordInput,
  periodicityScore,
  roughnessHutch,
  smoothLogPeriodicity,
  waveformFromSpectrum
} from "./src/index.js";

// Hutchinson and Knopoff (1978)
const cbw = hutchCbw(400, 440);
const g = hutchG(0.5, { cbwCutOff: 1.2 });
const roughness = roughnessHutch("60 64 67", { numHarmonics: 11 });

// Stolzenburg (2015)
const periodicity = smoothLogPeriodicity([0, 3, 7]);
const uiScore = periodicityScore([60, 64, 67]);

const chord = parseChordInput("60 64 67");
const spectrum = expandMidiToSpectrum(chord, 11, 1);
const waveform = waveformFromSpectrum(spectrum, { lengthSec: 0.05 });

console.log({ cbw, g, roughness, periodicity, uiScore, waveform });
```

## Notes

- `roughnessHutch()` accepts either MIDI input (`number[]` or space-separated `string`) or an explicit spectrum (`{ frequency, amplitude }`).
- The Stolzenburg regression fixture is in `tests/fixtures/stolz15-data-formatted.csv`.
- The demo app lives in `demo/` and reproduces the notebook-style consonance workflow in the browser.
