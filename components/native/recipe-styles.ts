// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = `:root{--background:#14120d;--surface:#1e1b14;--surface-alt:#2e2917;--surface-deep:#171510;--text:#ede8db;--text-dim:#b8b1a0;--accent:#f2c14e;--on-accent:#241c06;--edge:#8a8168;--radius:14px;--radius-inner:10px;--mono:"Spline Sans Mono",ui-monospace,monospace;--sans:"Space Grotesk",system-ui,sans-serif;}
html{background:var(--background);color:var(--text);font-family:var(--sans);font-size:16px;line-height:1.6;}
/* Reading measure: 80ch at the kit default fits 99-132 characters on the 18px body text; 52ch keeps every line inside the 45-90 character measure on every page. */
main{--ss-measure:52ch;}
/* One reading measure and one heading measure per page: heads take the
   heading measure, tool notes share the reading column. (80ch scales with
   the heading font, so heads need the px-based --ss-lead.) */
.ss-head{max-inline-size:var(--ss-lead);}
/* The lead balances its lines like the headings do, so a two-line lead never
   ends on a short stub (frame.css gives pretty to plain p; only balance
   rebalances the lead's last line). */
.ss-lead,.ss-hero-lead{text-wrap:balance;}
.ss-tool-note{max-inline-size:var(--ss-measure);}
 
 
.ss-header{background:var(--surface);}
.ss-header-row{display:flex;align-items:center;gap:18px;max-width:1200px;margin:0 auto;padding:14px 24px;}
.ss-brand{display:flex;align-items:center;gap:10px;font-weight:600;}
.ss-header-links{display:flex;gap:18px;margin-left:auto;}
.ss-header-links a{color:var(--text-dim);text-decoration:none;font-size:16px;padding:10px 2px;}
.ss-header-links a:hover{color:var(--text);text-decoration:underline;text-underline-offset:3px;}
.ss-header-links a:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px;}
.ss-menu{display:none;min-width:44px;min-height:44px;margin-left:auto;background:var(--surface-alt);border:2px solid var(--edge);border-radius:var(--radius-inner);color:var(--text);font-size:16px;cursor:pointer;}
.ss-menu:hover{background:#3a3421;}
.ss-menu:active{background:var(--surface-deep);border-color:var(--accent);}
.ss-menu:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
@media (max-width:900px){.ss-header-links{display:none;}.ss-menu{display:inline-flex;align-items:center;justify-content:center;}}
 
.ss-hero{box-sizing:border-box;inline-size:min(var(--ss-feature),100% - 2 * var(--ss-gutter));margin-inline:auto;padding:36px 0 56px;}
/* A hero sits on the feature track (main's grid) and insets itself by the same formula as a section's
   .ss-container, so its text starts on the same content edge (x=156 @1440) as the page's other blocks.
   A hero that asks for the lines grid takes the full track instead, so its container sits on the feature line. */
.ss-hero.ss-lines{inline-size:auto;margin-inline:0;}
.ss-hero:has(+ .ss-tool){padding-bottom:28px;}
.ss-hero-actions{padding:0;}
.ss-hero h1{font-size:clamp(34px,4.6vw,54px);line-height:1.1;font-weight:600;letter-spacing:-0.015em;margin:0 0 10px;max-width:max-content;text-wrap:balance;}
.ss-hero-lead{color:var(--text-dim);font-size:18px;margin:0 0 24px;max-width:52ch;}
.ss-hero-lead.ss-tool-intro{margin:18px 0 0;}
.ss-hero .ss-small{max-inline-size:var(--ss-measure);}
@media (max-width:430px){.ss-hero{padding-top:22px;}.ss-hero-lead{max-width:34ch;}}
 
.ss-tool{background:var(--surface);border:1px solid var(--edge);border-radius:var(--radius);padding:22px;max-width:1080px;}
.ss-tool-body{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:start;}
@media (max-width:900px){.ss-tool-body{grid-template-columns:1fr;}}
 
.ss-resultpart{display:none;}
html[data-state="done"] .ss-resultpart{grid-column:1/-1;}
.ss-result-cols{display:grid;gap:18px;margin-top:14px;min-width:0;}
@media (min-width:901px){.ss-result-cols{grid-template-columns:minmax(300px,420px) 1fr;align-items:start;}}
.ss-result-media{min-width:0;align-content:start;}
.ss-result-edit{min-width:0;}
html[data-state="done"] .ss-inputpart .ss-input-only{display:none;}
html[data-state="done"] .ss-resultpart{display:block;animation:cueIn .28s ease both;}
@keyframes cueIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}
 
.ss-drop{border:2px dashed var(--edge);border-radius:var(--radius-inner);padding:34px 20px;text-align:center;color:var(--text-dim);font-size:16px;}
.ss-drop.is-drag{border-color:var(--accent);background:var(--surface-alt);color:var(--text);}
.ss-file-btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;background:var(--surface-alt);border:2px solid var(--edge);color:var(--text);border-radius:var(--radius-inner);padding:10px 20px;font:inherit;font-size:16px;cursor:pointer;margin-top:12px;}
.ss-file-btn:hover{border-color:var(--accent);}
.ss-file-btn:active{background:var(--surface-deep);border-color:var(--accent);}
.ss-file-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
 
.ss-primary{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;width:100%;background:var(--accent);color:var(--on-accent);border:0;border-radius:var(--radius-inner);font:inherit;font-weight:600;font-size:16px;cursor:pointer;margin-top:16px;transition:filter .15s ease,transform .12s ease;}
.ss-primary:hover{filter:brightness(1.08);}
.ss-primary:active{filter:brightness(.86);transform:scale(.98);}
.ss-primary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-primary[aria-disabled="true"]{background:color-mix(in srgb,var(--accent) 70%,var(--background));color:var(--on-accent);opacity:1;cursor:not-allowed;transform:none;}
.ss-primary[aria-disabled="true"]:hover{filter:none;}
.ss-primary[aria-disabled="true"]:active{filter:none;transform:none;}
html[data-state="working"] .ss-primary{cursor:progress;filter:none;}
.ss-primary-link{width:auto;min-width:220px;padding:0 22px;margin-top:20px;align-self:flex-start;}
 
.ss-downloads{display:flex;gap:10px;margin-top:16px;flex-wrap:wrap;}
.ss-dl{flex:1;min-height:48px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--surface-alt);border:2px solid var(--edge);color:var(--text);border-radius:var(--radius-inner);font:inherit;font-size:16px;font-weight:500;text-decoration:none;cursor:pointer;padding:10px 16px;}
.ss-dl:hover{border-color:var(--accent);}
.ss-dl:active{background:var(--surface-deep);border-color:var(--accent);}
.ss-dl:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-dl .fmt{font-size:14px;color:var(--accent);}
 
.ss-field-label{display:block;font-size:14px;color:var(--text-dim);margin:14px 0 6px;}
.ss-select{width:100%;appearance:none;background:var(--surface-alt) url(#ss-caret) no-repeat right 12px center;border:2px solid var(--edge);border-radius:var(--radius-inner);color:var(--text);padding:11px 34px 11px 12px;font:inherit;font-size:16px;cursor:pointer;}
.ss-select:hover{border-color:var(--accent);}
.ss-select:active{background-color:var(--surface-deep);}
.ss-select:focus-visible{outline:none;border-color:var(--accent);}
 
.ss-quiet{color:var(--text-dim);font-size:14px;text-decoration:underline;text-underline-offset:3px;background:none;border:0;padding:10px 2px;cursor:pointer;font:inherit;}
.ss-quiet:hover{color:var(--text);}
.ss-quiet:active{color:var(--accent);}
.ss-quiet:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px;}
 
.ss-progress{height:6px;background:var(--surface-deep);border-radius:3px;overflow:hidden;margin:18px 0 8px;}
.ss-progress-bar{height:100%;width:64%;background:var(--accent);}
.ss-stage{font-size:14px;color:var(--text-dim);display:flex;gap:8px;align-items:center;}
.ss-stage::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--accent);}
 
.ss-result-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;}
.ss-result-title{font-size:18px;font-weight:600;margin:0;}
.ss-cue-meta{font-size:14px;color:var(--text-dim);font-variant-numeric:tabular-nums;}
.ss-cues{margin:14px 0 0;display:grid;gap:6px;align-content:start;max-height:132px;overflow-y:auto;}
.ss-cue{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start;background:var(--surface-alt);border-radius:var(--radius-inner);padding:10px 12px;}
.ss-cue:hover{background:#3a3421;}
.ss-cue.is-active,.ss-cue:has(.ss-cue-text:focus){background:#3a3421;box-shadow:inset 3px 0 0 var(--accent);}
.ss-cue-time{font-size:14px;color:var(--accent);font-variant-numeric:tabular-nums;white-space:nowrap;padding-top:2px;}
.ss-cue-text{background:transparent;border:0;color:var(--text);font:inherit;font-size:16px;line-height:1.5;width:100%;resize:none;padding:0;}
.ss-cue-text:hover{background:#3a3421;}
.ss-cue-text:focus{outline:none;background:var(--surface-deep);}
 
.ss-player{background:var(--surface-alt);border-radius:var(--radius-inner);padding:12px;margin-top:14px;}
.ss-scrub{display:flex;align-items:center;gap:12px;}
.ss-scrub input[type="range"]{flex:1;accent-color:var(--accent);min-height:44px;margin:0;}
.ss-scrub input[type="range"]:hover{accent-color:#ffd35e;}
.ss-scrub input[type="range"]:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px;}
.ss-scrub output{font-size:14px;font-variant-numeric:tabular-nums;}
.ss-play{min-width:44px;min-height:44px;border-radius:50%;border:2px solid var(--edge);background:var(--surface);color:var(--text);cursor:pointer;font-size:15px;}
.ss-play:hover{background:#3a3421;}
.ss-play:active{background:var(--surface-deep);border-color:var(--accent);}
.ss-play:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-play[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--on-accent);}
 
.ss-srt-preview{margin:14px 0 0;background:var(--surface-deep);border-radius:var(--radius-inner);padding:14px;font-family:var(--mono);font-size:14px;line-height:1.7;color:var(--text-dim);white-space:pre;overflow:auto;max-height:88px;font-variant-numeric:tabular-nums;}
.ss-srt-preview .ts{color:var(--accent);}
 
.ss-error{background:#3a2018;border-radius:var(--radius-inner);padding:14px;font-size:16px;color:#f0ded4;margin-top:14px;}
 
.ss-tool-more{margin-top:16px;padding-top:12px;}
.ss-tool-more summary{color:var(--text-dim);font-size:16px;cursor:pointer;padding:6px 0;}
.ss-tool-more summary:hover{color:var(--text);}
.ss-tool-more summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px;}
 
.ss-section h2{font-size:var(--text-title, 1.75rem);font-weight:600;margin:0 0 18px;max-inline-size:var(--ss-lead);}
p.ss-body{display:block;max-inline-size:var(--ss-measure);line-height:1.7;}
/* A prose section with no figure beside it centres its measure in the
   container (a lone left-hand column reads as an accident of the grid, not a
   composition). */
.ss-body:not([data-aside]) > .ss-flow > p{margin-inline:auto;}
.ss-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:18px;list-style:none;margin:0;padding:0;counter-reset:ss-step;}
.ss-steps li{background:var(--surface);border-radius:var(--radius);padding:18px;font-size:15px;line-height:1.55;color:var(--text-dim);counter-increment:ss-step;}
.ss-steps li strong{color:var(--text);font-size:15.5px;margin-right:.4em;}
.ss-steps li strong::before{content:counter(ss-step);display:inline-flex;align-items:center;justify-content:center;min-width:1.7em;height:1.7em;margin-right:.55em;border:1px solid var(--line-strong);border-radius:999px;font-size:.8em;font-weight:700;color:var(--accent);}
.ss-steps li .ss-step-lead{color:var(--text-dim);font-size:15px;line-height:1.5;}
.ss-steps li .ss-step-rest{color:var(--text-dim);font-size:15px;line-height:1.55;}
.ss-actions{max-width:1200px;margin:0 auto;padding:0 0 64px;}
.ss-footer{background:var(--surface);}
.ss-footer-row{max-width:1200px;margin:0 auto;padding:28px 24px;display:flex;gap:24px;flex-wrap:wrap;color:var(--text-dim);font-size:14px;}
.ss-footer-row a{color:var(--text-dim);}

/* --- Chrome: brand, header links, footer (tone steps, no thin rules) --- */
.ss-skip{position:fixed;left:12px;top:12px;transform:translateY(-220%);z-index:60;background:var(--accent);color:var(--on-accent);padding:10px 16px;border-radius:8px;font:600 15px var(--font-text,inherit);text-decoration:none;}
.ss-skip:focus-visible{transform:none;}
.ss-brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--text);}
.ss-brand img,.ss-brand svg{width:30px;height:30px;border-radius:8px;display:block;}
.ss-brand-word{font-weight:600;font-size:16.5px;letter-spacing:-.01em;white-space:nowrap;}
.ss-header-link{color:var(--text-dim);text-decoration:none;font-weight:500;font-size:15px;padding:10px 12px;border-radius:8px;white-space:nowrap;display:inline-block;}
.ss-header-link:hover{color:var(--text);background:rgb(51,46,29);}
.ss-header-link:active{background:rgb(60,54,34);}
.ss-header-link:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-header-link[aria-current="page"]{color:var(--accent);}
.ss-header summary{color:var(--text-dim);}
.ss-header summary:hover{color:var(--text);}
.ss-header summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px;}
.ss-header-drawer a,.ss-header-drawer .ss-header-link{display:block;}
/* Header chrome separates from the page by tone step, border and the 8px gap
   the kit already gives it — no at-rest shadow (design-tell taste-shadow). */
.ss-header-drop,.ss-header-drawer{box-shadow:none;}
.ss-footer{background:var(--surface);}
.ss-footer-col{min-width:0;}
.ss-footer-head{color:var(--text);font-size:13.5px;font-weight:600;margin:0 0 10px;}
.ss-footer-link{display:inline-block;color:var(--text-dim);text-decoration:none;padding:6px 0;font-size:15px;line-height:1.4;}
.ss-footer-link:hover{color:var(--text);}
.ss-footer-link:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px;}
.ss-footer-small{color:var(--text-dim);font-size:13px;line-height:1.55;}
.ss-footer-small p{margin:0 0 6px;max-width:80ch;}

/* --- Tool: input part --- */
.ss-tool-section{display:block;min-width:0;}
.ss-file-input{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;}
.ss-drop:focus-within{outline:2px solid var(--accent);outline-offset:2px;}
.ss-drop-icon{color:var(--accent);opacity:.9;margin-bottom:10px;}
.ss-drop-title{color:var(--text);font-weight:600;font-size:17px;margin:0 0 6px;}
.ss-drop-hint{color:var(--text-dim);font-size:14px;line-height:1.5;margin:0 0 12px;}
.ss-file-echo{color:var(--text-dim);font-size:13.5px;margin:12px 0 0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;}
.ss-pick-preview{display:block;width:100%;max-height:180px;object-fit:contain;border-radius:10px;margin-top:12px;background:var(--background);}
.ss-tool-note{color:var(--text-dim);font-size:13.5px;line-height:1.55;margin:12px 0 0;}
.ss-draft-note{color:var(--accent);font-size:13.5px;line-height:1.5;margin:10px 0 0;}
.ss-tool-more-body{display:grid;gap:12px;margin-top:12px;min-width:0;}
.ss-sample{display:inline-block;margin-top:8px;}

/* --- Tool: working state --- */
.ss-progress-wrap{margin-top:16px;}
.ss-progress-fill{display:block;height:100%;width:64%;background:var(--accent);border-radius:3px;transition:width .3s ease;}
.ss-stage-line{color:var(--text-dim);font-size:14px;margin:0 0 8px;font-variant-numeric:tabular-nums;}
.ss-stage-chips{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0;}
.ss-stagechip{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;font-size:13px;color:var(--text-dim);background:var(--background);border:1px solid var(--line);}
.ss-stagechip.is-active{color:var(--accent);border-color:var(--line-strong);}
.ss-stagechip.is-done{color:var(--text);border-color:var(--line-strong);}
.ss-wait-note{color:var(--text-dim);font-size:14px;line-height:1.55;margin:12px 0 0;}

/* --- Tool: result part --- */
.ss-nospeech{background:var(--surface-alt);border-radius:10px;padding:14px 16px;color:var(--text-dim);font-size:15px;line-height:1.55;margin:0 0 12px;}
.ss-nospeech strong{color:var(--text);}
.ss-frame{position:relative;background:var(--background);border-radius:10px;overflow:hidden;display:grid;place-items:center;margin:0;min-height:56px;}
.ss-canvas{display:block;max-width:100%;max-height:190px;width:auto;height:auto;margin-inline:auto;}
.ss-media-hidden{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;}
.ss-result-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px;}
.ss-addcue{background:var(--surface-alt);border:2px solid var(--line-strong);color:var(--text);border-radius:10px;padding:9px 14px;font:inherit;font-size:14.5px;cursor:pointer;min-height:40px;}
.ss-addcue:hover{border-color:var(--accent);background:rgb(51,46,29);}
.ss-addcue:active{background:rgb(60,54,34);border-color:var(--accent);}
.ss-addcue:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-nocues{color:var(--text-dim);font-size:15px;margin:10px 0 0;}
.ss-style-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;}
.ss-style-chip{background:var(--background);border:1px solid var(--line-strong);color:var(--text-dim);border-radius:999px;padding:5px 12px;font:inherit;font-size:13.5px;cursor:pointer;min-height:32px;}
.ss-style-chip:hover{color:var(--text);background:rgb(51,46,29);border-color:var(--accent);}
.ss-style-chip:active{background:rgb(60,54,34);}
.ss-style-chip:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-style-chip.is-on{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600;}
.ss-style-chip.is-on:hover{color:var(--on-accent);background:var(--accent);filter:brightness(1.06);}
.ss-style-chip.is-on:active{filter:brightness(.94);}

/* --- Tool: cue list editing --- */
.ss-cue-times{display:grid;gap:4px;align-content:start;}
.ss-cue-time{background:none;border:0;padding:4px 2px;color:var(--accent);font:inherit;font-size:14px;font-variant-numeric:tabular-nums;text-align:left;cursor:pointer;border-radius:6px;min-height:32px;}
.ss-cue-time:hover{background:rgb(51,46,29);}
.ss-cue-time:active{background:rgb(60,54,34);}
.ss-cue-time:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-cue-main{display:grid;gap:8px;min-width:0;}
.ss-cue-words{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px;}
.ss-word{display:inline-flex;align-items:center;gap:4px;background:var(--background);border:1px solid var(--line);border-radius:8px;padding:2px 4px 2px 8px;min-width:0;}
.ss-word-text{background:transparent;border:0;color:var(--text);font:inherit;font-size:14px;padding:4px 2px;min-width:0;max-width:100%;}
.ss-word-text:hover{background:var(--surface-alt);border-radius:4px;}
.ss-word-text:focus-visible{outline:2px solid var(--accent);outline-offset:1px;border-radius:4px;}
.ss-word-time{background:none;border:0;color:var(--accent);font:inherit;font-size:12px;font-variant-numeric:tabular-nums;padding:4px 6px;cursor:pointer;border-radius:6px;min-width:24px;min-height:24px;}
.ss-word-time:hover{background:rgb(51,46,29);}
.ss-word-time:active{background:rgb(60,54,34);}
.ss-word-time:focus-visible{outline:2px solid var(--accent);outline-offset:1px;}
.ss-cue-del{background:none;border:0;color:var(--text-dim);width:36px;height:36px;border-radius:8px;cursor:pointer;display:grid;place-items:center;font-size:16px;padding:0;flex:none;}
.ss-cue-del:hover{color:#f0ded4;background:rgb(58,32,24);}
.ss-cue-del:active{background:rgb(44,24,18);}
.ss-cue-del:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}

/* --- Tool: SRT preview + downloads --- */
.ss-ts{color:var(--accent);}
.ss-srt-block{margin-top:16px;min-width:0;}
.ss-srt-label{color:var(--text-dim);font-size:13px;margin:0 0 6px;}
.ss-dl-label{color:var(--text);font-size:14.5px;font-weight:600;margin:0 0 8px;}
.ss-dl .ss-fmt{background:var(--surface-alt);border:1px solid var(--line-strong);color:var(--text);border-radius:8px;padding:9px 14px;font:inherit;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;min-height:40px;display:inline-flex;align-items:center;}
.ss-dl .ss-fmt:hover{background:rgb(51,46,29);border-color:var(--accent);}
.ss-dl .ss-fmt:active{background:rgb(60,54,34);}
.ss-dl .ss-fmt:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}

/* --- Page sections (look on the kit's geometry) --- */
.ss-steps{grid-template-columns:repeat(auto-fit,minmax(230px,1fr));}
.ss-faq{display:grid;gap:10px;margin:0;padding:0;list-style:none;}
.ss-faq-item{background:var(--surface);border-radius:10px;}
.ss-faq-item summary{cursor:pointer;padding:13px 16px;color:var(--text);font-weight:600;font-size:15.5px;line-height:1.4;list-style:none;display:flex;justify-content:space-between;gap:12px;align-items:baseline;border-radius:10px;min-height:44px;}
.ss-faq-item summary::-webkit-details-marker{display:none;}
.ss-faq-item summary::after{content:"+";color:var(--accent);font-weight:400;font-size:18px;line-height:1;flex:none;}
.ss-faq-item[open] summary::after{content:"–";}
.ss-faq-item summary:hover{background:rgb(51,46,29);}
.ss-faq-item summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-faq-item p{margin:0;padding:0 16px 16px;color:var(--text-dim);font-size:15px;line-height:1.6;}
.ss-faq-item ul{margin:0;padding:0 16px 16px 34px;color:var(--text-dim);font-size:15px;line-height:1.6;}
.ss-faq-item li+li{margin-top:6px;}
.ss-use-figure{margin:0;min-width:0;}
.ss-use-figure img{width:100%;border-radius:10px;display:block;}
.ss-use-figure figcaption{color:var(--text-dim);font-size:13.5px;margin-top:8px;line-height:1.5;}
.ss-use-figure a{color:var(--text-dim);}
.ss-use-figure a:hover{color:var(--text);}
.ss-use-figure a:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px;}
.ss-closing{background:var(--surface);}
.ss-closing .ss-primary{min-width:220px;}

/* --- Home page composition (comp classes) --- */
.ss-split{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:44px;align-items:start;}
.ss-split-main{min-width:0;}
.ss-split-aside{min-width:0;}
.ss-media{margin:0;}
.ss-media img{width:100%;border-radius:14px;display:block;}
.ss-media figcaption{color:var(--text-dim);font-size:13.5px;line-height:1.5;margin-top:8px;}
.ss-media a{color:var(--text-dim);}
.ss-media a:hover{color:var(--text);}
.ss-use-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:44px;align-items:start;}
.ss-use-media{min-width:0;}
.ss-card{background:var(--surface);border-radius:14px;padding:18px;display:grid;gap:8px;align-content:start;}
.ss-card strong{color:var(--text);font-size:16.5px;font-weight:600;line-height:1.35;}
.ss-card span{color:var(--text-dim);font-size:15px;line-height:1.55;}
/* --- Landing points (tables, drawn diagrams, real result samples) --- */
.ss-vis{margin:0;display:grid;gap:10px;min-width:0;}
.ss-vis figcaption{color:var(--text-dim);font-size:13.5px;line-height:1.5;}
.ss-vis-table{width:100%;border-collapse:collapse;min-width:520px;}
.ss-vis-table thead th{color:var(--text);font-weight:600;font-size:14px;text-align:left;padding:10px 14px;background:var(--surface);}
.ss-vis-table tbody th{color:var(--text);font-weight:500;font-size:14px;text-align:left;padding:10px 14px;background:var(--surface);}
.ss-vis-table td{color:var(--text-dim);font-size:15px;line-height:1.55;text-align:left;padding:10px 14px;background:var(--surface);}
.ss-vis-table tbody tr+tr th,.ss-vis-table tbody tr+tr td{border-top:1px solid var(--line);}
.ss-vis-compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:14px;}
.ss-vis-col{background:var(--surface);border-radius:14px;padding:16px;display:grid;gap:10px;align-content:start;min-width:0;}
.ss-vis-col-alt{background:var(--surface-alt);}
.ss-vis-col-label{color:var(--text);font-weight:600;font-size:15px;}
.ss-vis-flowlist{list-style:none;margin:0;padding:0;display:grid;gap:8px;}
.ss-vis-step{background:var(--surface-alt);border-radius:8px;padding:9px 12px;color:var(--text-dim);font-size:14px;line-height:1.5;min-width:0;}
.ss-vis-col-alt .ss-vis-step{background:var(--surface);}
.ss-vis-code{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px;}
.ss-vis-codepanel{min-width:0;display:grid;gap:6px;align-content:start;}
.ss-vis-codelabel{color:var(--accent);font-size:12.5px;font-weight:700;letter-spacing:.06em;}
.ss-vis-codepanel pre{margin:0;background:var(--surface);border-radius:10px;padding:12px 14px;font-family:var(--mono,monospace);font-size:12.5px;line-height:1.6;color:var(--text-dim);white-space:pre-wrap;overflow-wrap:anywhere;}
.ss-vis-chips{display:flex;flex-wrap:wrap;gap:8px;}
.ss-vis-chip{background:var(--surface-alt);border:1px solid var(--line);color:var(--text-dim);border-radius:999px;padding:7px 13px;font-size:14px;line-height:1.4;}
.ss-vis-flow{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:8px;}
.ss-vis-flow .ss-vis-step{background:var(--surface);display:flex;align-items:center;}
.ss-primary-link{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;}
@media (max-width:900px){.ss-split,.ss-use-grid{grid-template-columns:minmax(0,1fr);}}

/* --- Doc pages: contact + the five legal documents --- */
.ss-doc-hero h1{font-size:clamp(30px,3.8vw,44px);max-width:24ch;}
.ss-doc-hero .ss-hero-lead{max-width:62ch;}
.ss-hero-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;}
.ss-hero-actions .ss-primary{width:auto;min-width:190px;padding:0 22px;}
.ss-hero-actions .ss-quiet{display:inline-flex;align-items:center;min-height:44px;}
.ss-doc{max-width:760px;margin:0 auto;padding:0 24px 72px;display:grid;gap:44px;align-content:start;}
.ss-doc-sec h2{font-size:21px;font-weight:600;margin:0 0 10px;letter-spacing:-.01em;}
.ss-doc-sec p{margin:0;color:var(--text);font-size:16px;line-height:1.65;}
.ss-doc-sec p a{color:var(--accent);text-underline-offset:3px;}
.ss-doc-sec p a:hover{color:var(--text);}
.ss-doc-sec p a:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px;}
.ss-cards2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px;}
@media (max-width:720px){.ss-cards2{grid-template-columns:1fr;}}

/* --- Contact form --- */
.ss-form{background:var(--surface);border-radius:var(--radius);padding:22px;width:100%;}
.ss-form h2{font-size:19px;font-weight:600;margin:0 0 16px;}
.ss-form-field{margin:0 0 14px;min-width:0;}
.ss-form label{display:block;color:var(--text-dim);font-size:14px;margin:0 0 6px;}
.ss-form input,.ss-form textarea{width:100%;background:var(--surface-alt);border:2px solid var(--edge);border-radius:var(--radius-inner);color:var(--text);font:inherit;font-size:16px;padding:11px 12px;}
.ss-form input:hover,.ss-form textarea:hover{border-color:var(--accent);}
.ss-form input:focus-visible,.ss-form textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-form textarea{resize:vertical;min-height:150px;line-height:1.55;}
.ss-form-send{width:100%;margin-top:2px;}
.ss-form-send:disabled{filter:brightness(.55) saturate(.7);cursor:progress;}
.ss-form-status{color:var(--text-dim);font-size:14.5px;line-height:1.55;margin:10px 0 0;min-height:1.2em;}

/* --- Pricing page --- */
.ss-billing{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:0 0 18px;}
.ss-toggle{display:inline-flex;background:var(--surface-alt);border:2px solid var(--edge);border-radius:999px;padding:4px;gap:4px;}
.ss-toggle button{appearance:none;border:0;background:transparent;color:var(--text-dim);font:inherit;font-size:15px;font-weight:600;padding:8px 18px;min-height:44px;border-radius:999px;cursor:pointer;}
.ss-toggle button:hover{color:var(--text);}
.ss-toggle button:active{color:var(--accent);}
.ss-toggle button:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
.ss-toggle button.is-on{background:var(--accent);color:var(--on-accent);}
.ss-toggle-note{color:var(--text-dim);font-size:14px;line-height:1.5;}
.ss-plan-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:stretch;}
@media (max-width:900px){.ss-plan-grid{grid-template-columns:1fr;}}
.ss-plan-card{background:var(--surface);border-radius:var(--radius);padding:20px;display:flex;flex-direction:column;gap:12px;min-width:0;}
.ss-plan-card.ss-plan-rec{background:var(--surface-alt);}
.ss-plan-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;}
.ss-plan-head strong{font-size:18px;font-weight:600;}
.ss-rec{background:var(--accent);color:var(--on-accent);border-radius:999px;font-size:12.5px;font-weight:700;padding:4px 10px;white-space:nowrap;}
.ss-price{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;}
.ss-price-big{font-size:34px;font-weight:600;letter-spacing:-.02em;line-height:1;}
.ss-price-unit{color:var(--text-dim);font-size:14px;}
.ss-price-struck{color:var(--text-dim);text-decoration:line-through;font-size:15px;}
.ss-price-sub{color:var(--text-dim);font-size:13.5px;line-height:1.5;}
.ss-plan-list{list-style:none;margin:0;padding:0;display:grid;gap:8px;align-content:start;}
.ss-plan-list li{color:var(--text-dim);font-size:15px;line-height:1.5;padding-left:18px;position:relative;}
.ss-plan-list li::before{content:"";position:absolute;left:0;top:.5em;width:7px;height:7px;border-radius:2px;background:var(--accent);}
.ss-plan-btn{margin-top:auto;width:100%;min-height:48px;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--radius-inner);font:inherit;font-weight:600;font-size:15.5px;text-decoration:none;cursor:pointer;background:var(--surface-alt);border:2px solid var(--edge);color:var(--text);text-align:center;}
.ss-plan-btn:hover{border-color:var(--accent);}
.ss-plan-btn:active{background:var(--surface-deep);border-color:var(--accent);}
.ss-plan-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}
a.ss-plan-btn.is-primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);}
a.ss-plan-btn.is-primary:hover{filter:brightness(1.08);}
a.ss-plan-btn.is-primary:active{filter:brightness(.86);}
.ss-plan-note{color:var(--text-dim);font-size:13px;line-height:1.5;}
.ss-scroll{contain:inline-size;}
.ss-plan-table{width:100%;border-collapse:collapse;font-size:14.5px;min-width:640px;}
.ss-plan-table th,.ss-plan-table td{text-align:left;padding:10px 14px;vertical-align:top;}
.ss-plan-table thead th{color:var(--text);font-weight:600;font-size:14px;}
.ss-plan-table tbody th{color:var(--text);font-weight:500;font-size:14px;}
.ss-plan-table td{color:var(--text-dim);}
.ss-plan-table tbody tr{background:var(--surface);}
.ss-plan-table tbody tr+tr{border-top:1px solid var(--line);}
.ss-plan-table .ss-rec-col{background:var(--surface-alt);}
.ss-rec-inline{display:block;margin-top:2px;color:var(--accent);font-size:12.5px;font-weight:700;}
.ss-visually-hidden{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0;}

@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none !important;transition:none !important;}}

/* --- Guide: transcript cues (how-to-add-captions page) --- */
.ss-guide-transcript{display:grid;gap:10px;min-width:0;container-type:inline-size;}
.ss-guide-cue{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:start;background:var(--surface-alt);border-radius:var(--radius-inner);padding:10px 12px;}
.ss-guide-ts{font-family:var(--mono);font-size:14px;color:var(--accent);font-variant-numeric:tabular-nums;white-space:nowrap;padding-top:2px;}
.ss-guide-text{font-size:16px;line-height:1.5;color:var(--text);min-width:0;overflow-wrap:anywhere;}
/* A narrow card cannot hold the nowrap timestamp beside its text: stack the
   cue (same treatment as the small-screen media query below) so the caption
   line keeps a readable column and the timestamp wraps instead of clipping. */
@container (max-width:380px){
  .ss-guide-cue{grid-template-columns:minmax(0,1fr);}
  .ss-guide-ts{white-space:normal;overflow-wrap:anywhere;}
}
.ss-guide-text strong{color:var(--text);}
`;
