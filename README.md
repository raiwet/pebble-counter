# Pebble counter

Count cracked pebbles in till samples by lithology and shape, in place of a paper tally sheet. Saves on the device first, then to its own Google Sheet or an Excel file, whichever is connected. Any projects can be exported to Excel.

Live at **[raiwet.ca/pebble-counter](https://raiwet.ca/pebble-counter/)**, served by GitHub Pages from `docs/`. What's changed is in [CHANGELOG.md](CHANGELOG.md).

## Before relying on it

- **The lithology descriptions are general geology, not your program's own procedure.** The pelite, psammopelite and psammite limits come from the paper form. Check the rest against your own criteria.
- **What's only on the device can be lost.** An iPhone's or iPad's browser can erase it after about a week without a visit, unless the tool's on the Home Screen, which keeps a separate copy of its own. Connect a Sheet, or download the Excel file.
- **If two devices change the same sample before syncing, the newest version of that sample is kept.** Changes to different samples are all kept.
- **Anyone with the Sheet's address and key, or its connection link, can read and change what's in it.** Treat them like a password.

## Files

The code is in `src/`, one file for each part of the tool, and each says at the top what it's for. `node tools/build.mjs` joins them into the one file the page loads. Nothing needs installing for that, only [Node](https://nodejs.org).

| File | What it is |
| --- | --- |
| `src/` | The code. `settings.js` has the addresses and the version, and `storage.js` describes the data |
| `docs/index.html` | The page |
| `docs/assets/css/style.css` | Its styles |
| `docs/assets/js/lithologies.js` | The lithology list and what each one looks like. Change it here, with no build |
| `docs/assets/js/app.js` | Made from `src/`, so don't change it by hand |
| `docs/assets/js/exceljs.min.js` | ExcelJS 4.4.0 (MIT licence), which reads and writes the workbooks |
| `docs/assets/js/leaflet.js` | Leaflet 1.9.4 (BSD-2-Clause licence), which draws the map |
| `docs/assets/fonts/` | Barlow (SIL Open Font License) |
| `tools/build.mjs` | Joins `src/` into `app.js` |
| `tools/make-standalone.mjs` | Separates a copy of this repo from raiwet.ca. See [HANDOVER.md](HANDOVER.md) |
| `tests/` | The tests |

To change something: edit the file in `src/`, run `node tools/build.mjs`, run the tests, then push. The tests fail if `app.js` doesn't match `src/`.

## Shared files

<!-- shared -->
It also uses files shared by all the tools at raiwet.ca, by dated release. This one uses **2026-12-25-2**:

- `/projects/assets/js/2026-12-25-2/install.js` and `sw-core.js`: works offline, and can be installed
- `/projects/assets/js/2026-12-25-2/sheet-script.gs`: the script its Google Sheet runs

To move it to a newer release, change `2026-12-25-2` in `docs/index.html`, `docs/sw.js`, `src/settings.js` and `tests/playwright.config.mjs`, build, then run the tests. To stop depending on them, see [HANDOVER.md](HANDOVER.md).
<!-- /shared -->

## In the Excel file

`src/excel.js` makes it. Form is the paper sheet, filled in by formulas for the sample picked at the top. The other sheets each hold one Excel table: Samples, Counts, LithologyCounts, LithologyPercent and Lithologies. Formulas use the tables' names, such as `Counts[Total]`, and match on ID, so sorting a sheet doesn't break them. Import reads the headings, so renaming one means adding the old name to `OLD_HEADERS`.

The Google Sheet doesn't use Google's tables: a Sheet's own script can't make or resize them without the Sheets API turned on by hand for each Sheet, and a table that doesn't grow with the data would leave rows out of a formula without saying so.

## In the Sheet

"Samples" has a row for each sample and "Counts" a row for each lithology in it. You can edit both, and add columns of your own. "Percent" and "Lithologies" are rewritten by the tool. "Sync" is its own record of the projects, what's been deleted, and which samples had fewer pebbles than the target but are all counted.

Coordinates are in three columns of "Samples": easting or longitude, northing or latitude, and the coordinate system, such as "NAD83 UTM 13N". Excel files split them into easting, northing, zone, latitude, longitude and datum.

One Sheet holds every project. Each sample has a Project column, and the tool shows the projects picked at the top of the page. To finish with one, archive it in Setup. Its rows move to "Archived samples" and "Archived counts", and move back if you bring it back.

The archived tabs are only read when something in them has changed, so finished projects don't slow syncing. "Sync" keeps a fingerprint of them for this. An edit made by hand in an archived tab isn't noticed, so bring the project back before changing it in the Sheet. "Percent" leaves archived projects out.

## The map

The map in Summary loads its background straight from [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) or Natural Resources Canada's Toporama, so they can see which area is being looked at. The samples themselves aren't sent. OpenStreetMap's servers are for light use only: don't add a way to download areas for offline use, and keep the credit on the map. To use another service, change `MAP_BACKGROUNDS` in `src/map.js` and `img-src` in `docs/index.html`.

Coordinates are drawn on WGS84. NAD83 is treated as the same, which is within a metre or two. NAD27 is shifted with Canada's average values, which is within about 20 m.

## Versions

The version number is `VERSION` in `src/settings.js`, and Setup shows it with a link to CHANGELOG.md. For an important change, raise it and add what changed to the top of CHANGELOG.md. A test checks that the two match.

## Tests

The tests use the tool the way a person would, in a real browser: counting, projects, syncing between two devices, Excel files, several tabs, damaged data and working offline. A stand-in takes the place of Google Sheets, so no real Sheet is touched. They run on GitHub after every push, and again on a copy separated from raiwet.ca.

To run them on your own computer (needs Node):

```
cd tests
git clone https://github.com/raiwet/raiwet.github.io .site
npm ci
npx playwright install chromium
npx playwright test
```
