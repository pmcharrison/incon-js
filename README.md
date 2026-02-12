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

## Usage

```ts
import {
  hutchCbw,
  hutchG,
  roughnessHutch,
  smoothLogPeriodicity
} from "./src/index.js";

// Hutchinson and Knopoff (1978)
const cbw = hutchCbw(400, 440);
const g = hutchG(0.5, { cbwCutOff: 1.2 });
const roughness = roughnessHutch("60 64 67", { numHarmonics: 11 });

// Stolzenburg (2015)
const periodicity = smoothLogPeriodicity([0, 3, 7]);

console.log({ cbw, g, roughness, periodicity });
```

## Notes

- `roughnessHutch()` accepts either MIDI input (`number[]` or space-separated `string`) or an explicit spectrum (`{ frequency, amplitude }`).
- The Stolzenburg regression fixture is in `tests/fixtures/stolz15-data-formatted.csv`.
