// Joins the files in src/ into docs/assets/js/app.js, the one the page loads.
//   node tools/build.mjs           builds it
//   node tools/build.mjs --check   only says whether it's up to date (the tests run this)
// They're joined, rather than loaded one by one, so that a weak connection can never leave the page
// with half of an old version and half of a new one. Nothing is shortened: app.js reads the same as src/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs/assets/js/app.js');

// In this order. Functions can be used from anywhere, but a const or let only below where it's made.
export const PARTS = [
	'settings',
	'helpers',
	'state',
	'storage',
	'errors',
	'dialogs',
	'filters',
	'coordinates',
	'counting',
	'lithology-details',
	'shortcuts',
	'sample-bar',
	'sample-flow',
	'samples',
	'import',
	'sortable',
	'setup',
	'map',
	'summary',
	'projects',
	'excel',
	'file-link',
	'sheet-sync',
	'claude-sheet',
	'save-settings',
	'print',
	'guide',
	'start',
];

export function build() {
	const extra = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js') && !PARTS.includes(f.slice(0, -3)));
	if (extra.length) throw new Error(`Add ${extra.join(', ')} to PARTS in tools/build.mjs, in the place it should go`);
	const parts = PARTS.map(
		(p) => `// ─── src/${p}.js ${'─'.repeat(90 - p.length)}\n\n${fs.readFileSync(path.join(ROOT, 'src', p + '.js'), 'utf8').trim()}\n`,
	);
	return `// Made by tools/build.mjs from the files in src/. Change those, not this.\n{\n${parts.join('\n')}}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const made = build();
	if (process.argv.includes('--check')) {
		if (fs.readFileSync(OUT, 'utf8') === made) console.log('app.js matches src/');
		else {
			console.error('app.js is out of date. Run: node tools/build.mjs');
			process.exit(1);
		}
	} else {
		fs.writeFileSync(OUT, made);
		console.log(`Built docs/assets/js/app.js from ${PARTS.length} files`);
	}
}
