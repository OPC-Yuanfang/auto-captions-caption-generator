// Every word the site's own code writes for a visitor comes from here, by key.
// Pages pass uiStringsFor(language) into client tools as props; the strings
// themselves stay English for this site's audience.

export type UiStrings = {
  // chrome
  brandWordmark: string;
  navHome: string;
  navPricing: string;
  navContact: string;
  menuLabel: string;
  footerProduct: string;
  footerSupport: string;
  footerLegal: string;
  footerRefund: string;
  footerPrivacy: string;
  footerTerms: string;
  footerRefundPolicy: string;
  footerCookies: string;
  footerNote: string;
  poweredBy: string;
  skipToContent: string;

  // tool — input state
  toolAria: string;
  dropTitle: string;
  dropHint: string;
  fileButton: string;
  fileInputAria: string;
  runNotReady: string;
  runReady: string;
  runWorking: string;
  limitsNote: string;
  moreOptions: string;
  styleLabel: string;
  sampleLabel: string;
  sampleHint: string;
  sampleFailed: string;

  // tool — working state
  progressLabel: string;
  stageRead: string;
  stageModel: string;
  stageTranscribe: string;
  stageChipsRead: string;
  stageChipsModel: string;
  stageChipsTranscribe: string;
  waitNote: string;

  // tool — error states
  errTooLarge: string;
  errTooLong: string;
  errFailed: string;
  errNoSpeech: string;
  errNoSpeechHint: string;
  errUnreadable: string;
  chooseAnother: string;

  // tool — result state
  resultTitle: string;
  draftRestored: string;
  startOver: string;
  metaCues: string;
  metaWords: string;
  styleChipsLabel: string;
  playLabel: string;
  pauseLabel: string;
  seekLabel: string;
  playheadLabel: string;
  addCue: string;
  deleteCue: string;
  noCuesYet: string;
  cueTextAria: string;
  snapStart: string;
  snapEnd: string;
  wordEditAria: string;
  wordSeekAria: string;
  srtTitle: string;
  downloadSrt: string;
  downloadVtt: string;
  downloadTxt: string;
  contactFormTitle: string;
  contactEmailLabel: string;
  contactMessageLabel: string;
  contactSendLabel: string;
  contactSending: string;
  contactStored: string;
  contactSendFailed: string;
  downloadAria: string;

  // page furniture
  faqTitle: string;
};

export const uiStringsEn: UiStrings = {
  brandWordmark: "Auto Captions",
  navHome: "Home",
  navPricing: "Pricing",
  navContact: "Contact",
  menuLabel: "Menu",
  footerProduct: "Product",
  footerSupport: "Support",
  footerLegal: "Legal",
  footerRefund: "Request a refund",
  footerPrivacy: "Privacy policy",
  footerTerms: "Terms of service",
  footerRefundPolicy: "Refund & cancellation policy",
  footerCookies: "Cookie policy",
  footerNote:
    "Auto Captions Caption Generator is an independent tool and is not affiliated with TikTok, YouTube, Instagram or any other platform mentioned on this site.",
  poweredBy: "Site by ShipSite",
  skipToContent: "Skip to content",

  toolAria: "Caption generator",
  dropTitle: "Add a video to caption",
  dropHint: "MP4, WebM, MOV or an audio file — it stays on your device.",
  fileButton: "Choose file",
  fileInputAria: "Choose the video or audio file to caption",
  runNotReady: "Choose a video to start",
  runReady: "Transcribe on device",
  runWorking: "Transcribing…",
  limitsNote: "Up to 20 minutes or 500 MB · free · no watermark · nothing uploads",
  moreOptions: "More options",
  styleLabel: "Caption style",
  sampleLabel: "Try it first: run the sample clip",
  sampleHint: "Blender's Sintel trailer, about 14 MB, CC BY — a real transcribe on your device.",
  sampleFailed: "The sample clip could not be loaded",

  progressLabel: "Progress",
  stageRead: "Reading your file",
  stageModel: "Loading the speech model",
  stageTranscribe: "Transcribing",
  stageChipsRead: "Read",
  stageChipsModel: "Model",
  stageChipsTranscribe: "Transcribe",
  waitNote: "Clear five-minute audio usually finishes in a couple of minutes on one device — longer files wait longer. The page keeps working while it runs.",

  errTooLarge: "That file is over 500 MB. Trim it or export a smaller copy, then try again.",
  errTooLong: "That file runs past 20 minutes. Trim it to 20 minutes or less, then try again.",
  errFailed: "The transcription failed on this file.",
  errNoSpeech: "No captions found in this file.",
  errNoSpeechHint: "If it does have speech, try a clearer copy — otherwise add cues by hand below.",
  errUnreadable: "This file's audio track could not be opened, so there is nothing to transcribe yet — add cues by hand below.",
  chooseAnother: "Choose another file",

  resultTitle: "Your captions",
  draftRestored: "Draft restored from your last visit on this device.",
  startOver: "Caption another video",
  metaCues: "cues",
  metaWords: "words",
  styleChipsLabel: "Caption style",
  playLabel: "Play",
  pauseLabel: "Pause",
  seekLabel: "Scrub the preview",
  playheadLabel: "Playhead",
  addCue: "Add cue at playhead",
  deleteCue: "Delete this cue",
  noCuesYet: "No cues yet — add one at the playhead and type its text.",
  cueTextAria: "Caption text",
  snapStart: "Set start to the playhead",
  snapEnd: "Set end to the playhead",
  wordEditAria: "Edit this word",
  wordSeekAria: "Jump the playhead here",
  srtTitle: "SRT preview",
  downloadSrt: "Download SRT",
  downloadVtt: "Download VTT",
  downloadTxt: "Download TXT",
  downloadAria: "Download captions",

  contactFormTitle: "Write to the owner",
  contactEmailLabel: "Your email",
  contactMessageLabel: "Your message",
  contactSendLabel: "Send the message",
  contactSending: "Sending…",
  contactStored: "Stored. Your message is in the site's mailbox and the owner replies to this email address.",
  contactSendFailed: "The message did not go through. Try again in a moment.",

  faqTitle: "Questions people ask",
};

export function uiStringsFor(_language?: string): UiStrings {
  return uiStringsEn;
}
