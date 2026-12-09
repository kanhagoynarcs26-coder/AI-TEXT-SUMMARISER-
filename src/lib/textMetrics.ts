export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingSeconds(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round((wordCount / 220) * 60));
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function downloadSummaryAsTxt(params: {
  title?: string;
  mode: string;
  summaryText: string;
}): void {
  const safeTitle = (params.title?.trim() || 'summary').replace(/[^a-z0-9-_]+/gi, '_').replace(/^_+|_+$/g, '');
  const content = [
    params.title?.trim() ? `Title: ${params.title.trim()}` : 'AI Text Summariser Output',
    `Mode: ${params.mode.toUpperCase()}`,
    `Exported: ${new Date().toISOString()}`,
    '',
    params.summaryText.trim(),
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeTitle || 'summary'}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface SampleDocument {
  id: string;
  label: string;
  title: string;
  text: string;
}

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'research',
    label: 'Research Abstract',
    title: 'Grid-Scale Battery Storage in Renewable Transitions',
    text: `As national electricity grids integrate higher shares of solar photovoltaic and wind generation, managing intraday and seasonal supply variability has emerged as a central engineering challenge. Utility-scale lithium iron phosphate (LFP) battery systems deployed between 2021 and 2025 have reduced four-hour peak-shifting costs by approximately 38 percent, enabling grid operators in California, Texas, and South Australia to replace aging natural gas peaker plants during evening demand ramps. However, electrochemical lithium storage remains economically constrained for multi-day weather lulls exceeding 24 hours. Recent comparative modeling across 14 regional transmission grids indicates that combining short-duration LFP batteries with iron-air or pumped-hydro long-duration storage cuts total decarbonization costs by up to 27 percent compared to lithium-only buildouts. Policymakers and utilities increasingly emphasize market reforms that compensate fast frequency response, synthetic inertia, and capacity adequacy rather than kilowatt-hours delivered alone.`,
  },
  {
    id: 'education',
    label: 'Study Notes',
    title: 'Active Recall vs. Passive Re-Reading in University Learning',
    text: `Cognitive psychology research consistently demonstrates that retrieval practice, commonly known as active recall, produces significantly stronger long-term retention than passive re-reading or highlighting. In a landmark series of controlled experiments led by Roediger and Karpicke, students who read a scientific passage once and then completed free-recall tests remembered nearly 50 percent more material one week later than peers who spent equivalent time reading the text four consecutive times. Passive study creates an illusion of competence because familiar phrasing feels easy to process in the moment, whereas active retrieval forces the brain to reconstruct neural pathways and expose genuine knowledge gaps early. Practical classroom strategies include spaced self-quizzing, summarizing concepts from memory before checking notes, and teaching core mechanisms aloud in plain language. Combining distributed spacing over several weeks with low-stakes retrieval exercises consistently raises exam performance across STEM and humanities courses.`,
  },
];
