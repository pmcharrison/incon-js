import abcjs from "abcjs";
import Plotly from "plotly.js-dist-min";
import {
  applyLinearFade,
  expandMidiToSpectrum,
  normalizePeak,
  parseChordInput,
  periodLengthRelative,
  roughnessHutch,
  waveformFromSpectrum
} from "incon-js";
import { sections, type PanelId } from "./sections";

type HistoryRow = {
  chord: string;
  roughness: number;
  periodicity: number;
};

const chordInput = document.querySelector<HTMLInputElement>("#chord-input");
const analysisForm = document.querySelector<HTMLFormElement>("#analysis-form");
const resetHistoryBtn = document.querySelector<HTMLButtonElement>("#reset-history-btn");
const playChordAudio = document.querySelector<HTMLAudioElement>("#play-chord-audio");
const roughnessValue = document.querySelector<HTMLElement>("#roughness-value");
const periodicityValue = document.querySelector<HTMLElement>("#periodicity-value");
const roughnessValueInline = document.querySelector<HTMLElement>("#roughness-value-inline");
const periodicityValueInline = document.querySelector<HTMLElement>("#periodicity-value-inline");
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
  !playChordAudio ||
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
const waveformZoomSlider = document.querySelector<HTMLInputElement>("#waveform-zoom-slider");
const waveformZoomTooltip = document.querySelector<HTMLElement>(".waveform-zoom-tooltip");
const currentWaveformTab = document.querySelector<HTMLButtonElement>("#current-waveform-tab");
const currentSpectrumTab = document.querySelector<HTMLButtonElement>("#current-spectrum-tab");
const currentWaveformPanel = document.querySelector<HTMLElement>("#current-waveform-panel");
const currentSpectrumPanel = document.querySelector<HTMLElement>("#current-spectrum-panel");
if (
  !waveformChartTarget ||
  !spectrumChartTarget ||
  !waveformZoomSlider ||
  !waveformZoomTooltip ||
  !currentWaveformTab ||
  !currentSpectrumTab ||
  !currentWaveformPanel ||
  !currentSpectrumPanel
) {
  throw new Error("missing current plot targets");
}

const historyRows: HistoryRow[] = [];
let currentWaveformForPlayback: { samples: number[]; sampleRate: number } | null = null;
let currentPlaybackAudioUrl: string | null = null;
const playbackGain = 0.6;
let currentWaveformDurationSec = 2;
let currentWaveformZoomMinSec = 0.01;
let currentWaveformZoomNormalized = 0;
let hasInitializedWaveformZoom = false;
let currentWaveformForChart: { time: number[]; amplitude: number[] } | null = null;
let currentSpectrumForChart: { frequency: number[]; amplitude: number[] } | null = null;
let pendingWaveformPlotResize = false;
let pendingSpectrumPlotResize = false;
let resizeFrameScheduled = false;
let waveformResizeRetryCount = 0;
let spectrumResizeRetryCount = 0;
const maxPlotResizeRetries = 6;

function isElementLaidOut(element: HTMLElement): boolean {
  return element.isConnected && element.getClientRects().length > 0;
}

function hasPlotOverspill(target: HTMLElement): boolean {
  const svgContainer = target.querySelector<HTMLElement>(".svg-container");
  if (!svgContainer) {
    return false;
  }
  const hostWidth = target.getBoundingClientRect().width;
  const svgWidth = svgContainer.getBoundingClientRect().width;
  return svgWidth - hostWidth > 1;
}

function resizePlotWithRetry(
  target: HTMLElement,
  pendingSetter: (pending: boolean) => void,
  retryCounterAccessor: {
    get: () => number;
    reset: () => void;
    increment: () => void;
  }
): void {
  void Plotly.Plots.resize(target);
  if (!hasPlotOverspill(target)) {
    pendingSetter(false);
    retryCounterAccessor.reset();
    return;
  }
  if (retryCounterAccessor.get() >= maxPlotResizeRetries) {
    pendingSetter(false);
    retryCounterAccessor.reset();
    return;
  }
  retryCounterAccessor.increment();
  pendingSetter(true);
  setTimeout(() => {
    schedulePendingPlotResizes();
  }, 32);
}

function flushPendingPlotResizes(): void {
  if (pendingWaveformPlotResize && isElementLaidOut(waveformChartTarget)) {
    resizePlotWithRetry(
      waveformChartTarget,
      (pending: boolean) => {
        pendingWaveformPlotResize = pending;
      },
      {
        get: () => waveformResizeRetryCount,
        reset: () => {
          waveformResizeRetryCount = 0;
        },
        increment: () => {
          waveformResizeRetryCount += 1;
        }
      }
    );
  }
  if (pendingSpectrumPlotResize && isElementLaidOut(spectrumChartTarget)) {
    resizePlotWithRetry(
      spectrumChartTarget,
      (pending: boolean) => {
        pendingSpectrumPlotResize = pending;
      },
      {
        get: () => spectrumResizeRetryCount,
        reset: () => {
          spectrumResizeRetryCount = 0;
        },
        increment: () => {
          spectrumResizeRetryCount += 1;
        }
      }
    );
  }
}

function schedulePendingPlotResizes(): void {
  if (resizeFrameScheduled) {
    return;
  }
  resizeFrameScheduled = true;
  requestAnimationFrame(() => {
    resizeFrameScheduled = false;
    flushPendingPlotResizes();
  });
}

function markCurrentPlotsForResize(): void {
  pendingWaveformPlotResize = true;
  pendingSpectrumPlotResize = true;
  schedulePendingPlotResizes();
}

function updateAudioPlayerSource(): void {
  playChordAudio.pause();
  if (currentPlaybackAudioUrl) {
    URL.revokeObjectURL(currentPlaybackAudioUrl);
    currentPlaybackAudioUrl = null;
  }
  if (!currentWaveformForPlayback || currentWaveformForPlayback.samples.length === 0) {
    playChordAudio.removeAttribute("src");
    playChordAudio.load();
    return;
  }
  const fadedSamples = applyLinearFade(
    currentWaveformForPlayback.samples,
    currentWaveformForPlayback.sampleRate
  );
  const playbackSamples = normalizePeak(Array.from(fadedSamples), 0.9);
  const wavBuffer = new ArrayBuffer(44 + playbackSamples.length * 2);
  const wavView = new DataView(wavBuffer);
  const writeAscii = (offset: number, value: string): void => {
    for (let index = 0; index < value.length; index += 1) {
      wavView.setUint8(offset + index, value.charCodeAt(index));
    }
  };
  writeAscii(0, "RIFF");
  wavView.setUint32(4, 36 + playbackSamples.length * 2, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  wavView.setUint32(16, 16, true);
  wavView.setUint16(20, 1, true);
  wavView.setUint16(22, 1, true);
  wavView.setUint32(24, currentWaveformForPlayback.sampleRate, true);
  wavView.setUint32(28, currentWaveformForPlayback.sampleRate * 2, true);
  wavView.setUint16(32, 2, true);
  wavView.setUint16(34, 16, true);
  writeAscii(36, "data");
  wavView.setUint32(40, playbackSamples.length * 2, true);
  for (let index = 0; index < playbackSamples.length; index += 1) {
    const clamped = clamp(playbackSamples[index] * playbackGain, -1, 1);
    const sample = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    wavView.setInt16(44 + index * 2, sample, true);
  }
  currentPlaybackAudioUrl = URL.createObjectURL(new Blob([wavBuffer], { type: "audio/wav" }));
  playChordAudio.src = currentPlaybackAudioUrl;
  playChordAudio.load();
}

function setCurrentVisualisationTab(tab: "waveform" | "spectrum"): void {
  const waveformActive = tab === "waveform";
  currentWaveformTab.classList.toggle("active", waveformActive);
  currentWaveformTab.setAttribute("aria-selected", String(waveformActive));
  currentWaveformPanel.hidden = !waveformActive;

  currentSpectrumTab.classList.toggle("active", !waveformActive);
  currentSpectrumTab.setAttribute("aria-selected", String(!waveformActive));
  currentSpectrumPanel.hidden = waveformActive;

  if (waveformActive) {
    renderCurrentWaveformFromState();
  } else {
    renderCurrentSpectrumFromState();
  }
  schedulePendingPlotResizes();
}

function routeFromHash(): { slug: string; params: URLSearchParams } {
  if (!location.hash.startsWith("#/")) {
    return { slug: sections[0].slug, params: new URLSearchParams() };
  }
  const hashRoute = location.hash.slice(2);
  const [rawSlug, rawQuery = ""] = hashRoute.split("?");
  const slug = rawSlug || sections[0].slug;
  return { slug, params: new URLSearchParams(rawQuery) };
}

function sectionHash(slug: string, params?: URLSearchParams): string {
  const query = params?.toString() ?? "";
  return query ? `#/${slug}?${query}` : `#/${slug}`;
}

function chordFromUrl(): string | null {
  const hashChord = routeFromHash().params.get("chord");
  const rawChord = hashChord ?? new URLSearchParams(location.search).get("chord");
  if (rawChord === null) {
    return null;
  }
  try {
    return parseChordOrThrow(rawChord).join(" ");
  } catch {
    return null;
  }
}

function setChordInUrl(chord: number[]): void {
  const route = routeFromHash();
  route.params.set("chord", chord.join(" "));
  const url = new URL(location.href);
  url.searchParams.delete("chord");
  url.hash = sectionHash(route.slug, route.params);
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  if (nextUrl !== currentUrl) {
    history.replaceState(null, "", nextUrl);
  }
}

function currentSlugFromHash(): string {
  return routeFromHash().slug;
}

function currentParamsFromHash(): URLSearchParams {
  return routeFromHash().params;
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
  if (section.defaultCurrentVisualisationTab) {
    setCurrentVisualisationTab(section.defaultCurrentVisualisationTab);
  }
}

function navigateToIndex(index: number): void {
  const clamped = Math.max(0, Math.min(sections.length - 1, index));
  location.hash = sectionHash(sections[clamped].slug, currentParamsFromHash());
}

function renderCurrentRoute(): void {
  const index = sectionIndexFromHash();
  const slug = currentSlugFromHash();
  if (slug !== sections[index].slug) {
    location.replace(sectionHash(sections[index].slug, currentParamsFromHash()));
    return;
  }
  renderSection(index);
  schedulePendingPlotResizes();
}

function formatNumber(value: number): string {
  return value.toFixed(3);
}

function interpolateRgb(start: [number, number, number], end: [number, number, number], t: number): string {
  const r = Math.round(start[0] + (end[0] - start[0]) * t);
  const g = Math.round(start[1] + (end[1] - start[1]) * t);
  const b = Math.round(start[2] + (end[2] - start[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function boundedGradientColor(value: number, min: number, max: number): string {
  const green: [number, number, number] = [22, 163, 74];
  const darkRed: [number, number, number] = [127, 29, 29];
  if (max <= min) {
    return interpolateRgb(green, darkRed, 0);
  }
  const normalized = clamp((value - min) / (max - min), 0, 1);
  return interpolateRgb(green, darkRed, normalized);
}

function setModelOutputValues(roughness: number, periodicity: number): void {
  const formattedRoughness = formatNumber(roughness);
  const formattedPeriodicity = formatNumber(periodicity);
  const roughnessColor = boundedGradientColor(roughness, 0, 0.9);
  const periodLengthColor = boundedGradientColor(periodicity, 1, 10);
  roughnessValue.textContent = formattedRoughness;
  roughnessValue.style.color = roughnessColor;
  periodicityValue.textContent = formattedPeriodicity;
  periodicityValue.style.color = periodLengthColor;
  if (roughnessValueInline) {
    roughnessValueInline.textContent = formattedRoughness;
    roughnessValueInline.style.color = roughnessColor;
  }
  if (periodicityValueInline) {
    periodicityValueInline.textContent = formattedPeriodicity;
    periodicityValueInline.style.color = periodLengthColor;
  }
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
  const hostWidth = notationTarget.getBoundingClientRect().width;
  const staffwidth = Math.max(220, Math.floor((Number.isFinite(hostWidth) ? hostWidth : 0) - 16));
  abcjs.renderAbc(notationTarget, abc, { responsive: "resize", staffwidth });
}

function renderWaveformChart(
  target: HTMLElement,
  title: string,
  time: number[],
  amplitude: number[],
  options: {
    zoomWindowSec?: number;
  } = {}
): void {
  const xaxis =
    options.zoomWindowSec && options.zoomWindowSec > 0
      ? {
          title: { text: "Time (seconds)" },
          range: [0, options.zoomWindowSec] as [number, number]
        }
      : {
          title: { text: "Time (seconds)" }
        };

  void Plotly.react(
    target,
    [
      {
        type: "scatter",
        mode: "lines",
        name: title,
        x: time,
        y: amplitude,
        line: { color: "#2563eb", width: 1 },
        hovertemplate: "%{x:.5f} s, %{y:.5f}<extra></extra>"
      }
    ],
    {
      title,
      height: 230,
      margin: { l: 48, r: 16, t: 32, b: 44 },
      xaxis,
      yaxis: { title: { text: "Amplitude" } }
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
  const idealizedFrequency: number[] = [];
  const idealizedAmplitude: number[] = [];
  const hoverFrequency: number[] = [];
  const hoverAmplitude: number[] = [];
  const hoverComponentAmplitude: number[] = [];
  const hoverSamplesPerLine = 40;
  for (let index = 0; index < frequency.length; index += 1) {
    const currentFrequency = frequency[index];
    const currentAmplitude = amplitude[index];
    if (!Number.isFinite(currentFrequency) || !Number.isFinite(currentAmplitude)) {
      continue;
    }
    idealizedFrequency.push(currentFrequency, currentFrequency, currentFrequency);
    idealizedAmplitude.push(0, currentAmplitude, 0);

    const sampledPoints =
      currentAmplitude > 0 ? Math.max(2, hoverSamplesPerLine) : 1;
    for (let sampleIndex = 0; sampleIndex < sampledPoints; sampleIndex += 1) {
      const t = sampledPoints > 1 ? sampleIndex / (sampledPoints - 1) : 0;
      hoverFrequency.push(currentFrequency);
      hoverAmplitude.push(currentAmplitude * t);
      hoverComponentAmplitude.push(currentAmplitude);
    }
  }

  void Plotly.react(
    target,
    [
      {
        type: "scatter",
        mode: "lines",
        name: title,
        x: idealizedFrequency,
        y: idealizedAmplitude,
        line: { color: "#dc2626", width: 1 },
        hovertemplate: "%{x:.2f} Hz<extra></extra>"
      },
      {
        type: "scatter",
        mode: "markers",
        name: `${title} hover`,
        x: hoverFrequency,
        y: hoverAmplitude,
        customdata: hoverComponentAmplitude,
        marker: {
          size: 10,
          color: "rgba(220, 38, 38, 0)"
        },
        hovertemplate:
          "%{x:.2f} Hz<br>Amplitude: %{customdata:.3f}<extra></extra>",
        showlegend: false
      }
    ],
    {
      title,
      height: 230,
      margin: { l: 48, r: 16, t: 32, b: 44 },
      xaxis: { title: { text: "Frequency (Hz)" } },
      yaxis: { title: { text: "Amplitude" } },
      showlegend: false,
      hovermode: "closest",
      hoverdistance: 30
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

function sampleRateForVisualization(_lengthSec: number): number {
  return 44100;
}

function sampleRateForPlayback(): number {
  return 44100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function waveformZoomMinSecForDuration(durationSec: number): number {
  return Math.max(0.01, durationSec / 200);
}

function zoomWindowSecFromNormalized(normalized: number, minSec: number, maxSec: number): number {
  if (maxSec <= minSec) {
    return maxSec;
  }
  const bounded = clamp(normalized, 0, 1);
  const ratio = maxSec / minSec;
  return maxSec / Math.pow(ratio, bounded);
}

function normalizedFromZoomWindowSec(windowSec: number, minSec: number, maxSec: number): number {
  if (maxSec <= minSec) {
    return 0;
  }
  const boundedWindow = clamp(windowSec, minSec, maxSec);
  return clamp(Math.log(maxSec / boundedWindow) / Math.log(maxSec / minSec), 0, 1);
}

function zoomWindowSecFromRelayoutEvent(eventData: Record<string, unknown>): number | null {
  const rangeStartRaw = eventData["xaxis.range[0]"];
  const rangeEndRaw = eventData["xaxis.range[1]"];
  const rangeStart =
    typeof rangeStartRaw === "number" && Number.isFinite(rangeStartRaw) ? rangeStartRaw : null;
  const rangeEnd = typeof rangeEndRaw === "number" && Number.isFinite(rangeEndRaw) ? rangeEndRaw : null;

  if (rangeStart !== null && rangeEnd !== null && rangeEnd > rangeStart) {
    return rangeEnd - rangeStart;
  }

  const rangeRaw = eventData["xaxis.range"];
  if (
    Array.isArray(rangeRaw) &&
    rangeRaw.length >= 2 &&
    typeof rangeRaw[0] === "number" &&
    Number.isFinite(rangeRaw[0]) &&
    typeof rangeRaw[1] === "number" &&
    Number.isFinite(rangeRaw[1]) &&
    rangeRaw[1] > rangeRaw[0]
  ) {
    return rangeRaw[1] - rangeRaw[0];
  }

  return null;
}

function syncWaveformZoomControl(): void {
  waveformZoomSlider.value = String(Math.round((1 - clamp(currentWaveformZoomNormalized, 0, 1)) * 100));
  setWaveformZoomTooltipPosition();
}

function setWaveformZoomTooltipPosition(): void {
  const sliderRect = waveformZoomSlider.getBoundingClientRect();
  if (sliderRect.width <= 0) {
    return;
  }
  const sliderMin = Number(waveformZoomSlider.min);
  const sliderMax = Number(waveformZoomSlider.max);
  const sliderValue = Number(waveformZoomSlider.value);
  const minValue = Number.isFinite(sliderMin) ? sliderMin : 0;
  const maxValue = Number.isFinite(sliderMax) ? sliderMax : 100;
  const clampedValue = clamp(Number.isFinite(sliderValue) ? sliderValue : minValue, minValue, maxValue);
  const normalized =
    maxValue > minValue ? (clampedValue - minValue) / (maxValue - minValue) : 0;
  const sliderX = normalized * sliderRect.width;
  waveformZoomTooltip.style.left = `${sliderX}px`;
}

function renderCurrentWaveformFromState(): void {
  if (!currentWaveformForChart) {
    return;
  }
  const waveformZoomSec = zoomWindowSecFromNormalized(
    currentWaveformZoomNormalized,
    currentWaveformZoomMinSec,
    currentWaveformDurationSec
  );
  syncWaveformZoomControl();
  renderWaveformChart(
    waveformChartTarget,
    "Waveform",
    currentWaveformForChart.time,
    currentWaveformForChart.amplitude,
    { zoomWindowSec: waveformZoomSec }
  );

  const plotTarget = waveformChartTarget as HTMLElement & {
    on?: (eventName: string, callback: (eventData: Record<string, unknown>) => void) => void;
    removeAllListeners?: (eventName?: string) => void;
  };
  plotTarget.removeAllListeners?.("plotly_relayout");
  plotTarget.on?.("plotly_relayout", (eventData: Record<string, unknown>) => {
    const zoomWindowSec = zoomWindowSecFromRelayoutEvent(eventData);
    if (zoomWindowSec !== null) {
      currentWaveformZoomNormalized = normalizedFromZoomWindowSec(
        zoomWindowSec,
        currentWaveformZoomMinSec,
        currentWaveformDurationSec
      );
      syncWaveformZoomControl();
      return;
    }
    if (eventData["xaxis.autorange"] === true) {
      currentWaveformZoomNormalized = normalizedFromZoomWindowSec(
        currentWaveformDurationSec,
        currentWaveformZoomMinSec,
        currentWaveformDurationSec
      );
      syncWaveformZoomControl();
    }
  });
  pendingWaveformPlotResize = true;
  schedulePendingPlotResizes();
}

function renderCurrentSpectrumFromState(): void {
  if (!currentSpectrumForChart) {
    return;
  }
  renderSpectrumChart(
    spectrumChartTarget,
    "Spectrum",
    currentSpectrumForChart.frequency,
    currentSpectrumForChart.amplitude
  );
  pendingSpectrumPlotResize = true;
  schedulePendingPlotResizes();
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
  chordInput.value = chord.join(" ");
  setChordInUrl(chord);
  const numHarmonics = 11;
  const waveformLengthSec = 2;
  currentWaveformDurationSec = waveformLengthSec;
  currentWaveformZoomMinSec = waveformZoomMinSecForDuration(currentWaveformDurationSec);
  if (!hasInitializedWaveformZoom) {
    currentWaveformZoomNormalized = normalizedFromZoomWindowSec(
      0.5,
      currentWaveformZoomMinSec,
      currentWaveformDurationSec
    );
    hasInitializedWaveformZoom = true;
  } else {
    currentWaveformZoomNormalized = clamp(currentWaveformZoomNormalized, 0, 1);
  }
  const waveformZoomSec = zoomWindowSecFromNormalized(
    currentWaveformZoomNormalized,
    currentWaveformZoomMinSec,
    currentWaveformDurationSec
  );
  const visualizationSampleRate = sampleRateForVisualization(waveformLengthSec);
  const playbackSampleRate = sampleRateForPlayback();
  const spectrum = expandMidiToSpectrum(chord, numHarmonics, 1);
  const waveform = waveformFromSpectrum(spectrum, {
    lengthSec: waveformLengthSec,
    sampleRate: visualizationSampleRate
  });
  const playbackWaveform = waveformFromSpectrum(spectrum, {
    lengthSec: waveformLengthSec,
    sampleRate: playbackSampleRate
  });
  const roughness = roughnessHutch(chord, { numHarmonics, rollOff: 1 });
  const periodicity = periodLengthRelative(chord);
  currentWaveformForPlayback = {
    samples: playbackWaveform.amplitude.slice(),
    sampleRate: playbackSampleRate
  };
  currentWaveformForChart = {
    time: waveform.time.slice(),
    amplitude: waveform.amplitude.slice()
  };
  currentSpectrumForChart = {
    frequency: spectrum.frequency.slice(),
    amplitude: spectrum.amplitude.slice()
  };

  setModelOutputValues(roughness, periodicity);

  renderNotation(chord);

  syncWaveformZoomControl();
  if (!currentWaveformPanel.hidden) {
    renderCurrentWaveformFromState();
  } else {
    pendingWaveformPlotResize = true;
  }
  if (!currentSpectrumPanel.hidden) {
    renderCurrentSpectrumFromState();
  } else {
    pendingSpectrumPlotResize = true;
  }
  schedulePendingPlotResizes();

  if (options.addToHistory ?? true) {
    historyRows.push({
      chord: chord.join(" "),
      roughness,
      periodicity
    });
    renderHistoryTable();
  }
  updateAudioPlayerSource();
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
    currentWaveformForPlayback = null;
    updateAudioPlayerSource();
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

waveformZoomSlider.addEventListener("input", () => {
  const sliderValue = Number(waveformZoomSlider.value);
  if (!Number.isFinite(sliderValue)) {
    return;
  }
  currentWaveformZoomNormalized = clamp(1 - sliderValue / 100, 0, 1);
  renderCurrentWaveformFromState();
});

waveformZoomSlider.addEventListener("mouseenter", () => {
  setWaveformZoomTooltipPosition();
});

waveformZoomSlider.addEventListener("focus", () => {
  setWaveformZoomTooltipPosition();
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

window.addEventListener("resize", () => {
  markCurrentPlotsForResize();
});

window.addEventListener("beforeunload", () => {
  if (!currentPlaybackAudioUrl) {
    return;
  }
  URL.revokeObjectURL(currentPlaybackAudioUrl);
  currentPlaybackAudioUrl = null;
});

renderNotebookExamples();
const initialChordFromUrl = chordFromUrl();
if (initialChordFromUrl) {
  chordInput.value = initialChordFromUrl;
}
analyzeCurrentChord({ addToHistory: false });
setCurrentVisualisationTab("waveform");

currentWaveformTab.addEventListener("click", () => {
  setCurrentVisualisationTab("waveform");
});

currentSpectrumTab.addEventListener("click", () => {
  setCurrentVisualisationTab("spectrum");
});

if (!location.hash) {
  location.replace(sectionHash(sections[0].slug));
}
renderCurrentRoute();
document.body.classList.add("app-ready");
