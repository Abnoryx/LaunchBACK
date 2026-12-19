# save_vs_like preflight log (reference/preflight.md)

| Pass | Auto | Eye pass | Fixed |
|---|---|---|---|
| 1 (18 Dec, eye only, per scene as proxies landed) | not run (proxies came in pieces: CPU s01-s05, Kaggle s06-s09) | s01 hook 'Yo' cropped by the camera pan; s07/s08 'one step further' and s08 'comments' ran off the right edge | NUDGE (hook), SIZE (s07/s08) in build.py |
| 2 (19 Dec, whole reel, old engine) | FAIL: 1 hitch, 11 pops, 2 cut flags | Compared every flag with the original. Template design (original does the same): 46 echo word, 114 'plans.' fade, 131 blank frames, 434 s07 text over the s06 picture, 542-546 spotlight, 606 transition, 790 s09 glitch. Real: s07 window light dim for 1.2 s, then pops in at 469 (engine held animated mask paths). Earlier p2 fixes (s04 keyer, s05 'ranking:', s04 arrow) confirmed in the strips. Known colour gaps kept: green frames 144-147 (s05), teal panel s09 798-855. | Engine: animated mask/shape paths now morph (anim.js). Re-render s06 chunk 0 (700K mask 8.07-9.6) and s07 on the new engine. Shared engine fix 212e7d8 (shape bounds): probe frames of every scene on the new engine match pass 2 (no visible change). |
