// Makes this copy of the tool stand on its own, away from raiwet.ca. Run it once, in a copy (a fork) of the repo:
//
//   node tools/make-standalone.mjs --url https://example.github.io/pebble-counter/ --repo example/pebble-counter --owner "Example Survey"
//
//   --url    where the tool will be, ending in a slash
//   --repo   the GitHub repo, as owner/name
//   --owner  who runs it, shown with links to the tool
//   --from   optional: a folder with a copy of raiwet.github.io, if you already have one. Otherwise it's fetched from GitHub.
//
// What it does:
//   1. Copies in what's shared with the other tools at raiwet.ca: the offline worker, the Google Sheet's script and
//      the test kit. From then on they're yours to change.
//   2. Points everything at those copies and at the new address.
// It says what it changed, and stops without changing anything if the repo isn't as it expects.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
	process.argv
		.slice(2)
		.join('\u0000')
		.split(/(?:^|\u0000)--/)
		.filter(Boolean)
		.map((a) => a.split('\u0000')),
);
const stop = (why) => {
	console.error(why);
	process.exit(1);
};
const { url, repo, owner } = args;
if (!/^https:\/\/[^/]+\/(.*\/)?$/.test(url || '')) stop('Give the address with --url, starting with https:// and ending in a slash');
if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) stop('Give the repo with --repo, such as example/pebble-counter');
if (!owner) stop('Say who runs it with --owner "Example Survey"');

const at = (...p) => path.join(ROOT, ...p);
const read = (f) => fs.readFileSync(at(f), 'utf8');
const RELEASE = read('docs/sw.js').match(/projects\/assets\/js\/([\w-]+)\/sw-core\.js/)?.[1];
if (!RELEASE) stop('This copy already stands on its own.');

// the shared files
let from = args.from && path.resolve(args.from);
if (!from) {
	from = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'shared-')), 'site');
	console.log('Fetching the shared files…');
	execFileSync('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/raiwet/raiwet.github.io', from], { stdio: 'inherit' });
}
const shared = path.join(from, 'docs/projects/assets/js', RELEASE);
const kit = path.join(from, 'tests/kit');
const copies = [
	[path.join(shared, 'install.js'), 'docs/assets/shared/install.js'],
	[path.join(shared, 'sw-core.js'), 'docs/assets/shared/sw-core.js'],
	[path.join(shared, 'sheet-script.gs'), 'docs/assets/shared/sheet-script.gs'],
	...['common.mjs', 'styles.mjs', 'serve.mjs', 'fakesheet.cjs'].map((f) => [path.join(kit, f), 'tests/kit/' + f]),
];
for (const [f] of copies) if (!fs.existsSync(f)) stop(`${f} isn't there. Is --from a copy of raiwet.github.io?`);

// Every change is worked out first, then written, so a problem leaves nothing half done
const out = new Map(copies.map(([f, to]) => [to, fs.readFileSync(f, 'utf8')]));
const change = (file, ...pairs) => {
	let s = out.get(file) ?? read(file);
	for (const [a, b] of pairs) {
		if (!(a instanceof RegExp ? a.test(s) : s.includes(a))) stop(`${file} doesn't have what was expected: ${a}`);
		s = a instanceof RegExp ? s.replace(a, b) : s.replaceAll(a, b);
	}
	out.set(file, s);
};
const RELEASED = `/projects/assets/js/${RELEASE}/`,
	OLD_URL = 'https://raiwet.ca/pebble-counter/',
	html = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
change(
	'src/settings.js',
	[`'${OLD_URL}'`, `'${url}'`],
	['raiwet/pebble-counter', repo],
	[/const SHEET_SCRIPT = .*/, "const SHEET_SCRIPT = 'assets/shared/sheet-script.gs';"],
	[/\/\/ The script a Google Sheet runs\..*/, '// The script a Google Sheet runs'],
);
change(
	'docs/index.html',
	[RELEASED + 'install.js', 'assets/shared/install.js'],
	[OLD_URL, url],
	['raiwet/pebble-counter', repo],
	['content="Michael Raiwet"', () => `content="${html(owner)}"`],
);
change('docs/sw.js', [RELEASED + 'sw-core.js', 'assets/shared/sw-core.js']);
// The Sheet's script writes the connection link itself
change(
	'docs/assets/shared/sheet-script.gs',
	[/'https:\/\/raiwet\.ca\/' \+ \(tool \|\| 'projects'\) \+ '\/#connect='/, `'${url}#connect='`],
	['raiwet.ca/projects', url],
);
change(
	'tests/playwright.config.mjs',
	[/const SITE = .*/, "const KIT = 'kit';  // the test server and the stand-in Google Sheet"],
	['${SITE}/tests/kit/', '${KIT}/'],
	['`${SITE}/docs`', "'../docs'"],
	[`\${SITE}/docs${RELEASED}sheet-script.gs`, '../docs/assets/shared/sheet-script.gs'],
	[/\ttestIgnore: .*\n/, ''],
);
change('tests/pebble-counter.spec.mjs', ["'./.site/tests/kit/common.mjs'", "'./kit/common.mjs'"]);
change(
	'.github/workflows/test.yml',
	[/\n {2}workflow_call:[\s\S]*?(?=\njobs:)/, ''],
	[/\n {2}standalone:[\s\S]*$/, '\n'],
	[/\n {8}with:\n {10}repository: raiwet\/pebble-counter/, ''],
	[/\n {6}- uses: actions\/checkout@v4 {2}# the main site[\s\S]*?path: tests\/\.site/, ''],
);
change(
	'README.md',
	[/https:\/\/raiwet\.ca\/pebble-counter\//g, url],
	['raiwet.ca/pebble-counter', url.replace(/^https:\/\/|\/$/g, '')],
	[
		/<!-- shared -->[\s\S]*?<!-- \/shared -->/,
		'The offline worker, the script its Google Sheet runs and the test kit came from raiwet.ca, and are now in `docs/assets/shared/` and `tests/kit/`.',
	],
	[/git clone https:\/\/github\.com\/raiwet\/raiwet\.github\.io \.site\n/, ''],
);
for (const [f, s] of out) {
	fs.mkdirSync(path.dirname(at(f)), { recursive: true });
	fs.writeFileSync(at(f), s);
}
execFileSync('node', [at('tools/build.mjs')], { stdio: 'inherit' });
console.log(
	`Done. Changed or added:\n${[...out.keys()].map((f) => '  ' + f).join('\n')}\n\nNext: run the tests (see the README), then turn on GitHub Pages from docs/ (see HANDOVER.md).`,
);
const left = [...out.keys()].filter(
	(f) => f !== 'README.md' && !f.startsWith('tests/') && /raiwet\.ca/.test(fs.readFileSync(at(f), 'utf8')),
);
if (left.length) console.log(`Still mentioning raiwet.ca: ${left.join(', ')}`);
