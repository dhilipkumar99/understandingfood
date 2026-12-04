# Metabolica: food → nutrient → molecule

**Live:** <https://understandingfood.cic-dc.com> · <https://dhilipkumar99.github.io/understandingfood/>

Pick a food, see what's in it, and follow each nutrient through a holographic body to
the molecules it becomes and how they leave you (breath, urine, feces, sweat) or where they're stored.

Visual language and the particle-human figure come from
[brainiact](https://github.com/dhilipkumar99/brainiact). The figure is its `amelia_standingv2.obj`,
converted to a point cloud. The brainiact repo itself was not modified.

## What it does

| Panel | Content |
| --- | --- |
| **Select food** | All **7,793 USDA SR Legacy foods** work offline, with search, categories and quick picks. A **live FoodData Central** tab searches Foundation, Branded and FNDDS foods through the USDA API. |
| **Food profile** | Portions from USDA, a calorie split ring, 34 nutrients with % Daily Value, and an 18-amino-acid profile |
| **Hologram** | ~22k-point body with 20 procedural organs. Picking a nutrient lights up its route: a particle stream flows through the gut and circulation to each stage's organ. Click organs to jump to their stage. |
| **Metabolic breakdown** | Step-by-step digestion, absorption, metabolism and excretion for 31 nutrient pathways, with enzymes and transporters, by-products grouped by exit route, gut-microbiome notes, and amino-acid fates (e.g. tryptophan → serotonin, melatonin, kynurenine, NAD⁺) |
| **Molecules** | 185 metabolites. Formulas, PubChem CIDs and HMDB accessions are resolved against PubChem, with links to HMDB, PubChem and FooDB. |

Keyboard: `/` search · `←` `→` stages · `Space` play/pause · `R` reset camera · `Esc` back.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # data-contract + search tests
npm run build      # static site in dist/ (relative base, deployable anywhere)
```

Every push to `main` deploys twice: GitHub Pages through `.github/workflows/deploy.yml` (tests, then build), and Vercel through its Git integration, which serves `understandingfood.cic-dc.com`.

For live search, add a free key from <https://fdc.nal.usda.gov/api-key-signup> under ⚙ Settings. The shared `DEMO_KEY` is limited to a few requests an hour. The key is kept in `localStorage`.

## Data pipeline (`tools/`)

| Script | Output |
| --- | --- |
| `build_foods.py [csv dir]` | `public/data/foods.json`: downloads the SR Legacy CSV release (public domain) and keeps 52 nutrients per 100 g plus portions |
| `build_body.py <amelia_standingv2.obj>` | `public/data/body.bin`: voxel-filtered Int16 point cloud (132 kB) |
| `build_metabolites.py` | `src/data/metabolites.json`: resolves `tools/metabolites.source.json` through the PubChem PUG REST API (formula, MW, CID, HMDB cross-reference). A few canonical HMDB ids are curated overrides where PubChem only links a secondary stereo entry. |

## Code map

```
src/data/nutrients.ts   nutrient catalogue (FDC ids, Daily Values, pathway mapping)
src/data/pathways.ts    the physiology: 31 nutrient journeys, organ by organ
src/data/aminoAcids.ts  fate of each amino acid
src/data/foods.ts       loader, ranked token search, live FDC API client
src/scene/              three.js hologram: organs, shaders, stream routing, bloom
src/app.ts              UI state, panels, timeline, URL hash (#food=<fdcId>&n=<nutrient>)
```

> For education, not medical advice. The organ layout is schematic, and rates and yields are typical adult values.
