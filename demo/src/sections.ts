export type PanelId =
  | "controls"
  | "notation"
  | "metrics"
  | "currentVisualisation"
  | "examples"
  | "history";

export type SectionDefinition = {
  slug: string;
  title: string;
  contentHtml: string;
  panels: PanelId[];
};

import introductionHtml from "./pages/introduction.html?raw";
import specifyingChordsHtml from "./pages/specifying-chords.html?raw";
import visualisingInterferenceHtml from "./pages/visualising-interference.html?raw";
import visualisingPeriodicityHtml from "./pages/visualising-periodicity.html?raw";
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
    panels: ["controls", "notation", "currentVisualisation"]
  },
  {
    slug: "visualising-interference",
    title: "Visualising interference",
    contentHtml: renderSharedComponents(visualisingInterferenceHtml),
    panels: ["examples"]
  },
  {
    slug: "visualising-periodicity",
    title: "Visualising periodicity/harmonicity",
    contentHtml: renderSharedComponents(visualisingPeriodicityHtml),
    panels: ["examples", "metrics"]
  },
  {
    slug: "running-models",
    title: "Running computational models",
    contentHtml: renderSharedComponents(runningModelsHtml),
    panels: ["controls", "notation", "metrics", "currentVisualisation", "history"]
  },
  {
    slug: "task",
    title: "Task",
    contentHtml: renderSharedComponents(taskHtml),
    panels: ["controls", "notation", "metrics", "currentVisualisation", "history"]
  }
];
