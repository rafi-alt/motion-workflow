# ChatApp app icon — extracted

## It isn't vector

The icon inside `Body.svg` and `Container.svg` is an **embedded 180 × 180
JPEG**, not artwork. There are no paths to pull out — it's a raster
illustration pasted into the SVG and painted into a 64 × 64 rect, so it was
already being displayed at about a third of its own resolution.

Both SVGs carry a byte-identical copy, so there's no better one hiding in the
other file.

## What's here

| file | note |
|---|---|
| `ChatApp-icon-180-square.png` | the raw extraction, lossless PNG from the embedded JPEG |
| `ChatApp-icon-180-rounded.png` | same, with the app-icon corner mask, transparent corners |
| `*-512-*`, `*-1024-*` | Lanczos upscales — **interpolated, no new detail** |

Corner radius is 19.6%, measured off the rendered icon in your screenshot
rather than guessed.

## The 224px screenshot crop is not better

I compared it — the screenshot version is larger but measurably softer (edge
energy 5.1 against 6.64), because the OS scaled a small source up to draw it.
The 180 from the SVG is the sharpest copy available in anything you've sent.

## Get the real one

Both app stores require a 1024 × 1024 icon at submission, so the client
definitely has one — along with whatever it was generated or drawn from. That's
a one-line request and it beats anything I can reconstruct here.

Until then: 180px is fine up to roughly 250px on a 4K timeline before it
softens. If the icon needs to fill frame or animate large, the upscales won't
hold and you'll want the original.
