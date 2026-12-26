# Monster Atlas — The Dark Prince

Personal monster database and synthesis planner. React + Vite; no account, analytics or collection-sync backend.

**Website:** https://gatonivan.github.io/dqm-monster-atlas/

Works on a phone or computer. Collection data stays in each browser; the public site does not contain your personal collection.

## Run

```sh
npm install
npm run dev
```

Open **http://127.0.0.1:5187**. The server binds only to this computer. The fixed port keeps browser saves on the same origin; use this exact address consistently.

For a production build: `npm run build && npm run preview` (stop the dev server first; both use port 5187).

## GitHub Pages deployment

`.github/workflows/pages.yml` tests, builds and publishes the site on pushes to `main`. The repository's Pages source must be **GitHub Actions** (Settings → Pages). The build sets `/dqm-monster-atlas/` as the base path; database, images, maps and license links respect that prefix. Hash links allow direct monster links without server routing.

To check the same deployment build locally:

```sh
npm run build -- --base=/dqm-monster-atlas/
npm run preview -- --port 5188 --base=/dqm-monster-atlas/
```

Open `http://127.0.0.1:5188/dqm-monster-atlas/`. Never commit personal backup files or credentials; backup filenames and `.env` files are ignored.

## Included

- 526 illustrated monster cards; search by name, number or talent, filter by family/rank/acquisition.
- Global search on every page, including mobile: type a name, talent or `#003`, tap a result, or use arrow keys and Enter. `/` focuses search on desktop.
- 714 source recipe rules: specific parents, family/rank rules, and four-grandparent requirements.
- Expandable branching ancestry trees; alternative recipes; cycle protection.
- Concrete pair expansion, reverse offspring routes and required partners.
- Pair calculator, including retaining either parent's species. Grandparent outcomes require actual pedigree and aren't inferred from two species names.
- Owned **copy counts**, previously obtained species, wishlists, and ready-to-synthesize recipe matches.
- Wild scouting regions with exact imported season/weather tuples, egg pools, event caveats.
- 16 local regional maps; click to add personal annotated pins, backed up with your collection.
- JSON export/import with validation and recovery handling for unreadable browser saves.

## Important coverage limits

**This is a working first version, not a claim of independently verified completeness.**

Game8 returns an automated-access challenge, so the imported snapshot comes from [MetalKid/DQM3_Database](https://github.com/MetalKid/DQM3_Database). All imported rules are accessible, but they have not been individually cross-checked against Game8. The app records source and commit in `public/database.json` and shows them under Sources & coverage.

The user's DLC ownership is acknowledged. Mole Hole repeat-scouting guidance is included; **individual eligibility, full Coach Joe's Dungeon Gym reward tables, Treasure Trunks contents, and DLC maps still need verification/import**. Missing scouting records are not falsely labelled “synthesis-only.” Expired event entries have availability warnings.

Maps are regional references, not verified monster spawn locations. User-added pins are explicitly personal notes. Egg-region probabilities are not yet imported.

Ready matches check species and available quantities, not level, size or actual lineage. Both parents must be level 10+ in-game and are consumed. Owning four grandparents does not prove you own the correct intermediate parents, so these aren't automatically marked ready. Ready matches focus on source recipes, not ordinary parent-species inheritance.

## Data and sources

- `scripts/import_data.py`: fetches a pinned commit per refresh, validates the snapshot and downloads local images. `npm run data:refresh` requires internet.
- `data/raw/`: original imported JSON records for auditing.
- `public/database.json`: normalized catalogue, recipe rules, provenance and scouting conditions.
- `public/assets/`: 526 portraits and 16 maps.
- `public/licenses/MetalKid-MIT.txt`: upstream license notice. Game artwork remains the property of its respective rights holders; intended for personal use, not redistribution as an original asset pack.

Rank semantics were cross-checked with [MetalKid's Monsterpedia](https://dev.metalkid.info/DQM3/Monsterpedia/Details/shell-slime): one family parent needs the specified rank unless `AreBothRankSpecific` is set. The importer preserves this exception (Feralball). The Monsterpedia's All Combinations logic also documents retaining either parent species.

## Your personal data

Saved under `dqm-monster-atlas-v1` in this browser's localStorage. No automatic game-save reading or cross-device sync. To move your existing localhost collection to the website or phone, use **Backup**, transfer the JSON file, then **Restore** on the destination. Use **Backup** regularly; browser clearing, another browser, another hostname or another port can otherwise make your collection unavailable. **Restore replaces** the collection, wishlist and map notes after confirmation.

## Checks

```sh
npm test                 # dataset integrity and synthesis/save logic
npm run test:browser     # Chrome: browsing, ancestry, persistence, pins, backups, mobile
npm run build
```

Browser tests use installed Google Chrome. For a machine without Chrome, install Playwright Chromium (`npx playwright install chromium`) and remove `channel: 'chrome'` from `playwright.config.js`.

## Main code

- `src/engine.js`: pure synthesis and backup validation logic.
- `src/main.jsx`: catalogue, details, tree, acquisition and personal-data UI.
- `src/style.css`: responsive styling, entirely local fonts.
- `tests/`: unit/data tests and browser flows.
