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

From the project root:

```bash
npm install   # if you haven't already
npm run demo -- --host 127.0.0.1 --port 4173
```

Open **<http://127.0.0.1:4173/>** in your browser.

**Quick usage:** Use the **Previous page** and **Next page** controls in the footer to move through the notebook-style narrative. On interactive sections, enter MIDI notes (e.g. `60 64 67`), set Harmonics and Wave sec, then click **Analyze chord** or press Enter. Use the preset buttons for example chords; use **Reset history** to clear the results table.

Narrative pages are authored as separate HTML files in `demo/src/pages/` and composed with shared snippets via `demo/src/shared-components.ts`.

To build and preview a production bundle:

```bash
npm run demo:build
npm run demo:preview -- --host 127.0.0.1 --port 4173
```

If the port is in use, pick another (e.g. `5174`) and open the URL shown in the terminal.

## Deploy to GitHub Pages

A CI workflow at `.github/workflows/deploy-pages.yml` builds `demo/` and deploys it on every push to `main`.

One-time setup in GitHub:

1. Go to **Settings -> Pages** for this repository.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.

After that, each push to `main` publishes the demo automatically.

## Usage

```ts
import {
  expandMidiToSpectrum,
  hutchCbw,
  hutchG,
  parseChordInput,
  periodLengthRelative,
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
const periodLength = periodLengthRelative([60, 64, 67]);
const legacyAlias = periodicityScore([60, 64, 67]);

const chord = parseChordInput("60 64 67");
const spectrum = expandMidiToSpectrum(chord, 11, 1);
const waveform = waveformFromSpectrum(spectrum, { lengthSec: 0.05 });

console.log({ cbw, g, roughness, periodicity, periodLength, legacyAlias, waveform });
```

## Notes

- `roughnessHutch()` accepts either MIDI input (`number[]` or space-separated `string`) or an explicit spectrum (`{ frequency, amplitude }`).
- The Stolzenburg regression fixture is in `tests/fixtures/stolz15-data-formatted.csv`.
- The demo app lives in `demo/` and reproduces the notebook-style consonance workflow in the browser.
