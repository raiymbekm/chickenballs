# Chicken Balls Records

Updated 29 December 2026.

## Color palette

| Role | Color | Hex |
| --- | --- | --- |
| Primary | Vivid violet | #6322F2 |
| Primary | Cool green | #27d47b |
| Extended | Golden yellow | #FFC42E |
| Extended | Midpoint red | #F94A40 |
| Extended | Blue | #2563EB |
| Neutral | Near-black | #101010 |
| Neutral | Near-white | #F7F7F2 |

Vivid violet and cool green lead the identity. Golden yellow provides a warm, saturated accent clearly distinct from the green. Midpoint red keeps some coral warmth; blue provides a crisp, cool accent. Use near-white text on violet and blue; near-black text on green, yellow and red. These solid-color pairings meet 4.5:1 contrast. Check contrast over animated backgrounds separately.

## Typography

- League Gothic (`assets/fonts/LeagueGothic-Regular.woff2`, SIL OFL): display headings, campaign titles and expressive artwork. Always set in all caps. It replaces the custom ChickenBallsFont.ttf.
- Neue Haas Grotesk Display Pro (Adobe Fonts web project `pym3cdm`): body copy, track names and UI controls. 55 Roman is the main weight, 65 Medium is for buttons, labels and track names, and Bold is for display-size titles only. The hero label line is 45 Light in all caps. Adobe maps CSS 400 to 45 Light, 500 to 55 Roman, 600 to 65 Medium and 700 to 75 Bold. Falls back to Helvetica Neue, Helvetica, then Arial.
- League Gothic: the website hero title, "CHICKEN BALLS RECORDS". It stays near-white on purple on desktop, and black on green on phones, in both themes. The subtitle is "INDEPENDENT ELECTRONIC MUSIC LABEL".

## Logo

The logo is the "cbr" wordmark, version 44 ("Even, medium"): every line is as thick as the gaps between lines. Use the supplied SVG. Square icons such as the favicon use the letter b from the wordmark on its own. Preserve its proportions and leave at least one logo tile of clear space around standalone uses. Purple, green, black and white versions are allowed. Do not skew, crop or redraw the standalone mark.

## Shape rules

Use only sharp squares and rectangles, or rectangles with the same radius on every corner. Pills are allowed. Do not use leaf shapes or alternating corner radii.

- Large player and featured-release cards: shared 28 px radius.
- Featured release play button: a compact pill beneath the text and streaming links.
- Small controls: consistent rounded corners, or sharp rectangles.
- Album artwork: square.
- UI shape rules do not alter the silhouettes of service logos or illustrations.

## Icons and links

Use recognizable service marks for streaming platforms and social links. Preserve their silhouettes, provide accessible labels and tooltips, and change link color on hover. Show a service only when a verified destination exists for that track.

The previous custom pixel icons are preserved as editable SVGs in `assets/icons/pixel-backup/`. Playback, shuffle and theme controls can continue using the custom icon language. Platform marks are stored in `assets/icons/platforms/`.

## Visualizers

A uses two floating blooms with the original sound response, morphing between clover and organic forms mostly on the right. They drift and change size independently. Bass expands their centres; high notes create small outer ripples.

B uses travelling rows and expanding streaks with the original sound response. Keep tiles fully opaque and saturated with sharp edges against the background. Do not add feathering or gradients.

Phones use their own visualizer, "Cold to hot": a pixel slime on white that is blue, purple and pink when quiet and heats up to red, yellow and pink (#ff8ac9) with the bass. It never uses green, because the title panel beside it is green.

Respect reduced-motion preferences. Keep hero text legible and idle motion calmer than music-driven motion.
