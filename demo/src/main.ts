import abcjs from "abcjs";
import Plotly from "plotly.js-dist-min";
import {
  expandMidiToSpectrum,
  parseChordInput,
  periodicityScore,
  roughnessHutch,
  waveformFromSpectrum
} from "incon-js";
import { sections, type PanelId } from "./sections";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";

type HistoryRow = {
  chord: string;
  roughness: number;
  periodicity: number;
};

const chordInput = document.querySelector<HTMLInputElement>("#chord-input");
const analysisForm = document.querySelector<HTMLFormElement>("#analysis-form");
const resetHistoryBtn = document.querySelector<HTMLButtonElement>("#reset-history-btn");
const roughnessValue = document.querySelector<HTMLElement>("#roughness-value");
const periodicityValue = document.querySelector<HTMLElement>("#periodicity-value");
const historyBody = document.querySelector<HTMLElement>("#history-body");
const errorMessage = document.querySelector<HTMLElement>("#error-message");
const sectionContent = document.querySelector<HTMLElement>("#section-content");
const prevSectionBtn = document.querySelector<HTMLButtonElement>("#prev-section-btn");
const nextSectionBtn = document.querySelector<HTMLButtonElement>("#next-section-btn");
const headerSectionTitle = document.querySelector<HTMLElement>("#header-section-title");
const footerSectionIndex = document.querySelector<HTMLElement>("#footer-section-index");

const panelElements: Record<PanelId, HTMLElement | null> = {
  controls: document.querySelector<HTMLElement>("#panel-controls"),
  metrics: document.querySelector<HTMLElement>("#panel-metrics"),
  currentVisualisation: document.querySelector<HTMLElement>("#panel-current-visualisation"),
  examples: document.querySelector<HTMLElement>("#panel-examples"),
  history: document.querySelector<HTMLElement>("#panel-history")
};

if (
  !chordInput ||
  !analysisForm ||
  !resetHistoryBtn ||
  !roughnessValue ||
  !periodicityValue ||
  !historyBody ||
  !errorMessage ||
  !sectionContent ||
  !prevSectionBtn ||
  !nextSectionBtn ||
  !headerSectionTitle ||
  !footerSectionIndex
) {
  throw new Error("missing required DOM nodes");
}

if (Object.values(panelElements).some((element) => !element)) {
  throw new Error("missing required panel nodes");
}

const notationTarget = document.querySelector<HTMLElement>("#notation");
if (!notationTarget) {
  throw new Error("missing notation target");
}

const waveformChartTarget = document.querySelector<HTMLElement>("#waveform-chart");
const spectrumChartTarget = document.querySelector<HTMLElement>("#spectrum-chart");
const currentWaveformTab = document.querySelector<HTMLButtonElement>("#current-waveform-tab");
const currentSpectrumTab = document.querySelector<HTMLButtonElement>("#current-spectrum-tab");
const currentWaveformPanel = document.querySelector<HTMLElement>("#current-waveform-panel");
const currentSpectrumPanel = document.querySelector<HTMLElement>("#current-spectrum-panel");
if (
  !waveformChartTarget ||
  !spectrumChartTarget ||
  !currentWaveformTab ||
  !currentSpectrumTab ||
  !currentWaveformPanel ||
  !currentSpectrumPanel
) {
  throw new Error("missing current plot targets");
}

const historyRows: HistoryRow[] = [];

function setCurrentVisualisationTab(tab: "waveform" | "spectrum"): void {
  const waveformActive = tab === "waveform";
  currentWaveformTab.classList.toggle("active", waveformActive);
  currentWaveformTab.setAttribute("aria-selected", String(waveformActive));
  currentWaveformPanel.hidden = !waveformActive;

  currentSpectrumTab.classList.toggle("active", !waveformActive);
  currentSpectrumTab.setAttribute("aria-selected", String(!waveformActive));
  currentSpectrumPanel.hidden = waveformActive;
}

function sectionHash(slug: string): string {
  return `#/${slug}`;
}

function currentSlugFromHash(): string {
  if (!location.hash.startsWith("#/")) {
    return sections[0].slug;
  }
  return location.hash.slice(2);
}

function sectionIndexFromHash(): number {
  const index = sections.findIndex((section) => section.slug === currentSlugFromHash());
  return index >= 0 ? index : 0;
}

function renderSection(index: number): void {
  const section = sections[index];
  sectionContent.innerHTML = section.contentHtml;

  const visiblePanels = new Set(section.panels);
  for (const [panelId, panelElement] of Object.entries(panelElements) as [
    PanelId,
    HTMLElement
  ][]) {
    panelElement.hidden = !visiblePanels.has(panelId);
  }

  headerSectionTitle.textContent = section.title;
  footerSectionIndex.textContent = `${index + 1}/${sections.length}`;
  prevSectionBtn.disabled = index === 0;
  nextSectionBtn.disabled = index === sections.length - 1;
}

function navigateToIndex(index: number): void {
  const clamped = Math.max(0, Math.min(sections.length - 1, index));
  location.hash = sectionHash(sections[clamped].slug);
}

function renderCurrentRoute(): void {
  const index = sectionIndexFromHash();
  const slug = currentSlugFromHash();
  if (slug !== sections[index].slug) {
    location.replace(sectionHash(sections[index].slug));
    return;
  }
  renderSection(index);
}

function formatNumber(value: number): string {
  return value.toFixed(3);
}

function midiToAbcNote(midi: number): string {
  const pitchClasses = ["C", "^C", "D", "^D", "E", "F", "^F", "G", "^G", "A", "^A", "B"];
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  const octave = Math.floor((Math.round(midi) - 12) / 12);
  const raw = pitchClasses[pc];
  const accidental = raw.startsWith("^") ? "^" : "";
  const letter = accidental ? raw.slice(1) : raw;

  if (octave <= 4) {
    return `${accidental}${letter}${",".repeat(4 - octave)}`;
  }

  const lowered = letter.toLowerCase();
  return `${accidental}${lowered}${"'".repeat(Math.max(0, octave - 5))}`;
}

function renderNotation(chord: number[]): void {
  const abcChord = `[${chord.map(midiToAbcNote).join("")}]`;
  const abc = `X:1\nL:1/1\nM:none\nK:C\n${abcChord}|`;
  abcjs.renderAbc(notationTarget, abc, { responsive: "resize", staffwidth: 520 });
}

function renderWaveformChart(
  target: HTMLElement,
  title: string,
  time: number[],
  amplitude: number[]
): void {
  void Plotly.react(
    target,
    [
      {
        type: "scatter",
        mode: "lines",
        name: title,
        x: time,
        y: amplitude,
        line: { color: "#2563eb", width: 1 }
      }
    ],
    {
      title,
      height: 230,
      margin: { l: 48, r: 16, t: 32, b: 44 },
      xaxis: { title: "Time (s)" },
      yaxis: { title: "Amplitude" }
    },
    { responsive: true, displayModeBar: false }
  );
}

function renderSpectrumChart(
  target: HTMLElement,
  title: string,
  frequency: number[],
  amplitude: number[]
): void {
  void Plotly.react(
    target,
    [
      {
        type: "scatter",
        mode: "lines+markers",
        name: title,
        x: frequency,
        y: amplitude,
        line: { color: "#dc2626", width: 1 },
        marker: { color: "#dc2626", size: 4 }
      }
    ],
    {
      title,
      height: 230,
      margin: { l: 48, r: 16, t: 32, b: 44 },
      xaxis: { title: "Frequency (Hz)" },
      yaxis: { title: "Amplitude" }
    },
    { responsive: true, displayModeBar: false }
  );
}

function parseChordOrThrow(rawValue: string): number[] {
  const chord = parseChordInput(rawValue).map((value) => Number(value));
  if (chord.length === 0 || chord.some((note) => !Number.isFinite(note))) {
    throw new Error("please enter a space-separated MIDI chord (for example: 60 64 67)");
  }
  return chord;
}

function sampleRateForVisualization(lengthSec: number): number {
  const maxPoints = 2500;
  const inferred = Math.floor(maxPoints / lengthSec);
  return Math.max(1000, Math.min(44100, inferred));
}

function renderHistoryTable(): void {
  historyBody.innerHTML = "";
  for (const row of historyRows) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${row.chord}</td><td>${formatNumber(row.roughness)}</td><td>${formatNumber(row.periodicity)}</td>`;
    historyBody.appendChild(tr);
  }
}

function analyzeCurrentChord(
  options: {
    addToHistory?: boolean;
  } = {}
): void {
  const chord = parseChordOrThrow(chordInput.value);
  const numHarmonics = 11;
  const waveformLengthSec = 0.5;
  const sampleRate = sampleRateForVisualization(waveformLengthSec);
  const spectrum = expandMidiToSpectrum(chord, numHarmonics, 1);
  const waveform = waveformFromSpectrum(spectrum, { lengthSec: waveformLengthSec, sampleRate });
  const roughness = roughnessHutch(chord, { numHarmonics, rollOff: 1 });
  const periodicity = periodicityScore(chord);

  roughnessValue.textContent = formatNumber(roughness);
  periodicityValue.textContent = formatNumber(periodicity);

  renderNotation(chord);

  renderWaveformChart(waveformChartTarget, "Waveform", waveform.time, waveform.amplitude);
  renderSpectrumChart(spectrumChartTarget, "Spectrum", spectrum.frequency, spectrum.amplitude);

  if (options.addToHistory ?? true) {
    historyRows.push({
      chord: chord.join(" "),
      roughness,
      periodicity
    });
    renderHistoryTable();
  }
}

function renderExamplePair(
  wavePlotId: string,
  specPlotId: string,
  chord: number[],
  label: string,
  waveformLengthSec: number,
  waveHarmonics: number,
  spectrumHarmonics: number
): void {
  const wavePlot = document.querySelector<HTMLElement>(wavePlotId);
  const specPlot = document.querySelector<HTMLElement>(specPlotId);
  if (!wavePlot || !specPlot) {
    throw new Error(`missing example plot target for ${label}`);
  }

  const waveSpectrum = expandMidiToSpectrum(chord, waveHarmonics, 1);
  const waveform = waveformFromSpectrum(waveSpectrum, {
    lengthSec: waveformLengthSec,
    sampleRate: sampleRateForVisualization(waveformLengthSec)
  });
  const specSpectrum = expandMidiToSpectrum(chord, spectrumHarmonics, 1);

  renderWaveformChart(wavePlot, `${label} waveform`, waveform.time, waveform.amplitude);
  renderSpectrumChart(specPlot, `${label} spectrum`, specSpectrum.frequency, specSpectrum.amplitude);
}

function renderNotebookExamples(): void {
  renderExamplePair(
    "#ex-wave-minor-second",
    "#ex-spectrum-minor-second",
    [60, 61],
    "Minor second",
    0.5,
    11,
    11
  );
  renderExamplePair(
    "#ex-wave-perfect-fifth",
    "#ex-spectrum-perfect-fifth",
    [60, 67],
    "Perfect fifth",
    0.5,
    11,
    11
  );
  renderExamplePair(
    "#ex-wave-octave",
    "#ex-spectrum-octave",
    [60, 72],
    "Octave",
    0.01,
    1,
    11
  );
  renderExamplePair(
    "#ex-wave-major-third",
    "#ex-spectrum-major-third",
    [60, 64],
    "Major third",
    0.1,
    1,
    11
  );
}

function setError(message: string | null): void {
  if (!message) {
    errorMessage.hidden = true;
    errorMessage.textContent = "";
    return;
  }

  errorMessage.hidden = false;
  errorMessage.textContent = message;
}

function runAnalysisSafely(): void {
  try {
    analyzeCurrentChord();
    setError(null);
  } catch (error) {
    setError(error instanceof Error ? error.message : "unexpected error");
  }
}

analysisForm.addEventListener("submit", (event) => {
  event.preventDefault();
  runAnalysisSafely();
});

chordInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") {
    return;
  }
  event.preventDefault();
  runAnalysisSafely();
});

chordInput.addEventListener("blur", () => {
  runAnalysisSafely();
});

resetHistoryBtn.addEventListener("click", () => {
  historyRows.length = 0;
  renderHistoryTable();
});

prevSectionBtn.addEventListener("click", () => {
  navigateToIndex(sectionIndexFromHash() - 1);
});

nextSectionBtn.addEventListener("click", () => {
  navigateToIndex(sectionIndexFromHash() + 1);
});

window.addEventListener("hashchange", () => {
  renderCurrentRoute();
});

renderNotebookExamples();
analyzeCurrentChord({ addToHistory: false });
setCurrentVisualisationTab("waveform");

currentWaveformTab.addEventListener("click", () => {
  setCurrentVisualisationTab("waveform");
});

currentSpectrumTab.addEventListener("click", () => {
  setCurrentVisualisationTab("spectrum");
});

if (!location.hash) {
  navigateToIndex(0);
} else {
  renderCurrentRoute();
}
