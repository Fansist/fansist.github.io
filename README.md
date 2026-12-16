# fansist.github.io

Erez Ofer's portfolio: [Limud](https://limud.co), the
[World History Visualization](https://www.youtube.com/@worldHistoryViz) channel,
42 sample sites for San Diego businesses, and a game in progress.

Live at **https://fansist.github.io**.

## How it's built

Plain HTML, CSS and JavaScript with no build step and no dependencies.

| File | What it holds |
|---|---|
| `index.html` | All the content. Everything is readable with JavaScript turned off. |
| `assets/css/site.css` | Every style, including the fire palette and the type scale. |
| `assets/js/site.js` | The effects: ember canvas, torch cursor, card tilt, typing line, counters, chart hover, timeline fuse, tabs, filters and the video player. |
| `assets/js/games.js` | The Fathomless sonar cave and the playable Geolinn prompt. |
| `assets/data/geolinn-africa.json` | Geolinn's scores for "Name a country in Africa", computed with Geolinn's own engine. |
| `assets/js/fire.js` | The hero's real-time fire: a ray-marched WebGL 2 shader. It runs only on a real graphics chip; elsewhere the CSS glow stays. Add `?forcefire` to the URL to test it on a machine without one. |
| `assets/fonts/` | Big Shoulders Display and Hanken Grotesk (SIL Open Font License), self-hosted. |
| `assets/img/sites/` | Screenshots of the 42 sample sites. |
| `assets/img/videos/` | The channel's YouTube thumbnails, served from here. |
| `assets/img/game/`, `assets/img/limud/` | Screenshots of Build a Fire and of limud.co. |
| `DESIGN.md` | Why the site looks and moves the way it does. |

A **Pause fire** button in the top bar stops every moving effect, and the
browser's reduced-motion setting turns them off from the start.

There is an easter egg: type `fire` anywhere on the page, or tap the big name
five times on a phone.

## Updating the numbers

The view, subscriber and site counts are written into `index.html` by hand.
Search for "as of" to find the dates they were last updated.

## Running it locally

Any static server works:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploying

Pushing to `main` runs `.github/workflows/pages.yml`. It copies the site files
into `_site` and publishes them to GitHub Pages.
