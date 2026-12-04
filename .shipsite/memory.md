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
_(none yet)_

## Open issues
- 2026-12-04 · 首屏渲染实测的 6 项修复（手机首屏位置、done 时刻结果取代输入区、chip/secondary/dl 状态与对比度、结果入场动画、error 时刻、正文 ≥15px）已全部写进契约的 prose「首屏各时刻」/Components 节与 visual_recipe.css；工程师照此实现，勿再重画首页。 — why: render_draft（t1.13）逐项实测发现这些阻断项；契约是唯一交付物，改文档即修。 (from run_5ddc431b-bf8-design)

## Lessons
- 2026-12-04 · render_draft 的控件表会把「只写了 rest 态、缺 :active/:hover 对比」判为阻断：每个控件（含芯片和下载按钮）必须在 CSS 里写全 hover/focus/active，且按压是加深非变浅；样式芯片类选择控件不写 not-ready 态（那是主按钮专属）。 — why: 本次首屏渲染因此被打回 4 项 controls 类阻断。 (from run_5ddc431b-bf8-design)
