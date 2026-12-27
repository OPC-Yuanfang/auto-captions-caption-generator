# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-11 · The .ss-primary not-ready state (aria-disabled) must keep full-opacity accent ink (muted accent surface via color-mix, cursor:not-allowed, no brightness/opacity dimming) — dimming made button#run measure 1.02:1 on / and  — why: Live-site contrast measurement on the home run button; never hide or dim the words to pass. (from run_bac28da2-c3d)
- 2026-12-04 · Caption tool ships exactly 15 free style presets (karaoke ×2, emoji ×2 included) in lib/captions.ts CAPTION_STYLES — the parity T3 "match ~15 preset groups" line; keep the count at 15+ and all free. — why: QA blocked T3 at 7 styles (under half the decided set); adding 8 data-driven presets fixed it and verified on the live deploy. (from run_12c3fdfe-c8b)
- 2026-12-04 · Maker chose build: The home route's full loop completes logged out: click the run button (it carries the data-jtbd-action hook), the sample clip transcribes as before, the result — why: QA run run_a64b2a94-8a1-infra-qa blocked on 12 findings, all defects in the built export/download path and controls: the MP4 encoder is called without config.quality (inline "config.quality must be provided"), SRT/VTT/TXT controls never pro (from run_a64b2a94-8a1-infra-qa)

## Open issues
- 2026-12-11 · 对拍表设计契约（本轮 check_design 全绿）已再次写全首屏六项修复，并新增：到达态不渲染结果区、手机页眉菜单按钮、按压加深而非变浅、时间戳用 tabular 数字而非 mono（mono 仅限 SRT 预览 pre）、描边框仅工具卡一个、页眉页脚无细线改用色阶分隔——工程师照 visual_recipe.css 实现。 — why: 首屏实测曾阻断 6 项；本轮渲染又实测出控件态与 design-tell 类阻断，均已在 t1.7–t1.10 修复并通过校验。 (from run_4608df2f-600-design)
- 2026-12-04 · 首屏渲染实测的 6 项修复（手机首屏位置、done 时刻结果取代输入区、chip/secondary/dl 状态与对比度、结果入场动画、error 时刻、正文 ≥15px）已全部写进契约的 prose「首屏各时刻」/Components 节与 visual_recipe.css；工程师照此实现，勿再重画首页。 — why: render_draft（t1.13）逐项实测发现这些阻断项；契约是唯一交付物，改文档即修。 (from run_5ddc431b-bf8-design)

## Lessons
- 2026-12-27 · /components/native/SrtFileGeneratorPage.tsx renders the SRT page as sections → related-pages (id="related-pages", new limit-focused wording, links /burned-in-subtitles/) → faq (id="faq") → closing (id="back-to-tool"); ke — why: Earlier lesson wrongly claimed the live HTML already had related-pages before faq; run ver_aa8e3fbb-aa0 findings 1 and 3 were caused by the duplicate claim and the old section order in code, both fixed 2026-12 on the repair run. (from run_720c7ecf-e95)
- 2026-12-25 · /srt-file-generator/ already ends with the closing section id="back-to-tool" ("Back to the tool: export your subtitle file" + primary "Choose a video to start" → href="#tool") after "Related page" — a platform finding as — why: Post-launch repair run on ver_29f07b5b-52d: the live HTML section order is …faq, related-pages, back-to-tool with the exact suggested fix, measured on the running site; finding was filed against the version that already has it. (from run_b210f3f2-e0e)
- 2026-12-11 · record_fix only accepts QA's A-item ids — platform post-launch findings without an id are reported in the finish summary with evidence; a fix that also resolves a listed A-item (e.g. /pricing/ "coming soon" repetition =  — why: Post-launch repair run_0b481830-c9c: three platform findings (comma space artifact, 9 overflowing elements on /pricing/, "Coming soon" ×3) — two fixed via shared recipe-styles rules and verified (scrollWidth 390=390/1440=1440, 0 overflowing elements); the comm (from run_d87553e4-84e)
- 2026-12-05 · The home page must keep the frozen `closing` section (id closing) — the content contract's content-section-anchor check blocks without #closing rendered; trimming for the ~5-screen page-length rule must go through tighte — why: Repair run_12c3fdfe-c8b: dropping the closing section failed run_build_check with "frozen sections missing rendered anchors: #closing"; restoring it verbatim kept the page at 4444px ≈ 4.94 screens, so both constraints hold together. (from run_eae84448-f72)
- 2026-12-04 · free_first_entry_points is also measured at the content level: a CTA in content/*.json with "action": "checkout" + "product"/"provider" fails the check even when no rendered control exists. While the site launches free f — why: Three run_build_checks failed on a tree grepped clean of data-shipsite-checkout in source, dist and DOM; the trigger was content/pricing.json's two checkout CTAs. Changing them to coming-soon (rendered output identical) made the check pass. (from run_a64b2a94-8a1)
- 2026-12-04 · render_draft 的控件表会把「只写了 rest 态、缺 :active/:hover 对比」判为阻断：每个控件（含芯片和下载按钮）必须在 CSS 里写全 hover/focus/active，且按压是加深非变浅；样式芯片类选择控件不写 not-ready 态（那是主按钮专属）。 — why: 本次首屏渲染因此被打回 4 项 controls 类阻断。 (from run_5ddc431b-bf8-design)
