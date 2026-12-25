# Timko – design

Visual reference: vault `01-Projects/Timko/mockups/2026-12-22-hlavna-obrazovka-v5.html`. A larger visual change needs a new mockup first.

## Rule 60-30-10
- 60 % neutral: page `#F7F7F5` and white surfaces.
- 30 % secondary: `#A3A3A3` for borders, inactive icons, dots, dashed lines. Muted text uses a darker step (`--secondary-text` `#6B6B6B`) to stay readable.
- 10 % accent: `#0F0F0F` for the primary button, selected chip, selected day, active tab, the hero card, running sleep and chart marks.
- Category is never carried by color alone: every kind has an icon and a name. The icon square of a record is tinted per kind with pastel tokens `--tint-feed`, `--tint-solid`, `--tint-sleep`, `--tint-diaper`, `--tint-measure`, `--tint-med`, `--tint-temp`, `--tint-tooth` (same in both themes, icon `--on-tint`). Rows and cards stay neutral. Pastels are used only there and on the allergen `.tag` of a solid-food record and the `.pill` of a norm card (`--on-tint` text).

## Tokens
All colors are defined in `style.css` only, in two layers.
1. **Base** (change a palette here): `--neutral-60`, `--surface-60`, `--secondary-30`, `--secondary-text`, `--secondary-line`, `--secondary-soft`, `--accent-10`, `--on-accent`, `--band-alpha`, `--scrim`.
2. **Roles** (used by components, never by hex): `--bg`, `--surface`, `--surface-sunken`, `--text`, `--text-muted`, `--border`, `--icon`, `--icon-muted`, `--primary`, `--on-primary`, `--chart-1`, `--chart-grid`, `--chart-axis`.

Dark theme overrides only the base layer (`:root[data-theme="dark"]`). Theme setting: `light` (default), `dark`, `system`.
Spacing `--space-1..6` (4, 8, 12, 16, 24, 32), radius `--radius` 22 px, fields `--radius-field` 16 px, minimum tap target `--tap` 44 px.

## Rules
- No `style="..."` and no `<style>` blocks. A dynamic value is a CSS custom property set on the element.
- Flat: no shadows, no gradients. Separation by surface, 1 px border or space.
- Focus: `:focus-visible` 2 px outline in `--primary`.
- Motion only for state (sheet 220 ms ease-out), off with `prefers-reduced-motion`.
- Charts: one series, bars at most 24 px wide with 4 px rounded top, 2 px lines, dashed average line, a table view next to each chart.

## Components
`.head`, `.view`, `.tabbar` (shell) · `.card`, `.list` + `.row` + `.icon-box` + `.tags` / `.tag` · `.week`, `.hero`, `.actions` + `.action` · `.segmented`, `.swatch`, `.chips` + `.chip` (one or many `aria-pressed`), `.field` (+ `.field-error`, `.hint`, `.suggest`), `.btn` / `.btn-ghost` · `.scrim` + `.sheet`, `.toast` · `.calendar`, `.month-bar` · `.teeth` + `.tooth` · `.norm` + `.meter` + `.pill` (`--in`, `--under`, `--over`; status is always written, band token `--norm-band`) · `.stats`, `.chart` (`.grid`, `.axis`, `.ref`, `.mark`, `.line`, `.band`, `.zone` = norm range).
Selected state is `aria-pressed="true"` (or `aria-current`), not a modifier class.

## Palettes

`data-palette` on `<html>` (setting `palette`: `uhol` default, `ocean`, `les`, `slivka`, `terakota`) overrides only the layer 1 neutral, secondary and accent tokens, with a light and a dark block each. `--tint-*` and `--norm-band` do not change. Text, muted text and buttons keep at least 4.5:1 contrast in every palette.
