# Provenance: wrong_views real-asset pass (2026-12-05)

Nothing in this list was made by an AI image or 3D generator. Each file is either a real downloaded asset or drawn in code from real assets (`gen/runs/wrong_views/make_receipts.py`).

| File | Source | Licence | Author / credit | Changes |
|---|---|---|---|---|
| `antique_camera.glb` | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/AntiqueCamera | CC0-1.0 | Maximillan Kamps / UX3D | Kept the camera node only. The tripod was dropped, which also removes the UX3D logo on one leg. Normalised to unit size; textures cut to 1024 px. |
| `boombox.glb` | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BoomBox | CC0-1.0 | Microsoft | Normalised to unit size; textures cut to 1024 px. |
| `tex_crumpled_paper.png` | https://commons.wikimedia.org/wiki/File:Crumpled_olive_green_paper.jpg (originally photos-public-domain.com) | Public domain | Photos Public Domain | 1920 px copy, made greyscale. The receipts use only its high-pass detail (the creases). |
| `fonts/ShareTechMono-Regular.ttf` | https://github.com/google/fonts/tree/main/ofl/sharetechmono | SIL OFL 1.1 (`fonts/OFL_sharetechmono.txt`) | Carrois Type Design | none |
| `fonts/VT323-Regular.ttf` | https://github.com/google/fonts/tree/main/ofl/vt323 | SIL OFL 1.1 (`fonts/OFL_vt323.txt`) | The VT323 Project Authors | none |
| `fonts/LibreBarcode128-Regular.ttf` | https://github.com/google/fonts/tree/main/ofl/librebarcode128 | SIL OFL 1.1 (`fonts/OFL_librebarcode128.txt`) | The Libre Barcode Project Authors | none |
| `wv_receipt_zero.png`, `wv_receipt_saves.png`, `wv_receipt_hundred_doc.png`, `wv_receipt_buyers_doc.png` | Drawn by `gen/runs/wrong_views/make_receipts.py`: thermal print set in the fonts above, on paper built from `tex_crumpled_paper.png` plus grain, with the LaunchBack mark (`launchback_mark.png`) as a stamp | Our own | LaunchBack | none |

What these replace in `gen/runs/wrong_views/build.py`:
- the `wv_counter_*.png` flat cards
- `phone.glb`
- `m_cloche.glb` and `m_ledger.png` (both from the Michelin run, generated)

The old files stay in the library and are not deleted.
