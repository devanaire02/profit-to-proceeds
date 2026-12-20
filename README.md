# From Profit to Proceeds

An A.A.I. Research Intelligence tool for business owners. It follows one owner's money from yearly profit to sale proceeds, with Illinois-first math for sole proprietors, partnerships, S corporations and C corporations.

Live link: https://devanaire02.github.io/profit-to-proceeds/

## What it is

Two doors, five tabs, and a Present mode. The tabs are Opening, While you own it, When it changes hands, Before you sign and What's timely. The two doors are the two middle tabs.

- **While you own it**: six pages (Which plan fits, Salary or distributions, QBI deduction, Illinois entity tax, HSA and family on payroll, Traps).
- **When it changes hands**: a ledger of one sale price and six ways to be paid.
- **Before you sign**: five gates. **What's timely**: this year's thresholds and links to sibling tools.
- **Present**: steps through the pictures with → / Space / PageDown forward, ← / PageUp back, F for the full view, Esc to leave. Nothing runs on a timer.

Plain HTML, CSS and ES modules. No framework, no build step. Fonts are Newsreader and Archivo, served from `css/fonts.css`.

## Files

- `index.html`: the page shell.
- `css/site.css`, `css/fonts.css`: look and fonts.
- `js/tax.js`, `js/own.js`, `js/sale.js`, `js/plans.js`: the math, as pure functions (inputs and a year's figures in, plain data out).
- `js/figures.js`: yearly figures (see below).
- `js/app.js`, `js/opening.js`, `js/ownit.js`, `js/ledger.js`, `js/before.js`, `js/timely.js`, `js/drawer.js`, `js/present.js`, `js/format.js`: the page.
- `tests/`: the checks. `docs/`: the approved design and the plan.

## How to test

Node 20 or newer, and Chrome for the page checks. Page tests start their own tiny local server (ES modules don't load over `file://`).

```
node --test tests/          # the math and figures
node tests/site.mjs         # the page: header, tabs, every view, Present, request origins
node tests/sweep.mjs        # sizes and zoom sweep
node tests/print-check.mjs  # print view
```

## Figures

`js/figures.js` holds a built-in copy of the yearly figures, kept in one marked block at the top, with a `source` and `lastVerified` for each year (2026 and 2027). The page shows the year and the checked date.

- `FIG` mirrors `limits.json` and `BIZ` mirrors `business.json`, both in the public repo `devanaire02/figures` (GitHub Pages).
- On open, the page pulls both files. A year replaces the built-in one only if its fields match, every number is within range of the built-in value, and it was checked no earlier. If the pull is blocked, the built-in copy is used.
- localStorage keys: `aai_biz_figures_v1` (limits) and `aai_biz_business_v1` (business). They hold the last good pull.
- The default year follows today's date, and a year switch covers next year.

**Yearly update:** the December pull request on `devanaire02/figures` covers `business.json` (step 5 of "The December update" in that README). Merge it, and the page picks it up. To change the built-in copy, edit the `FIG` and `BIZ` block in `js/figures.js` to match.

`business.json` is prepared in a local clone of the figures repo and is not pushed yet.
