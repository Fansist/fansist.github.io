# DESIGN.md: fansist.github.io

The design record for Erez Ofer's portfolio. If the CSS drifts from this file, this file wins.

## Discovery

- **Artifact:** personal portfolio, one long page.
- **Subject:** what Erez has built. Limud, the AI learning platform Erez co-founded and runs as CTO (one of three
  founders). World History Visualization, the animated history-map channel Erez runs. 42 sample sites for San Diego
  businesses that had none. firePlaceGame, a game in progress.
- **Audience:** anyone checking out Erez's work: judges, collaborators, viewers, people Erez builds for.
- **Single job:** show the work quickly and send people to it.
- **Brief from Erez:** flashy, fire palette (orange, red, gold), animated gradient background, custom cursor
  with a trail, 3D tilt and spotlight cards, scroll animations, a typing intro, stat counters, a timeline,
  GitHub as the only contact. Run anti-slop passes without losing the flash.
- **Adjectives:** hot, forged, restless, exact.
- **Essence:** near the fire.

## Decision sheet

| Line | Decision |
| :--- | :--- |
| SUBJECT | A builder's portfolio: four things Erez made, shown with their real numbers. |
| GROUND | A hearth and a forge: charcoal, embers, heat rising, metal cooling from red to white. Plus the vernacular of the work itself: year counters, changelog versions, map dates. |
| PALETTE | `char #120a06` page ground, a committed brown-black (not a neutral `#111`). `soot #1d110a` and `ash #2a190f` are the two surface steps. `bone #f6e7d4` text. `smoke #c4a891` muted text. `blood #d42a1b`, `ember #ff5a1f` and `flame #ffb627` form the heat ramp, and `glow #ffe3a3` is its white-hot end. The ramp is used as a heat scale, never as decoration on its own. |
| TYPE | Display: Big Shoulders Display, a condensed grotesque cut for signage and stamped metal, set very large. Text: Hanken Grotesk, with tabular numerals for every count. No monospace. |
| SPACE | Inside components: 8, 12, 16, 24. Between sections: 128 to 176 (clamp). |
| SHAPE | One radius, 4px, like a cut plate. Pills (999px) only for filter chips. Elevation by tonal step, no drop shadows. Heat shows as a radial fill inside a surface, never as a halo around it. |
| MOTION | Eight moments: (1) name forged on load, (2) the typed line, (3) the ember field, (4) cursor sparks, (5) card tilt and heat, (6) headings cool from ember to bone on arrival, (7) counters and the views chart burn in, (8) the timeline fuse burns with scroll. Durations 120 to 900ms, ease-out. All of it stops under reduced motion and under the Pause fire button (WCAG 2.2.2). Content is never gated on an animation: everything is visible by default. |
| SIGNATURE | The cursor is a torch. It throws sparks, heats whatever card it touches, and the timeline burns like a fuse as you scroll. |

## Critique against the default

- The default dark portfolio is a near-black page with one acid accent. Here the ground is a committed warm
  charcoal and the accent is a four-step heat ramp with a meaning (hotter means more).
- The default hero is a big name, a role line and two buttons. Here the name is forged in, and the line under it
  is typed from what Erez actually makes.
- The default stats band is big numbers over small labels. Here the counts live inside sentences.
- The default project grid is identical cards. Here each project gets a different form. Limud gets an interactive
  rewrite demo, the channel gets a views chart plus a video wall, the sites get a filterable plate grid, and the game gets a
  screenshot gallery.

## Accessibility floor

Skip link, landmarks, one h1, visible focus (2px ember outline, 3px offset), `:active` on every control,
44px targets, keyboard-operable tabs and dialog, alt text, `prefers-reduced-motion`, a visible pause control,
4.5:1 text contrast on every ground.

## Slop audit

Run on December 9, 2026, against `index.html`, `404.html`, `assets/css/site.css` and `assets/js/site.js`.

**Static checker** (`check.mjs` from ItsRealAJ/Anti-Slop-Frontend-Skill, `--strict`): 0 errors, 0 warnings,
7 advisories.

- Fixed: `layout-animation`. The cursor ring grew by animating `width`/`height`; it now uses `scale`.
- Suppressed, with the reason on the line: `no-active-state` in `site.js`, which matched the `(hover: hover)`
  media query string, not a hover style.
- Left as is: 7 × `round-stat`, matching `100%` in CSS widths. There is no stat band of round numbers; every
  count on the page is the real figure (332, 539,577, 67, 42, 179, 286, 150, 693).
- One `deliberate-ignore colored-glow` in the CSS: the fuse spark is a light source, so its glow is honest.

**Web Interface Guidelines** (vercel-labs/web-interface-guidelines). Fixed:

- Curly quotes and apostrophes in all visible text.
- `text-wrap: balance` on headings, `pretty` on body text.
- `scroll-padding-top` so the sticky bar never covers an anchor target or a focused element (88px, 120px on
  phones where the bar has two rows).
- `touch-action: manipulation` on controls; `overscroll-behavior: contain` on the video dialog.
- `translate="no"` on the brand names: Erez Ofer, Limud, firePlaceGame.
- No layout reads inside the ember frame loop; the timeline fuse reads every position before writing; the site
  filter forces one reflow per click instead of one per card.

Declined, on purpose: Title Case (the page is sentence case throughout), "avoid first person" (it is a personal
portfolio), and putting tab and filter state in the URL (nothing on the page is worth deep-linking that way).

**Browser pass** (Playwright, desktop 1440×900, iPhone 13, reduced motion, JavaScript off):

- No console errors or warnings.
- No horizontal overflow on a phone; every control outside running text is at least 44px.
- With JavaScript off, every heading, paragraph and list item is visible.
- Reduced motion: no embers drawn, no custom cursor, no forging, a static typed line.
- Fixed during the pass: the video dialog paints above every z-index, so the torch cursor sat under it with the
  system cursor hidden. The system cursor now returns while the dialog is open.

## Images

Every picture on the page is real; none is a stock image or a mock-up of a product.

- Portrait: the photo from the limud.co team page (`public/team/erez-ofer.jpg` in the Limud repo).
- Video thumbnails: the channel's own YouTube thumbnails and Shorts covers, saved through vidIQ on
  December 9, 2026 and served from this site, so nothing loads from YouTube until a video is played.
- Build a Fire: the game's own store screenshots (`steam/store/screenshots/` on the
  `claude/kind-mayer-a7cdam` branch of firePlaceGame).
- Limud: captured from the live limud.co on December 10, 2026. The homepage on a laptop and a phone,
  and three screens from limud.co's public demo (limud.co/demo, the Ofer Academy accounts): the
  teacher's materials page, a teacher's student file and the parent dashboard. Only the orange
  "You're viewing a demo" banner is cropped off. All the data in them is the demo's.
- The 42 sites: screenshots of each site taken for this page.

## The hero fire and the easter egg

- The fire is a ray-marched volume in plain WebGL 2 (`assets/js/fire.js`), not three.js: a few
  kilobytes instead of six hundred. Noise is stretched upward so it grows into tongues, coloured with
  the same heat ramp as the rest of the page. It renders at half resolution and drops further if
  frames run long. It leans toward the cursor (capped so it never sweeps across the words) and flares
  on a click.
- It stops when Pause fire is pressed, when the hero scrolls away, or when the tab is hidden. Under
  reduced motion it draws one still frame. Without WebGL 2 the CSS heat glow stays.
- The words keep their contrast: a pool of smoke sits under them on wide screens, and the outline
  button has a solid ground. Measured over the moving fire, with the flames leaning toward the words,
  at 390, 1024 and 1440 px: every text element is 7:1 or better.
- Easter egg: typing `fire`, or five taps on the name, sets the page ablaze for four seconds (a
  full-width fire, an ember burst, hot headings, sparks) and says so in a toast and a status message.
  Paused or reduced motion: it explains instead of moving. No flashing: nothing changes faster than
  the flames already do.

## Speed

Lighthouse, run locally before and after (December 16, 2026):

| | Performance, phone | Performance, desktop | Main thread blocked (phone / desktop) |
|---|---|---|---|
| Before | 67 | 61 | 2,580 ms / 4,030 ms |
| After | 97 | 100 | 10 ms / 0 ms |

Almost all of the "before" was the hero fire drawing on the CPU in a browser with no graphics
chip, at about 150 ms a frame. Now the fire asks for a hardware context only
(`failIfMajorPerformanceCaveat`) and refuses a software renderer by name, starts only once the
page is idle, fades in over the CSS glow, and gives up within about two seconds if frames are
still hopeless. Phones also get smaller copies of the big screenshots and the portrait
(`srcset` and `sizes`). Accessibility, best practices and SEO were already 100.

## Game sections that look like their games

Build a Fire, Fathomless and Geolinn each get a section themed by the game itself, not by this site.
Every colour, face and motion below is taken from the game's own source.

- **Build a Fire** stays in the site's fire palette: it is the one game that is about fire.
- **Fathomless** (`#fathomless`): the page dives into the game's abyss (`#01070b`), with its sonar cyan
  (`hsl(190 95% 70%)`), its thin, wide-tracked uppercase title and its four zones in the hues
  `js/config.js` gives them (190, 262, 322, 138). The background is a cave that only a ping reveals,
  the game's one mechanic: click or tap the water, or wait for the submersible's own pings. Echoes
  fade to a faint memory, as the README says mapped walls do. The cave sits in the padding and side
  margins, never behind words. It stops with Pause fire; reduced motion shows a still chart.
- **Geolinn** (`#geolinn`): the page turns into its atlas. Paper `#f3ead6`, Geolinn's own contour
  SVG, its sea teal and terracotta, its pill buttons and its faces, Fraunces and DM Sans (self-hosted,
  registered by `games.js` only when the section comes within about a screen of view; declared in
  CSS, Lighthouse's browser fetched all 170 KB with the page and the phone score fell to 84). Fraunces is on the anti-slop
  list of overused faces; here it is used because it is Geolinn's face, which is the point.
- The playable prompt, "Name a country in Africa", is scored by Geolinn's own engine: the answers,
  accepted spellings, points, tiers, "1 in N" shares, common answers and rare finds were computed by
  running `buildAtlas`, `matchGuess`, `scoreAnswer` and `summarize` from the Geolinn repo on its data
  (`assets/data/geolinn-africa.json`, 6 KB gzipped). Name matching and typo tolerance are ported from
  its `js/text.js`, so it accepts what the game accepts.
- The cursor takes each game's colours over its section (sonar cyan, or teal and terracotta), and
  fire sparks stay out of both.
- Contrast, every new text colour on its ground: lowest 5.2:1 for text (Geolinn's teal italic, which
  is large) and 5.9:1 for body text; the input placeholder is 3.5:1.
