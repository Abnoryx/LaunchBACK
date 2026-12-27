# Scenes v2 (27 Dec): same scenes as `forty_hours_sells`, new pictures and light
| Scene | Line | Stays | Changed |
|---|---|---|---|
| s01 | Bob Ross did his TV show for free. | opening board: page, notes, newspaper, camera | blue light, real museum paintings, our words on the page |
| s12 | Because he also taught | polaroid, book sliding in, red ring | blue mat, a painted portrait of a painter, book "PAINTING CLASSES" |
| s09 | and the show is how | wall of flipping faces | painted portraits in colour on blue |
| s16 | make them a class. | poster with picture tiles | pale blue paper, paintings that flip, a real old TV |
| s02 | for free. | graph paper, camera frame, flying cut-outs | blue paper, real old TVs instead of emojis, a painting instead of the banknote |
| s08 | Why? | stacked word on black | blue echoes, our name on the film edge |
| s15 | people found his classes. | person on a floor from above | a real painting of an art class (1880s), slow push-in |
| s04 | Now look at your page. | drifting wall of text | pale blue, a painter's own captions |
| s05 | Your free posts are the show. | two chat boxes with a glow | blue glow, painted portrait as the avatar |
| s06 | You teach every week, and people love it. | balls rolling over a grid | blue wall, blue and cream balls |
| s11 | But when they want more, | white viewfinder frame | blue |
| s07 | there's nothing to join. | words, then the flip to light | flips to pale blue |
| s17 | Follow, and we'll show you how to make your first one. | button, hand, follow card | blue button, launch.back card |

Look okayed 27 Dec ("Yes, build the rest"). Pictures: `pictures_v2.py`, scenes: `build_v2.py`, credits in `brief.md`.

# Old table (rejected version)
**Whole reel:** `forty_hours_sells` used this set black with a red glow, a clock and a phone. Ours is one daylight painter's studio: cream wall, wood, canvas, real paint colours, red only for the key word. One landscape gets more painted as the reel goes on and is finished at "make them a class". The last scene is a second, blank canvas: theirs. Only the camera moves and the timing of the set stay.

| Scene | Seconds | Line | Was | Now |
|---|---|---|---|---|
| s01+s02 | 3.33 | Bob Ross did his TV show for free. | notebook page and banknote on a dark board; sad emojis | easel in a daylight studio, a brush writes "for free."; then a wall of small canvases, "400+ episodes" |
| s08 | 0.87 | Why? | "Why" stacked in red on black | hand-painted "Why?" in five paint colours on raw canvas, the red one gets underlined |
| s12 | 2.40 | Because he also taught painting classes, | polaroid and a marketing book on a cutting mat | the finished painting on a paint-stained table, a painting class plan slides in |
| s09 | 1.47 | and the show is how people | wall of face photos | shelves of old TVs all showing paintings |
| s15 | 2.00 | found his classes. | person on a floor from above | painted footprints from every side walk to the "PAINTING CLASS" mat |
| s04 | 1.07 | Now look at your page. | wall of text | a profile: three columns of their paintings |
| s05 | 3.07 | Your free posts are the show. | two chat boxes with a green glow | their page plays on the old TV, then the title card "ARE THE SHOW" |
| s06 | 4.00 | You teach every week, and people love it. | balls rolling on a grey grid | a new painting goes up for every week, then hearts land on them |
| s11 | 2.00 | But when they want more, | white viewfinder frame | the camera moves on to the next easel: empty |
| s07 | 1.83 | there's nothing to join. | plain text | a nail and the pale patch where a picture should hang |
| s16 | 1.77 | So make them a class. | red poster "THATS THE WHOLE SECRET" | their class plan slides onto the easel that stood empty |
| s17 | 4.50 | Follow, and we'll show you how to make your first one. | green button and follow card | a blank canvas, theirs: the brush paints the Follow button on it |

Dropped: s03 (app icons), s10 (chat bubbles), s13 and s14 (room video), s18 to s23 (no line for them; would push it past 30 s).

Every picture is drawn by `art/art.py`, except the TV body, which is from our own library. Nothing from the set or from forty_hours_sells is on screen. Rebuild: `art.py <art dir>`, then `build.py <art dir> <out dir>`.
