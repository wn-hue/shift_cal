# 교대 루틴 app icon

Updated 2026-10-26 by combining the previous minimal blue calendar-arrow symbol with the hierarchy of the user’s Apple Calendar reference. The fixed brand artwork reads “일요일” over “25”; it is not a live date indicator.

Meaning supplied by the user: 25 represents payday, Sunday represents a more comfortable weekend, and the perimeter arrow represents the ongoing shift routine. This branding update does not change payroll date calculations.

Design: one near-black, a pale gray full-bleed background, small centered Korean weekday above a large 25, two binding tabs and a lower-right arrow integrated into the calendar outline. No separate check, nested arrow ring, yellow or dimensional effects. All PNGs are opaque square assets for OS masking.

Edited with the built-in image_gen tool; macOS sips exports the required sizes. Master: `shift-routine-icon-1024.png`; web: 512px / 192px; Apple touch: 180px. Both native Xcode icon catalogs use the 1024px master. Installed iOS apps need a new build to display the changed icon.

Prompt: Keep the previous muted-blue minimal rounded calendar outline, two binding tabs and lower-right arrow. Use the Apple Calendar image only for typography hierarchy. Add exact Korean “일요일” centered above exact large “25” in the same blue. Clear sans-serif lettering, generous spacing and legible counters. Preserve a flat, restrained one-accent-color symbol with pale gray edge-to-edge background. No extra ornaments, text, money symbols, inset tile, frame, shadow, gradient or 3D effects.

Previous icon versions remain recoverable in Git history.

Latest recolor: built-in image_gen precise edit, retaining the same Sunday 25 symbol. Prompt: Change ONLY the blue ink to solid near-black #191919, including outline, arrow, binding tabs and Korean text 일요일 and number 25. Preserve layout, shapes, proportions, text, size and pale neutral background edge to edge. No blue, added elements, shadows or border. Square opaque icon. Exports use macOS sips.

## Typography refinement

The Apple Calendar reference guides typography only: a lighter, upright sans-serif 25 and a smaller medium-weight Korean 일요일. The black calendar-arrow symbol and pale background remain. Lettering is raster artwork, not an embedded Apple font.

Tool: built-in image_gen edit; macOS sips for size exports. Edit target was the previous black icon; the user’s Apple Calendar screenshot was a typography-only reference. Saved master: shift-routine-icon-1024.png. Web/iOS sizes remain as listed above.

Prompt: Change ONLY lettering inside the black calendar-arrow icon. Retain exact 일요일 over 25. Use an elegant light-weight neo-grotesque sans serif for 25, upright, thin uniform strokes about one third of previous heavy strokes, open counters and similar numeral height. Set Korean 일요일 in a compact medium-weight sans serif, about 15 percent smaller, centered with breathing room. Preserve black outline, binding tabs, integrated lower-right arrow, proportions and pale edge-to-edge background. No new elements, color, gradients, inset tile, shadows or 3D. Opaque square icon.

## Slimmer perimeter band

The latest icon keeps the black Sunday 25 calendar-arrow and its typography. The perimeter band and integrated arrow are approximately 40% thinner; binding tabs are slightly slimmer to match. Generated with the built-in image_gen editing tool, then exported with macOS sips to the existing 1024/512/192/180px assets. Native asset catalogs are updated; an installed iOS app requires a new build for its home-screen icon to change.

Edit target: previous `shift-routine-icon-1024.png`. Generated source: `/Users/seonjeongyoo/.codex/generated_images/01a11132-c7d9-7981-8e51-ed3dc24d376a/exec-4ad1dd25-f190-4ae3-bba5-042161ab1fbc.png`.

Prompt: Use case: precise-object-edit. Edit target: the supplied current Korean app icon. Make ONLY the thick black calendar perimeter band/outline and its integrated bottom-right arrow slimmer, reducing the band stroke thickness by approximately 40 percent (new thickness about 60 percent of current). Preserve the outer silhouette, overall symbol size and position, rounded calendar corners, and the continuous bottom-right arrow direction. Scale down the arrow head thickness proportionally so it is elegant rather than bulky. Slim the two binding tabs modestly to harmonize with the thinner outline, retaining their position. Preserve the exact interior text '일요일' and '25', their current typography, black color, size and placement. Preserve the pale near-white background filling the entire square edge to edge. Flat minimal near-black symbol, clean smooth antialiasing, no added colors, no new text, no shadow, no inset tile, no frame, no gradient, no 3D. Output one opaque square 1024x1024 app icon. Do not redesign the icon.

## Restored original black Sunday 25 icon

Current artwork was restored exactly from commit `fdd92d2` at the user’s request on 2026-10-26. It matches the supplied first-version home-screen reference: bold Sunday/25 lettering and the original thick calendar-arrow outline. All web sizes, SVG wrapper and both native asset catalogs use the original files, without image regeneration. Web icon URLs now use `sunday-25-original-2` for cache refresh. Installed native icons change after rebuilding and reinstalling the app.

## 2026-11-29 · 토스 스타일 흰 바탕 (B-1)

Replaced the black line icon with a Toss-style version chosen by the user: pure white background, a white calendar card with a soft blue shadow and thin gray edge, a Toss-blue (#3182F6) header band with two navy binding tabs, red (#F04452) “일요일” over a bold near-black (#191F28) “25”, and a small blue repeat badge at the lower right for the ongoing shift routine. The meaning is unchanged: 25 is payday; when the 25th is a Sunday, pay arrives two days earlier, so “일요일 25” reads as a paid, relaxed weekend.

Source: `shift-routine-icon.svg` (light) and `shift-routine-icon-dark.svg` (transparent background for the iOS dark icon). Rendered with headless Chrome at 1024px; text uses the system font and is rasterized in the PNGs. The tinted iOS icon is the dark version in grayscale.

Exports: `shift-routine-icon-1024.png` (opaque master), both Xcode catalogs (`ios-app`, `ios-alarm`) with AppIcon, AppIcon-Dark and AppIcon-Tinted, `WorkRoutineMark` 192px, web 512/192/180px, `favicon.ico` 32px and `app-icon.svg`. Web pages still reference `?v=20261102`, so browsers may show the cached old icon until that version string changes.

## 2026-11-29 · 원래 그림을 선명하게 (O-2, 흰 바탕)

The user returned to the original black calendar-arrow (“일요일” over “25”, perimeter arrow) and chose O-2: the same drawing rebuilt as vector shapes so edges stay crisp, with the band about 30% thinner than the raster original (50px at 1024), slimmer binding tabs with a clean gap, and one step lighter type (일요일 600, 25 600). Background is pure white. This replaces the Toss-style B-1 entry above.

Source: `shift-routine-icon.svg` (light) and `shift-routine-icon-dark.svg` (light ink on a transparent background for the iOS dark icon; the tinted icon uses the same file). Rendered with headless Chrome at 1024px; text uses the system font and is rasterized in the PNGs. Exports and web cache note are the same as the B-1 entry.
