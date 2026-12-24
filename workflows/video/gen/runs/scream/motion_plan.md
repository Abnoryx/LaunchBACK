# Motion plan: The Scream (rescene from video)
Source of every path: SIFT tracking of the paintings and words in the reel, smoothed (`build.py` `smooth`), times in reel frames.

| Beat | Hero | What moves it | What rests |
|---|---|---|---|
| s01 0-76 | studio | camera drops in through fog, settles | words, easel |
| s02 76-285 | wall lamp, then Munch, then the gold frame | wall camera push; Norway layer slides in; frame swings on its nail | wall, label words after they land |
| s03 285-368 | photo desk | camera tilt; plane crosses | photos |
| s04 368-427 | the 1895 painting | swing on the nail with the wall camera | wall details |
| s05 427-550 | the 1895 painting | camera rises, then rests | three words stick to the painting |
| s06 550-605 | spotlight on cloth | light sweeps, one word at a time | cloth |
| s07 605-786 | four versions on a wall | one camera path visits each picture | pictures keep their place on the wall |
| s08 786-860 | the pencil inscription | camera holds, marker then beam then close-up open in turn | painting |
| s09 860-954 | hand and typed line | mat camera turns, hand paints, line types and loosens | painting |
| s10 954-1041 | the 1893 painting | room turns, light narrows to a cone | painting |
| s11 1015-1095 | seven words in depth | pull back, words land on the voice | background |
| s12 1095-1265 | EDITORS, four cards, search pill | cards pushed in by hands, pill opens | everything after f1240 |

## `gen.motion` limits passed by 9 of 12 scenes. Exceptions, measured from the reel, not added by us
- s04 (12 % back-and-forth, limit 12): the painting's swing on its nail.
- s07 (41 %): one camera path visits four pictures and each handoff blurs in and out.
- s08 (16 %): the same camera settling on the 1893 painting.

**No motion blur** (pass 1): the reel has none, only short focus blurs at handoffs. **s07 size cuts** (pass 2): under the focus blurs at 678 and 771 the wall camera jumps to a new size in one frame, as in the reel; not an eased zoom.

**s09 "endless wobbles"** (pass 5 build): the check counts the typing cursor switching off and on (888, 895, 904, 909, 914). It is on/off, not movement, and the reel does the same on those words.
