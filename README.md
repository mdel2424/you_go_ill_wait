# The house of references

A finished, buildless, independent companion to sewerperson's **you go, ill wait**: all 14 track files, 19 reference/comparison entries, 58 cited sources and four thematic trails.

A compact Y2K fansite: Tahoma and Courier, midnight-blue window bars, charcoal panels, hand-drawn pixel icons, ordinary underlined links, a simple track list, collapsible rabbit holes, 88×31 badges and a little room ring. The entire interface uses a dark theme by default, including song files, dialogs, inputs and browser controls. Snow is on by default and can be toggled off. Reduced-motion settings pause it automatically.

## Open it

Double-click **index.html**. The archive works directly from disk with no build or installation. Search, track files, filters and trails use classic scripts, so there is no file-URL module restriction.

For a local HTTP preview:

```sh
npm run dev
```

Open **http://localhost:4173**. You may select another port with the PORT environment variable. Stop the server with Ctrl+C.

The only online presentation resources are the original album cover and a SoundCloud player loaded after you choose to listen. All fonts are system fonts and the pixel drawings are inline SVG. Music does not autoplay. Only visited songs and the snow setting are saved in browser storage. The site remains usable when storage is unavailable.

## Explore it

- Search by song, film, concept or motif. Press **/** to focus search.
- Switch between list and little-house views, or filter by reference type.
- Open a dossier and use **← / →** to move through tracks. The same keys follow a selected thematic trail.
- Press **Escape** to close a file or cabinet. Track addresses use **#track/song-id**.
- Each file starts with direct or highly likely references, followed by themes. Possible connections and source notes fold open; each reference has its own evidence and citations.
- Toggle snow. Reduced-motion preferences disable it automatically.
- Open the source cabinet or the plain-text research ledger for evidence and limitations.

## Research

Read **research.md** for the audit and source catalogue. **data.js** contains the structured content. Direct source matches, strong inferences and open comparisons stay separate; no unsupported artist-confirmation badge is used. Sample matches were made through transcriptions rather than independently auditioned audio. The final pass corrected the pigeon hole number, clarified SoundCloud upload chronology and added Capcom’s original Uroboros context; no new artist confirmation was found.

## Validation

The runtime has no dependencies. Development uses Playwright and Node's built-in test runner.

```sh
npm ci
npx playwright install chromium
npm test
```

Tests cover research/source integrity, public-file serving, search, filters, all 14 dossier openings and restored keyboard focus, snow defaults and persistence, migration of visited songs from the previous version, collapsed evidence and possible connections, valid and malformed deep links, keyboard trails, mobile overflow, direct file-URL opening, click-to-load music and reduced motion at startup and during a visit. They produce desktop and phone preview PNGs. Playwright needs its matching Chromium installed for the browser checks.

## Files

- **index.html** — compact fansite structure and original pixel house
- **styles.css** — responsive visual system and accessibility preferences
- **app.js** — interactions, original pixel drawings, visited songs and snow
- **data.js** — sourced dossiers, confidence labels and cross-album trails
- **research.md** — standalone audit, open questions and bibliography
- **serve.mjs** — small static HTTP preview server
- **archive.test.mjs** — data, HTTP and browser verification

The artwork inside the track files is original symbolic illustration, not a poster or still from the referenced films. Album cover and music rights remain with their respective owners. This is a fan project, unaffiliated with sewerperson.
