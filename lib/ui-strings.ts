// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipToContent: "Skip to content",
  openMenu: "Open menu",
  closeMenu: "Close menu",

  // Upload / dropzone
  dropTitle: "Drop your video here",
  dropHint: "MP4, WebM or MOV — up to 10 minutes on the free tier",
  choose: "Choose video",
  dropNow: "Drop the video to load it",
  replaceVideo: "Replace video",
  sampleButton: "Try the sample clip",
  sampleSize: "15 MB, CC BY 3.0",
  sampleAttribution: "Sample: Sintel trailer, (c) Blender Foundation, CC BY 3.0 — durian.blender.org",
  sampleLoading: "Loading the sample clip…",
  videoLoaded: "Video loaded",
  lengthLabel: "Length",

  // Style chips
  stylesLabel: "Caption style",
  moreStyles: "More styles",
  styleClean: "Clean",
  styleCleanDesc: "Plain white, bottom",
  styleKaraoke: "Karaoke",
  styleKaraokeDesc: "Words fill in yellow",
  styleClassic: "Classic yellow",
  styleClassicDesc: "Yellow bar, dark text",
  styleOutline: "Bold outline",
  styleOutlineDesc: "Heavy white with a dark edge",
  styleEmoji: "Emoji pop",
  styleEmojiDesc: "White text with emoji accents",
  styleNeon: "Neon",
  styleNeonDesc: "Cyan glow on dark",
  styleBox: "Minimal box",
  styleBoxDesc: "Text in a quiet box",
  fontSize: "Text size",
  position: "Position",
  posBottom: "Bottom",
  posMiddle: "Middle",
  posTop: "Top",

  // Start / progress
  startNotReady: "Add a video to caption",
  startReady: "Caption my video",
  stop: "Stop",
  working: "Working…",
  stageDecoding: "Reading the audio track",
  stageLoading: "Loading the caption model",
  stageTranscribing: "Transcribing",
  stageDone: "Done",
  elapsedLabel: "Elapsed",
  estimateLabel: "about {minutes} left",
  estimateSoon: "almost done",
  progressOf: "{done} of {total} segments",
  modelNotice: "First run downloads the caption model (about 45 MB) once, then it is cached.",

  // Result
  resultTitle: "Your captions",
  resultHint: "Fix a word right in its caption — the export uses what you see.",
  noSpeech: "No speech was detected in this video. Try another clip, or check that its audio track has sound.",
  draftRestored: "Draft restored from your last visit.",
  exportTitle: "Export",
  downloadMp4: "Download MP4 (720p)",
  downloadSrt: "Download SRT",
  downloadVtt: "Download VTT",
  downloadTxt: "Download TXT",
  rendering: "Rendering your MP4…",
  renderProgress: "{percent}% rendered",
  mp4Ready: "MP4 ready",
  proLine: "Pro adds server transcription for longer videos, 1080p export and speed.",
  upsell1080: "1080p burn-in",
  offerBtn: "About Pro plans",
  proComingSoon:
    "Pro is coming soon — sign-in and checkout arrive first. Everything above is free today.",
  ctaComingSoon: "Coming soon",
  planRecommended: "Recommended",
  offerTerms: "Free 720p exports stay free. Cancel anytime.",
  upsell1080Desc: "Pro renders this export at 1080p. Free exports at 720p.",
  reset: "Start over",

  // Extra tool strings
  errFailed: "Transcription failed",
  errExport: "The MP4 export failed — your captions are safe in this browser. Try again in a moment, or download the subtitle files instead.",
  stageRead: "Reading your video",
  stageModel: "Loading the speech model",
  stageTranscribe: "Transcribing",
  chooseFile: "Choose video",
  dropzoneLabel: "Choose a video",
  dropzoneDraft: "Draft restored",
  dropzoneTitle: "Drop your video here",
  dropzoneHint: "MP4, WebM or MOV — nothing leaves your browser",
  loadSample: "Try the sample clip",
  sampleCredit: "Sample: Sintel trailer, Blender Foundation (CC BY)",
  modelNote: "The speech model loads from this site — one-time, about 40 MB.",
  primaryWorking: "Captioning…",
  progressLabel: "Transcription progress",
  primaryAgain: "Caption another video",
  primaryReady: "Caption my video",
  primaryWaiting: "Choose a video to caption",
  limitLink: "Pro handles videos up to 2 hours",
  pillCount: "captions",
  wordCount: "words",
  previewLabel: "Caption preview",
  pause: "Pause",
  play: "Play",
  seekLabel: "Preview position",
  aspectLabel: "Canvas shape",
  draftNoVideo: "Draft restored. Choose the video again to preview and render the burned-in MP4.",
  styleLabel: "Caption style",
  pillStripLabel: "Caption list",
  editLabel: "Edit",
  saveEdit: "Save",
  cancelEdit: "Cancel",
  editWord: "Edit",

  // Errors
  errUnsupported:
    "This file could not be opened in the browser. Try an MP4, WebM or MOV file with an audio track.",
  errTooLarge: "This file is over {limit}. Trim the clip or pick a smaller one.",
  errTooLong: "The free tier handles videos up to {minutes} minutes. Trim the clip, or move long videos to Pro.",
  errDecode: "This video's audio could not be opened. Export it as an MP4 or WebM with a standard audio track and try again.",
  errModel: "The caption model could not load. Check your connection and try again.",
  errCancelled: "Transcription stopped. Your draft is kept.",
  errNoAudio: "This video has no audio track to transcribe.",
  errRender: "This browser could not render the MP4. The SRT, VTT and TXT downloads still work.",
  errGeneric: "Something went wrong. Your draft is kept — try again.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
