// Everything that ties the tool to where it lives. A copy of it somewhere else changes these and nothing
// else in src/. tools/make-standalone.mjs does that for you (see HANDOVER.md).

// Shown in Setup. CHANGELOG.md says what each one changed, and a test checks that the two match.
const VERSION = '1.0';

// Where the tool is, ending in a slash. Used in the connection link and the Guide.
const TOOL_URL = 'https://raiwet.ca/pebble-counter/';

// What the version number in Setup links to
const CHANGES_URL = 'https://github.com/raiwet/pebble-counter/blob/main/CHANGELOG.md';

// The script a Google Sheet runs. It's shared with the other tools at raiwet.ca, so it's kept on that site.
const SHEET_SCRIPT = 'https://raiwet.ca/projects/assets/js/2026-12-25-2/sheet-script.gs';

// The project that's there the first time the tool is opened
const DEFAULT_PROJECT = 'Recon Till Sampling Proj.';
