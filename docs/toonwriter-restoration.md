# Toonwriter restoration

Standalone page at `/toonwriter` (also `/toonwriter/`). All runtime files live in
`public/toonwriter/`. No homepage, existing app, routing, dependency, or build
configuration changes are required. The existing CloudFront `index-rewrite`
function maps the URL to `toonwriter/index.html`; the page's base URL keeps asset
requests correct for both forms.

## Sources

User-supplied files, retained in `/Users/doctorew/shuttlebay/toonwriter`:

| File | SHA-256 |
| --- | --- |
| tnt.swf | 3a2595ac2110127403bfa7bf4d19021b6d0165b1379ccf14b166f606a50bc8dc |
| tnt_MX2004.swf | 9988f4d45d323c9301a2161a54a7a648023f04a74f2cbe4fb4db1cf59cfc7380 |
| homePage.swf | 8fbabf5ae367a5903cfbaa759b202e6e04b30d7afe8912a064db05f2451525b0 |

REA 6.8.0 `inspect-artifact` rejected SWF as an unsupported binary format. This
is not a REA decompilation. JPEXS 26.6.0 exported Canvas drawing functions,
ActionScript, XML timelines, and audio; FFmpeg converted the FLV audio to MP3.
Tool reference: https://github.com/jindrapetrik/jpexs-decompiler/wiki/Commandline-arguments

The local `scripts/build.py` extracts the drawing functions into scene.js files,
removes exporter auto-play and resizing UI, replaces renderer eval calls with
function lookup, and builds sound-cue manifests from the original XML. The
production page runs native Canvas and Web Audio; no SWF, Flash emulator,
Three.js, external CDN, or build step is needed at runtime.

## Recovered behavior and limits

- TNT variants: 550 x 400, 30 fps, 216 frames. Preserve their differing sound
  triggers and original frame-216 stop. Play, pause, replay, scrub, and opt-in
  audio controls are native JavaScript. Seeking is silent; replay starts all cues.
- Desktop: original 1024 x 768 stage, dynamically attached sprite 70, parent
  stop at frame 65 and nested menu stop at frame 74. Native dragging supports
  paper, notes, pencils, and ball, including touch and keyboard movement.
- Ball physics uses source gravity 0.9 and bounce -0.85; collision geometry is a
  web approximation of the ActionScript bounds-based logic.
- `homePage.swf` loads `flashImages/desktop.png` externally. It was not supplied,
  found locally, or recovered from the old GitHub tree; the live URL returned
  403. The desktop uses a clearly disclosed plain brown background.
- The supplied `Essentials.zip` is truncated inside a nested archive. The FLA
  is retained as source material but not presented as a separate animation.
- Historical art/resume/sample navigation is not recreated as working links.
- Original vector paths and embedded raster art are retained. Low-resolution
  raster images retain their original resolution when the stage is enlarged.
- Performance: the raw exporter repeatedly scanned full-stage pixels for shadows.
  Measured desktop redraw was 250.1 ms (7 samples in a 1.5-second window).
  `rendering.js` caches immutable color transforms and desktop symbol rasters,
  and uses native Canvas outer shadows. After optimization, mean redraw was
  2.7 ms (46 samples; maximum 5 ms) in the same Chrome session. This is a local
  sample, not a cross-device benchmark. Native shadow softness can differ from
  Flash's repeated box blur; inner/knockout filters retain the original path.

## Verification

Chrome automation passed for all three scenes: load with no page errors,
seek, play, pause, replay, TNT final-frame stopping, and all TNT sound-buffer
decoding. Desktop pointer dragging was checked by changed rendered pixels;
keyboard movement was exercised. At 390 px viewport width, no horizontal
overflow occurred. Screenshots and full local evidence are under the original
workspace's `evidence/` directory. Audio decoding does not constitute a human
listening comparison against the original Flash player.

Deployment must upload only this directory to S3 `doctorew.com/toonwriter/`.
Do not run a root bucket sync or deploy the entire site build. Verify the root
index SHA-256 before and after, and invalidate only `/toonwriter`, `/toonwriter/`,
and `/toonwriter/*`.
