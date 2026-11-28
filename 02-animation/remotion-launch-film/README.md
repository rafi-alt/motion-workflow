# Launch film in Remotion

A 43.5-second vertical launch film for a SaaS product, written in React and rendered to MP4 with [Remotion](https://www.remotion.dev). The brand ("Acme", example.com), logo and palette are placeholders.

- **Format:** 1080×1920, 60 fps, 2610 frames
- **Scenes:** 10 scenes of mock product UI: app cards, an incoming-activity feed, a missed-lead value, an admin-at-night state, call and chat flows, SMS and email updates, an escalation alert, and a logo outro.

## What drives the output

Everything that changes between revisions is in [`src/config.ts`](src/config.ts):

| Setting | What it controls |
|---|---|
| `BRAND` | Product name and URL, used in the headlines, UI labels and outro |
| `FPS`, `W`, `H` | Frame rate and canvas size |
| `SCENES` | Each scene's start and end frame, timed to a voiceover |
| `COPY` | All on-screen text and numbers, per scene |
| `AUDIO` | Voiceover and music files in `public/`, plus the music level |

Colours are role tokens in [`src/theme.ts`](src/theme.ts), and so are the four cubic-Bezier easing curves the moves share. Each scene is a function of the current frame (`useCurrentFrame()`), so any frame can be rendered on its own and comes out the same every time.

Fonts (Plus Jakarta Sans, Montserrat) load through `@remotion/google-fonts`. [`src/Root.tsx`](src/Root.tsx) holds the render until `document.fonts.ready`, so no frame is drawn in a fallback font.

## Run it

```bash
npm install
npm run studio      # live preview with a timeline scrubber
npm run stills      # review frames → out/stills/*.png (half size)
npm run render      # → out/launch-film_1080x1920.mp4
```

`npm run render` calls:

```bash
remotion render LaunchFilm out/launch-film_1080x1920.mp4 --codec=h264 --crf=16 --pixel-format=yuv420p
```

That gives H.264 with near-lossless quality (CRF 16) in yuv420p, which plays in browsers, on phones and on social platforms. Remotion renders frames in headless Chromium and encodes them with its bundled FFmpeg. On the first run it downloads the headless browser.

## Audio

No audio comes with the repo. Put a voiceover and music in `public/` and name them in `AUDIO`. With both left `null`, the film renders silent. The music fades in over 30 frames, holds at `musicVolume` and fades out over the last 90.

## Licence

The code in this repo is yours to read and adapt. Remotion has its own licence: it is free for individuals and companies with up to three employees, and larger companies need a company licence. See [remotion.dev/license](https://www.remotion.dev/license).
