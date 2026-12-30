# Running your own copy

For anyone taking the Pebble counter on, such as a team that wants to look after it themselves. The original can carry on at raiwet.ca, and the two don't affect each other.

## What it needs

- **Somewhere to put a few files.** It's a web page with no server and no accounts. GitHub Pages is free and what this guide uses, but any web host works, including an internal one with https.
- **Nothing that costs money or has to be renewed.** The Google Sheet is optional. Each team uses its own, in its own Google account.

## Make the copy

1. **Fork this repo** on GitHub, or copy it into a new one. Keep the name `pebble-counter` if you can, because the tests expect it.
2. **Separate it from raiwet.ca.** On a computer with [Node](https://nodejs.org) and Git, in the repo's folder, with your own details:

   ```
   node tools/make-standalone.mjs --url https://example.github.io/pebble-counter/ --repo example/pebble-counter --owner "Example Survey"
   ```

   This copies in the few files it shares with other tools and points everything at your address. It lists what it changed.
3. **Run the tests,** as the README says.
4. **Push it,** then in the repo's settings on GitHub, under Pages, choose to deploy from the `main` branch and the `/docs` folder.
5. **Open your address,** and add it to the Home Screen on phones.

This is tested: every change to the original makes a separated copy like this and runs all the tests on it.

## Bring the samples over

Samples live on each device and in the Google Sheet, not in the repo, and a new address starts empty. Either:

- **With Excel:** in the old one, Setup, Export to Excel, Tick all. In the new one, Setup, Import samples. Counts, comments, coordinates and dates all come along. Each project's own settings (prefix, target, pebble size, archived or not) don't, so set those again.
- **With a Google Sheet:** make a new Sheet with the new tool's Guide, connect it, then import the Excel file on one device. The others get it from the Sheet.

Don't connect both tools to one Sheet for long. They'd share samples correctly today, but not once the two versions drift apart.

If the Sheet belongs to someone who's leaving, make a new one in an account that's staying. The script runs as the person who set it up, so it stops working if their account is closed.

## What to know before changing it

- **`src/storage.js` starts with a description of the data.** The short names in it are in people's browsers already. If you change one, add a step to `upgradeState` so older data still opens.
- **A lithology's id never changes.** Its name and code can. Counts are kept under the id.
- **The Sheet's columns are matched by their headings.** If you rename one, add the old name to `OLD_HEADERS` in `src/sheet-sync.js`.
- **The lithology descriptions are general geology.** Check them against your program's own criteria.
- **The map comes from OpenStreetMap,** whose servers are for light use. A larger team should choose its own map service, as the README says.
- **`src/claude-sheet.js` is only for running inside Claude.** You can remove it, along with every use of `inClaude`.

## Who can see what

The repo and the page can be public: neither has any samples in it. The Sheet's address and key are only on the devices connected to it. Treat them like a password, and don't put them, or real sample locations, in the repo.
