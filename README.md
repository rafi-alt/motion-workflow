# Motion workflow code

I'm a designer and motion designer. This is the code behind my client work from October to November 2026. I set the direction and approve every still and sample. Claude Code writes and runs the scripts. Each folder is one stage of a job:

1. **Design:** build the stills (carousels, product photos, UI graphics)
2. **Animate:** turn the approved stills into motion in After Effects (ExtendScript), Remotion or Blender
3. **Sound:** build and mix the soundtrack, checked to -14 LUFS
4. **Edit:** transcribe footage, cut it from an edit list, match the grade, render the masters
5. **Automate:** pull in client feedback and run jobs from my phone

**Try one:** [`02-animation/remotion-launch-film`](02-animation/remotion-launch-film) renders a 43.5 s vertical launch film with `npm install && npm run render`.

Client and people names are replaced with generic ones, and client footage, audio and copy are not included. So apart from the Remotion film, these scripts show how the work was built but won't run on their own.

## Map

| Folder | What it does | Tools |
|---|---|---|
| `01-design/carousel-compositor` | Composites a 7-slide Instagram carousel (1080×1350): Gemini photos cut out, recoloured to the brand palette and relit; type laid out in HTML on golden-ratio lines; bitmap "paper pixel" lettering | Python (NumPy, Pillow), HTML, Gemini via Windows UI Automation |
| `01-design/website-motion` | Build scripts and front-end motion for my studio site: HLS encoding, contact sheets, a 3D ring of film loops, a cursor-lit dot field, a booking panel | Node, FFmpeg, vanilla JS |
| `01-design/product-photo-colour` | Colour-matches generated product photos to the real bags (ΔE checks), fixes a BT.2020-read-as-sRGB colour bug, and transplants the real logo stamp | Python, Chrome DevTools Protocol |
| `01-design/ui-graphics` | Generates mock chat and app UI graphics for an explainer | Python |
| `02-animation/remotion-launch-film` | A 43.5 s vertical SaaS launch film in React, driven by one config file. **This one runs:** `npm install && npm run render` | Remotion |
| `02-animation/remotion-youtube-episode` | Timeline, graphics and grade preview for a documentary-style YouTube episode | Remotion |
| `02-animation/after-effects/*` | ExtendScript that builds After Effects projects: comps, layers, Bezier keyframes, camera rigs, 3D artist reveals, logo builds, a music-player rig | ExtendScript (`AfterFX.exe -r`) |
| `02-animation/blender` | A 3D book intro (11.7 s, 30 fps) built from Python, with tests; a music-driven animation helper | Blender Python |
| `03-sound` | Builds an ambience-and-SFX soundtrack with no music, and an episode's dialogue, FX and music stems. Checks loudness (-14 LUFS) and sync | Python, FFmpeg |
| `04-editing/testimonial-pipeline` | Cuts a testimonial series: transcribe, find pauses, build the edit list, render masters (H.264 CRF 10, AAC 320k, -14 LUFS), cards and charts | Python, faster-whisper, FFmpeg |
| `04-editing/grade-matching` | Measures shots and matches grades and white balance across clips and drone footage; applies the grade in DaVinci Resolve | Python, Lua (Resolve API) |
| `05-automation` | A Telegram bridge to run Claude Code chats from my phone (with tests); a WhatsApp Web reader that pulls client feedback (voice notes, marked-up frames) into folders and transcribes it; a reel-study helper | Python, Node, CDP |

## House rules the scripts follow

- Every keyframe curve is Bezier, never linear. Big moves take 30 frames at 24 fps and small ones 20.
- Scripts add to my own After Effects edits and never rebuild over them.
- Stills or one sample are approved before the rest is built.
- Masters are H.264 at -14 LUFS.

## Not included

Client footage, audio and logos. Transcripts, captions and edit-list data. One client's plugin (their product). One job under client confidentiality. Browser profiles and sign-ins. Third-party tools.
