# Asset pipeline

## The 100,000 model library

A searchable list of free models; each is downloaded only when wanted.

```bash
python3 -I tools/assets/catalogue.py browse                      # search page: http://localhost:8765
python3 -I tools/assets/catalogue.py search fire hydrant
python3 -I tools/assets/catalogue.py get --want fire_hydrant --top 3          # preview with true sizes
python3 -I tools/assets/catalogue.py get --want fire_hydrant --top 3 --yes    # download
python3 -I tools/assets/quality.py data/raw/library/objaverse/models          # load and grade them
python3 -I tools/assets/catalogue.py remove --all                 # free the space, keep the list
python3 -I tools/assets/catalogue.py credits                      # CC BY authors of what is downloaded
python3 -I tools/assets/catalogue.py stats
python3 -I tools/assets/catalogue.py build --yes                  # fetch the listings again (~597 MB)
python3 -I tools/assets/catalogue.py refine                       # re-apply the filters, no download
python3 -I -B tools/assets/test_catalogue.py
```

Source: [Objaverse](https://huggingface.co/datasets/allenai/objaverse), 798,759
Sketchfab uploads published by Allen AI (dataset licence ODC-By 1.0; each model
CC0 or CC BY here). The list lives in `data/raw/library/objaverse/catalogue.db`.

Kept: CC0 or CC BY, textured at 1024 px or more, 200 to 1,000,000 triangles, not
tagged cartoon or stylised, not named after someone's game or film. Ranked by
likes, staff picks, textures and match to `wanted.json`; at most 300 per uploader.

Know before using a model (seen in 8 test downloads):

- **Size is often wrong**, from real size to more than 1,000 times too big.
- **Origins are often not at the base.**
- **Textures arrive at 1024 px at most**, whatever the original had.
- **Some are far too heavy** for repeated props (90,000 to 100,000 triangles).
- **A blocky toy car still got through**: look before accepting.
- Licences and originality are the uploader's claim. Real brands, logos and
  models taken from games without saying so cannot be filtered out by name.

## Searching other catalogues

Free models and materials, found by licence first.

```bash
python3 -I tools/assets/library.py find                  # CC0 only
python3 -I tools/assets/library.py find --allow-credit   # CC0 and CC BY
python3 -I tools/assets/library.py find farm coast      # groups or items
python3 -I tools/assets/library.py find --no-ai          # leave out AI made
python3 -I tools/assets/library.py sweep                 # catalogue sizes
python3 -I tools/assets/library.py get --top --no-ai     # preview the best picks
open data/raw/library/review.html                        # look before choosing
python3 -I tools/assets/library.py get polyhaven:Barrel_01        # preview
python3 -I tools/assets/library.py get polyhaven:Barrel_01 --yes  # download
python3 -I tools/assets/library.py bulk tevy polyhaven-models          # size whole libraries
python3 -I tools/assets/library.py bulk tevy polyhaven-models --yes    # download them
python3 -I tools/assets/library.py audit                 # licences on file
python3 -I tools/assets/quality.py                       # check what was downloaded
python3 -I tools/assets/quality.py assets/models         # or any files or folders
python3 -I -B tools/assets/test_library.py               # offline checks
python3 -I -B tools/assets/test_quality.py
```

## "Unlicensed" is not free

A model with no licence belongs to its author and may not be used. The finder
accepts only:

| Licence | Meaning | When |
|---|---|---|
| CC0 | public domain, no strings | always |
| CC BY | free, but the author must be credited | with `--allow-credit` |

Share-alike, non-commercial, no-derivatives, store licences and unlabelled
uploads are refused. So are uploads whose name or tags say they were ripped
from another game, and well known franchise names.

A label is the uploader's claim. Open the page before approving, especially on
Sketchfab, and watch for brand names and logos.

## Quality check

The game's own engine loads each model, measures it and photographs it under
one light. A small window opens while it runs.

| Grade | Meaning |
|---|---|
| A | no problem found |
| B | usable after a fix, or needs your eye |
| C | simple or stylised: probably wrong for a realistic city |
| F | broken, or the game cannot load it |

It measures: loading, triangle count against the budget, real-world size for
common items, origin height, collapsed triangles, textures and their size and
colour count, relief maps, material count, and several objects in one file.

It **cannot judge realism**. On the models already in the project, blocky toy
cars and convincing ones both have flat paint and similar triangle counts, so
both get "B, judge by eye". Look through `data/raw/quality/sheet_*.png` or
`report.html` before accepting anything.

## Catalogues

| Catalogue | Holds | Download |
|---|---|---|
| [Poly Haven](https://polyhaven.com) | CC0 models and surface scans | `get` |
| [ambientCG](https://ambientcg.com) | CC0 materials, a few models | `get` |
| [tevy](https://tevy.dev) | 1,760 CC0 models with detail levels and checksums | `get` |
| [Grab3D](https://grab3d.com) | 2,565 CC0 models, mostly stylised, 214 AI assisted | `get` |
| [3dassets.dev](https://3dassets.dev) | 22,849 CC0 models, much AI made, often simple | `get`, picked items only |
| [Sketchfab](https://sketchfab.com) | very large, mixed licences, little CC0 (searched with `--allow-credit`) | by hand, signed in |

3dassets.dev does not allow copying its whole catalogue, so it is only searched
item by item. ShareTextures is left out: it describes its licence as CC0 with
extra restrictions.

Results marked AI made rank lower and can be excluded. A CC0 label on a machine
made or uploaded model carries no guarantee that it is original.

Using the Poly Haven API in software asks for a "Powered by Poly Haven"
credit; the review page carries it.

Not searched yet: [Kenney](https://kenney.nl) (CC0 packs, no search service),
Quaternius (reported CC0; check each pack), Poly Pizza and Smithsonian Open
Access (both need a free key that you would create).

## Stages

| Stage | State |
|---|---|
| 1. Say what is needed (`wanted.json`) | done |
| 2. Search catalogues, filter by licence, rank | done |
| 3. Review thumbnails, approve | done (review page, `get --yes`) |
| 4. Download with checksum and licence record (`asset.json`) | written, not yet run on real files |
| 5. Measure and photograph each model (`quality.py`) | done; tried on the project's models, not yet on downloads |
| 6. Fix scale, pivot, triangle count and split sets | not built |
| 7. Import into `assets/library/` and let placers ask by name | not built |
| 8. Release check against licences | `audit` only |

Downloads need your approval each time. They land in `data/raw/library/`, which
is not committed, and stay `draft` until reviewed.

## Audit

`audit` reads `asset_sources.json` files beside assets, `records.json` here and
the copyright note inside `.glb` files. It exits with an error while any file
has no licence on record. Do not add a record you cannot back with a source.
