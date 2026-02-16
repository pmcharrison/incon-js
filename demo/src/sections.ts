export type PanelId =
  | "controls"
  | "metrics"
  | "currentVisualisation"
  | "examples"
  | "history";

export type VisualisationTabId = "waveform" | "spectrum";

export type SectionDefinition = {
  slug: string;
  title: string;
  contentHtml: string;
  panels: PanelId[];
  defaultCurrentVisualisationTab?: VisualisationTabId;
};

import introductionHtml from "./pages/introduction.html?raw";
import specifyingChordsHtml from "./pages/specifying-chords.html?raw";
import interferenceWaveformHtml from "./pages/interference-waveform.html?raw";
import interferenceSpectrumHtml from "./pages/interference-spectrum.html?raw";
import periodicityWaveformHtml from "./pages/periodicity-waveform.html?raw";
import harmonicitySpectrumHtml from "./pages/harmonicity-spectrum.html?raw";
import runningModelsHtml from "./pages/running-models.html?raw";
import taskHtml from "./pages/task.html?raw";
import { renderSharedComponents } from "./shared-components";

export const sections: SectionDefinition[] = [
  {
    slug: "introduction",
    title: "Introduction to consonance modelling",
    contentHtml: renderSharedComponents(introductionHtml),
    panels: []
  },
  {
    slug: "specifying-chords",
    title: "Specifying chords using MIDI note numbers",
    contentHtml: renderSharedComponents(specifyingChordsHtml),
    panels: ["controls", "currentVisualisation"]
  },
  {
    slug: "interference-waveform",
    title: "Interference in the waveform",
    contentHtml: renderSharedComponents(interferenceWaveformHtml),
    panels: ["controls", "currentVisualisation"],
    defaultCurrentVisualisationTab: "waveform"
  },
  {
    slug: "interference-spectrum",
    title: "Interference in the spectrum",
    contentHtml: renderSharedComponents(interferenceSpectrumHtml),
    panels: ["controls", "currentVisualisation"],
    defaultCurrentVisualisationTab: "spectrum"
  },
  {
    slug: "periodicity-waveform",
    title: "Periodicity in the waveform",
    contentHtml: renderSharedComponents(periodicityWaveformHtml),
    panels: ["controls", "currentVisualisation"],
    defaultCurrentVisualisationTab: "waveform"
  },
  {
    slug: "harmonicity-spectrum",
    title: "Harmonicity in the spectrum",
    contentHtml: renderSharedComponents(harmonicitySpectrumHtml),
    panels: ["controls", "currentVisualisation"],
    defaultCurrentVisualisationTab: "spectrum"
  },
  {
    slug: "running-models",
    title: "Running computational models",
    contentHtml: renderSharedComponents(runningModelsHtml),
    panels: ["controls", "metrics", "currentVisualisation", "history"]
  },
  {
    slug: "task",
    title: "Task",
    contentHtml: renderSharedComponents(taskHtml),
    panels: ["controls", "metrics", "currentVisualisation", "history"]
  }
];
