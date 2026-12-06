# Engine FX audit (read-only, 2026-12-05)
Paths relative to workflows/video/. E = engine/engine.js, G = engine/gl.js, A = library/aeb.py.

## 1. Effects that exist today
- How they attach: each layer's `props` holds an `ADBE Effect Parade` with children `{m: matchName, c:[{m:'<match>-000N', v|keys}]}` (A:188 `c.effects(L, *fx)`, A:264 `fx(match, name, **{'0001':..})`). E:548-1031 walks them in a `switch (e.m)`; `PM('000N')` reads animated params (E:573). Adjustment layers (A:210 `c.adjustment`) run the same list over everything below them (E:1310 drawAdjustment). An unknown effect only logs a warning (E:1031).
- Blurs: Gaussian (E:580, separable, downsampled for big sigmas, G:161/G:391), Box (E:585, drawn as a gaussian), Camera Lens (E:590, also a gaussian), Compound (E:836), Radial Blur spin+zoom (E:774) and CC Radial Fast Blur zoom (E:951), both using the `spinblur` shader (G:36, a fixed 24 taps).
- Missing: Directional Blur (`ADBE Motion Blur`), CC Force Motion Blur. Displacement Map exists only as a do-nothing case (E:1026).
- Others: Fractal Noise (E:766), Turbulent Displace (E:785), Optical Flares (E:746, `flare` shader), Glow (E:796) and S_Glow (E:830), Deep Glow (E:599), Quick Chromatic Aberration (E:700), RGB Split (E:721), grain: Noise (E:962) and Noise HLS (E:791), CC Vignette (E:651), Light Sweep, Wave Warp, Twirl, Lumetri subset, LUTs.

## 2. Motion blur
- E:1332 `frame()`: if `comp.motion_blur`, it takes n = `mbSamples` sub-frames at `ts = t + T*phase + T*angle*(i+0.5)/n` (stratified, evenly spaced, no jitter). Each sample is a full `renderComp` and the samples are averaged with `add` (uK = 1/n).
- Keyframes, eases, cameras and expressions are re-evaluated at `ts`, but only for layers with `L.motion_blur` (E:1059). Other layers stay at the frame time. Precomps follow the same rule: collapsed ones use `K.motion_blur && L.motion_blur` (E:1118); nested ones use the inner comp's own flags (E:298).
- Cost: n full renders per frame.
- Shutter: per comp only (`shutter_angle`/`shutter_phase`, E:1337). There is no per-layer shutter. aeb hardcodes 180/-90 (A:139). `--samples` defaults to 8 in render.mjs:16, but gen's local backend passes `--samples 1` (gen/render.py:21), so its renders have no motion blur at all.

## 3. Radial blur
- Spin and zoom both exist (E:774: param 0001 amount, 0002 centre, 0003 type 1 = spin / 2 = zoom).
- Gaps: no aeb helper; a fixed 24 taps (spin bands at large angles); no quality param.
- To add: a helper in A (`radial_blur(amount, centre, kind)` returning `fx('ADBE Radial Blur', ..)`), plus a `uN` tap count in G:36 driven by param 0004 (quality).

## 4. Other asks
- Velocity blur: none, only supersampling.
- Hard cuts / transitions: scenes render separately and are joined with ffmpeg concat, so every join is a hard cut (gen/render.py:29). library/transitions.py (swipe :46, match_cut :71) is ffmpeg-xfade previews only. A cut that keeps velocity needs both scenes as precomps in one master comp: A:26/A:38 already writes AE speed/influence keys, so the outgoing and incoming velocity can be matched by hand.
- Blend modes: G:454 has normal, multiply, screen, overlay, soft light, add, difference, exclusion, hard light, linear burn, color burn, lighten, lighter color, color dodge, stencil and silhouette alpha. Missing: darken, linear light, vivid light, hue/saturation/colour/luminosity. aeb exports only 8 constants (A:9). Overlays like `film_edge_dark.png` with `blend=SCREEN` already work (templates/dark_docs.py:70).
- 3D text: text is drawn in 2D canvas (text.js) as flat planes, so there is no extrusion. three.js is already in use (engine/gltf.js), and `TextGeometry`, `TTFLoader` and `libs/opentype.module.js` are already in node_modules/three.

## 5. Smallest changes
- Already supported, needs parameters only:
  - Radial blur: add the aeb helper.
  - Texture overlays: footage + blend + opacity. Optionally add the remaining blend constants to A:9.
  - Swipe transition: a master comp with A/B precomps, a slanted shape layer with `motion_blur=True`, B matted to it (`matte=(shape, MATTE_ALPHA)`).
  - Stronger motion blur: add `shutter_angle`/`phase` params to `Project.comp` (A:95/A:139); angles over 360 already work. Pass `--samples 8` in gen.
- New code:
  1. G: `spinblur` gets `uniform int uN` (loop to 64, break at uN); new `dirblur` shader: `for i<uN: s += texture(uTex, vUV + uDir*(i/(uN-1)-0.5)/uRes)`.
  2. E: `case 'ADBE Motion Blur'` (0001 direction°, 0002 length px) runs `dirblur`. New `case 'LB VelocityBlur'`: difference the layer's `worldOf` at t±T/2 and use that screen-space delta as `uDir` (cheap blur from velocity, one pass instead of n renders).
  3. G:154 add modes 17-20 (darken, linear light, vivid light, hue/sat/luma) and BLEND entries 5214/5230/5229/5248...
  4. A: `match_cut(master, out_comp, in_comp, cut_t, v)`: two precomp layers with `out_point = in_point = cut_t`, scale keys whose speed at `cut_t` equals `v` on both sides (via `oe`/`ie` speeds), plus a CC Radial Fast Blur adjustment keyed to |v|. Also `swipe(...)` as described above.
  5. 3D text: in engine/gltf.js add `ModelRenderer.loadText({font, text, depth, bevel, color})` (TTFLoader → Font → TextGeometry, cached by key). In E:1136 route `L.type==='ThreeDModelLayer' && L.text3d` to it, reusing `drawModel`'s camera/matrix path. aeb: `c.text3d(name, s, font_ttf, depth, ...)` emits that layer.
