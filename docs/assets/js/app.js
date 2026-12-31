// Made by tools/build.mjs from the files in src/. Change those, not this.
{
// ─── src/settings.js ──────────────────────────────────────────────────────────────────────────────────

// Everything that ties the tool to where it lives. A copy of it somewhere else changes these and nothing
// else in src/. tools/make-standalone.mjs does that for you (see HANDOVER.md).

// Shown in Setup. CHANGELOG.md says what each one changed, and a test checks that the two match.
const VERSION = '1.4';

// Where the tool is, ending in a slash. Used in the connection link and the Guide.
const TOOL_URL = 'https://raiwet.ca/pebble-counter/';

// What the version number in Setup links to
const CHANGES_URL = 'https://github.com/raiwet/pebble-counter/blob/main/CHANGELOG.md';

// The script a Google Sheet runs. It's shared with the other tools at raiwet.ca, so it's kept on that site.
const SHEET_SCRIPT = 'https://raiwet.ca/projects/assets/js/2026-12-25-2/sheet-script.gs';

// The project that's there the first time the tool is opened
const DEFAULT_PROJECT = 'Recon Till Sampling Proj.';

// ─── src/helpers.js ───────────────────────────────────────────────────────────────────────────────────

// Small things used everywhere: finding an element, messages, dates, file names, icons.

const $ = (i) => document.getElementById(i),
	escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const shortUrl = TOOL_URL.replace(/^https?:\/\/|\/$/g, ''); // without the https, for reading out
const mouseDesktop = matchMedia('(min-width:900px) and (pointer:fine)'),
	wideScreen = matchMedia('(min-width:900px)'),
	sidePanelScreen = matchMedia('(min-width:1120px)'); // desktop: sample list on the left; then the breakdown on the right
// a message about one field goes right under it, until the field is changed
const fieldError = (f, m) => {
	f.parentNode.querySelector('.fe')?.remove();
	const x = document.createElement('span');
	x.className = 'fe';
	x.setAttribute('role', 'alert');
	x.textContent = m;
	f.after(x);
	f.setAttribute('aria-invalid', true);
	f.focus();
	f.addEventListener(
		'input',
		() => {
			x.remove();
			f.removeAttribute('aria-invalid');
		},
		{ once: true },
	);
};
// shown in the top layer, so an open pop-up never covers or dims it
let toastTimer;
const toast = (m, lab, fn) => {
	const T = $('toast');
	const x = document.createElement('span');
	x.textContent = m;
	T.replaceChildren(x);
	if (lab) {
		const b = document.createElement('button');
		b.textContent = lab;
		b.onclick = () => {
			T.hidden = true;
			fn();
		};
		T.append(b);
	}
	T.hidden = false;
	if (T.showPopover) {
		if (T.matches(':popover-open')) T.hidePopover();
		T.showPopover();
	}
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (T.hidden = true), lab ? 12000 : 5000);
};
const signKey = (n) => `<span class="pm">${n < 0 ? '−' : '+'}1</span>`,
	markSigns = (t) => t.replace(/[−+]1(?!\d)/g, (x) => signKey(x === '+1' ? 1 : -1));
const IS_MAC = /Mac/.test(navigator.platform),
	MOD_KEY = IS_MAC ? 'Cmd' : 'Ctrl',
	keyCaps = (...k) => k.map((x) => (x === ' ' ? ' ' : `<kbd class="k">${x}</kbd>`)).join('');
const KEYS_OR = ' <span class="kor">or</span> ';
// a real date, written yyyy-mm-dd
const isDate = (v) =>
	/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const nextNumber = (n) => {
	const m = n.match(/^(.*?)(\d+)(\D*)$/);
	return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') + m[3] : '';
};
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ICON_TRASH =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4h5v3M6.500 7l.8 13h9.400l.8-13M10.300 11v5.500M13.700 11v5.500" stroke-linecap="round"/></svg>',
	ICON_HIDE =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M9.500 5.800A9 9 0 0 1 12 5.500c5 0 8 4 9 6.500a12 12 0 0 1-2.500 3.700M6.300 7.600A12 12 0 0 0 3 12c1 2.500 4 6.500 9 6.500a9 9 0 0 0 4-1M10 10.200a2.800 2.800 0 0 0 3.900 3.900" stroke-linecap="round"/></svg>',
	ICON_SHOW =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c1-2.500 4-6.500 9-6.500s8 4 9 6.500c-1 2.500-4 6.500-9 6.500S4 14.500 3 12zM12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z" stroke-linecap="round"/></svg>',
	ICON_ARCHIVE =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 4.500h17V9h-17zM5 9v10.500h14V9M10 13h4" stroke-linecap="round"/></svg>',
	ICON_CLOSE = '<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/></svg>';
const parseCsv = (t) => {
	const d = ['\t', ';', ','].map((c) => [t.split('\n')[0].split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1],
		o = [[]];
	let c = '',
		q = false;
	for (let i = 0; i < t.length; i++) {
		const x = t[i];
		if (q) {
			if (x === '"') {
				if (t[i + 1] === '"') {
					c += '"';
					i++;
				} else q = false;
			} else c += x;
		} else if (x === '"' && !c) q = true;
		else if (x === d) {
			o.at(-1).push(c);
			c = '';
		} else if (x === '\n') {
			o.at(-1).push(c.replace(/\r$/, ''));
			c = '';
			o.push([]);
		} else c += x;
	}
	if (c || o.at(-1).length) o.at(-1).push(c);
	return o;
};
// Whatever a spreadsheet has for a date, as yyyy-mm-dd, or '' if it isn't one
const toIsoDate = (v) => {
	const t = String(v ?? '').trim();
	if (!(v instanceof Date) && /^\d{4}-\d\d-\d\d/.test(t)) return isDate(t.slice(0, 10)) ? t.slice(0, 10) : '';
	// words with a stray number in them aren't dates, though the browser would make one up
	const like = /\d{4}|\d+[/.-]\d+[/.-]\d+/.test(t);
	const d = v instanceof Date ? v : like ? new Date(new Date(t) + ' UTC') : null;
	return d && !isNaN(d) ? d.toISOString().slice(0, 10) : '';
};
/* The date in a sample number, such as Name_2026_07_13_1442 or Name_20260823_1213, or '' if there isn't one.
   Only real dates from 2000 to today count, so other long numbers aren't mistaken for one. */
const dateInNumber = (no) => {
	for (const m of String(no).matchAll(/(?:^|\D)(20\d\d)([-_. ]?)(\d\d)\2(\d\d)(?=\D|$|([01]\d|2[0-3])[0-5]\d([0-5]\d)?(\D|$))/g)) {
		const d = `${m[1]}-${m[3]}-${m[4]}`;
		if (isDate(d) && d <= today()) return d;
	}
	return '';
};
const safeFileName = (n) =>
	n
		.replace(/[^\p{L}\p{N} ._-]+/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/\.+$/, '');
// 1 is A, 27 is AA
const columnLetter = (n) => {
	let s = '';
	for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
	return s;
};

// ─── src/state.js ─────────────────────────────────────────────────────────────────────────────────────

// What the tool knows, and the questions everything else asks of it: which sample is open, which are showing, how
// many pebbles. What's in state is described at the top of storage.js.

const SHAPE_CODES = ['ANG', 'S-A', 'S-R', 'RND', 'W-R'],
	SHAPE_NAMES = ['Angular', 'Sub-angular', 'Sub-rounded', 'Rounded', 'Well rounded'];
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => {
	const d = new Date();
	return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
};
const newSample = (o) => ({
	uid: newId(),
	no: '',
	project: state ? state.cp : DEFAULT_PROJECT,
	date: '',
	coll: '',
	by: state ? currentProject().by : '',
	remarks: '',
	c: {},
	n: {},
	u: 0,
	...o,
});
let state,
	stepSize = 1,
	undoHistory = [],
	lastLithId = null,
	searchHit = null,
	currentView = 'count';
const NO_PROJECT = 'No project',
	newProjectRecord = (name, o) => ({ name, prefix: '', target: 100, by: '', size: '', archived: false, u: 1, ...o }); // u: last edited
const freshState = () => {
	const s = newSample();
	return {
		lith: structuredClone(DEFAULT_LITHOLOGIES),
		samples: [s],
		cur: s.uid,
		del: {},
		saved: 0,
		ch: 0,
		lu: 0,
		sort: 'form',
		projects: [newProjectRecord(DEFAULT_PROJECT)],
		cp: DEFAULT_PROJECT,
		sc: [DEFAULT_PROJECT],
		at: {},
	};
};
// Two rows on the paper form couldn't be read. Lists saved with them lose them, unless they were named or counted.
const tidyLithologies = (a, ss) => {
	if (!a.length) return a;
	a = a
		.filter((l) => l.name || l.code || (l.ask && l.id[0] === 'X') || ss.some((s) => s.c[l.id]?.some(Boolean) || s.n[l.id]))
		.map(({ cut, ...l }) => l);
	// lithologies added to the default list later go in after their neighbour, unless one of that name is already there
	if (!a.some((l) => l.id === 'L25')) {
		const w = a.find((l) => l.id === 'L24' && l.name === 'Weathered');
		if (w) w.name = 'Weathered/rotten';
	}
	a = a.filter(
		(l) =>
			!(l.id === 'L31' && l.name === 'Rusted' && l.code === 'RUS') &&
			!(l.id === 'L28' && l.name === 'Mafic volcanic' && !ss.some((s) => s.c[l.id]?.some(Boolean) || s.n[l.id])),
	); // first names for these; Oxidized takes Rusted's place and keeps its counts
	DEFAULT_LITHOLOGIES.forEach((l, i) => {
		if (+l.id.slice(1) < 25 || a.some((x) => x.id === l.id || (x.name || '').trim().toLowerCase() === l.name.toLowerCase())) return;
		const k = a.findIndex((x) => x.id === DEFAULT_LITHOLOGIES[i - 1].id);
		a.splice(k < 0 ? a.length : k + 1, 0, { ...l });
	});
	return a;
};
const currentSample = () => state.samples.find((s) => s.uid === state.cur) || state.samples[0];
// A project by its name, whatever its capitals
const findProject = (n) =>
	state.projects.find(
		(q) =>
			q.name.toLowerCase() ===
			String(n || '')
				.trim()
				.toLowerCase(),
	);
const getProject = (n) => {
		n = String(n || '').trim() || NO_PROJECT;
		let q = findProject(n);
		if (!q) {
			q = newProjectRecord(n);
			state.projects.push(q);
		}
		return q;
	},
	currentProject = () => getProject(state.cp),
	targetOf = (s) => (s.all && pebbleTotal(s)) || getProject(s.project).target,
	isShort = (s) => pebbleTotal(s) > 0 && pebbleTotal(s) < targetOf(s);
const setCompleted = (s, v) => {
	if (v) s.all = 1;
	else delete s.all;
	touchSample(s);
};
const projectsAZ = () =>
	[...state.projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
const shownProjects = () => projectsAZ().filter((q) => (state.sc ? state.sc.includes(q.name) : !q.archived)),
	inScope = (s) => {
		const q = getProject(s.project);
		return state.sc ? state.sc.includes(q.name) : !q.archived;
	};
// q.sort is how a project's samples are listed, and q.order the order they were dragged into
const SORT_LABELS = {
		added: 'Order added',
		no: 'Sample number, A to Z',
		za: 'Sample number, Z to A',
		cn: 'Date collected, newest first',
		co: 'Date collected, oldest first',
		new: 'Date logged, newest first',
		old: 'Date logged, oldest first',
		mine: 'My order',
	},
	collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const SORT_DATE_FIELD = { new: 'date', old: 'date', cn: 'coll', co: 'coll' },
	orderedSamples = (n) => {
		const a = samplesInProject(n),
			q = findProject(n),
			k = q?.sort;
		if (!k || k === 'added' || a.length < 2) return a;
		const end = (x, y, v) => (v(y) ? 1 : 0) - (v(x) ? 1 : 0),
			by =
				k === 'mine'
					? (
							(m) => (x, y) =>
								(m.get(x.uid) ?? 1e9) - (m.get(y.uid) ?? 1e9)
						)(new Map((q.order || []).map((u, i) => [u, i])))
					: SORT_DATE_FIELD[k]
						? (x, y) =>
								end(x, y, (s) => s[SORT_DATE_FIELD[k]]) ||
								(k === 'new' || k === 'cn' ? -1 : 1) * (x[SORT_DATE_FIELD[k]] || '').localeCompare(y[SORT_DATE_FIELD[k]] || '')
						: (x, y) => end(x, y, (s) => s.no) || (k === 'za' ? -1 : 1) * collator.compare(x.no, y.no);
		return [...a].sort((x, y) => end(x, y, isUsed) || by(x, y));
	};
const samplesInProject = (n) => state.samples.filter((s) => s.project === n);
const scopeName = () => {
	const q = shownProjects();
	return state.sc === null ? 'All projects' : q.length === 1 ? q[0].name : q.length + ' projects';
};
function settleState() {
	// names match a project, something in view is open, and no stray blank samples are left behind
	state.projects = state.projects.filter((q) => !(state.del['p:' + q.name.toLowerCase()] >= q.u) || samplesInProject(q.name).some(isUsed));
	state.samples = state.samples.filter(
		(s) =>
			isUsed(s) ||
			findProject(s.project) ||
			(s.uid === state.cur &&
				(s.project = (state.projects.find((q) => !q.archived) || state.projects[0] || getProject(DEFAULT_PROJECT)).name)),
	);
	state.samples.forEach((s) => (s.project = getProject(s.project).name));
	const c = state.samples.find((s) => s.uid === state.cur);
	if (state.sc)
		state.sc = state.sc
			.map(findProject)
			.filter(Boolean)
			.map((q) => q.name);
	if (!findProject(state.cp))
		state.cp = (
			findProject(c?.project) ||
			findProject(state.sc?.[0]) ||
			state.projects.find((q) => !q.archived) ||
			state.projects[0] ||
			getProject(DEFAULT_PROJECT)
		).name;
	if (state.sc && !state.sc.length) state.sc = [state.cp];
	if (state.sc && !state.sc.includes(state.cp)) state.cp = state.sc[0];
	if (!state.sc && currentProject().archived) state.cp = (shownProjects()[0] || currentProject()).name;
	if (state.f && (typeof state.f.by === 'string' || state.f.d !== undefined)) state.f = null;
	if (state.hid) {
		state.hid = state.hid.filter((u) => state.samples.some((s) => s.uid === u));
		if (!state.hid.length) delete state.hid;
	}
	let v = countList();
	if (!v.length && state.f) {
		state.f = null;
		v = countList();
	}
	if (!v.some((s) => s.uid === state.cur)) {
		if (v.length) state.cur = (v.find((s) => s.uid === state.at[state.cp]) || v.at(-1)).uid;
		else {
			const b = newSample({ project: state.sc ? state.cp : shownProjects()[0]?.name || state.cp });
			state.samples.push(b);
			state.cur = b.uid;
		}
	}
	state.samples = state.samples.filter((s) => isUsed(s) || s.uid === state.cur);
}
function showProjects(names, v = currentView) {
	openProjectName = undefined;
	state.f = null;
	state.sc = names;
	if (names?.length === 1) state.cp = names[0];
	settleState();
	selectedIds = new Set([state.cur]);
	saveState();
	setStep(1);
	lastLithId = null;
	if ($('q')) $('q').value = '';
	showView(v);
	$('scr').scrollTop = 0;
}
const touchProject = (q) => {
	q.u = Math.max(Date.now(), q.u + 1);
	state.ch = Date.now();
	saveState();
	renderStatus();
	queueSave();
};
const sumCounts = (a) => (a || []).reduce((x, y) => x + y, 0),
	pebbleTotal = (s) => Object.values(s.c).reduce((x, a) => x + sumCounts(a), 0);
const isUsed = (s) => pebbleTotal(s) || s.no || s.remarks || Object.values(s.n).some(Boolean) || s.geo;
const activeLithologies = () => state.lith.filter((l) => l.name && !l.off),
	findLithology = (id) => state.lith.find((l) => l.id === id);
const LITH_SORT_LABELS = { form: 'Form order', az: 'A to Z', most: 'Most counted' };
const sortedLithologies = () => {
	const a = activeLithologies(),
		s = currentSample();
	return state.sort === 'az'
		? a.sort((x, y) => x.name.localeCompare(y.name))
		: state.sort === 'most'
			? a.sort((x, y) => sumCounts(s.c[y.id]) - sumCounts(s.c[x.id]))
			: a;
};
const topLithologies = (s) =>
	state.lith
		.map((l) => [l, sumCounts(s.c[l.id])])
		.filter((x) => x[1])
		.sort((a, b) => b[1] - a[1]);
const touchSample = (s) => {
	s.u = Math.max(Date.now(), s.u + 1);
	state.ch = Date.now();
	saveState();
	renderStatus();
	queueSave();
};
const missingNotes = (s) => state.lith.filter((l) => l.ask && sumCounts(s.c[l.id]) && !s.n[l.id]);
const isDuplicate = (s) =>
	s.no && state.samples.some((o) => o !== s && o.project === s.project && o.no.toLowerCase() === s.no.toLowerCase());
const hasBlankSample = () => samplesInProject(state.cp).some((s) => !isUsed(s));
const projectSummary = (q) => {
	const a = samplesInProject(q.name).filter(isUsed),
		n = a.reduce((x, s) => x + pebbleTotal(s), 0);
	return a.length ? `${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles` : 'No samples yet';
};
const isShownProject = (q) => shownProjects().includes(q),
	isOnlyProject = (q) => state.sc?.length === 1 && state.sc[0] === q.name,
	activeLabel = (q) => (isShownProject(q) ? ' <span class="act">Active</span>' : '');

// ─── src/storage.js ───────────────────────────────────────────────────────────────────────────────────

// Keeping what's counted on this device: in localStorage straight away, and a moment later in the browser's
// database too, so losing either one loses nothing. Also: several tabs at once, and data that can't be read.
//
// What's kept, all in one object called state. The short names are what's in people's browsers already, so
// they can't be changed without upgrading what's there (upgradeState).
//
//   samples   [{ uid, no, project, coll, date, by, remarks, c, n, geo, all, auto, u }]
//               no: sample number     coll: date collected     date: date logged     by: who logged it
//               c: counts, { lithology id: [angular, sub-angular, sub-rounded, rounded, well rounded] }
//               n: comments, { lithology id: text }     geo: { x, y, z, d }, see coordinates.js
//               all: 1 once it's marked as completed     auto: its number was filled in, and nothing else has been
//               u: when it was last edited. The newest edit of a sample wins, on every device
//   lith      [{ id, code, name, ask, off, tip }]     ask: comment reminder     off: hidden     lu: when the list last changed
//   projects  [{ name, prefix, target, by, size, archived, sort, order, u }]
//   del       { sample uid, or 'p:' + project name: when it was deleted }, so a deletion reaches other devices
//   cur, at   the sample that's open, and the last one open in each project
//   cp, sc    the project new samples go in, and the names of the ones showing (null: every one that isn't archived)
//   f, hid    the filter, and samples hidden by hand     sort: how the lithologies are sorted
//   sh        the Google Sheet it's connected to     sa: what's been synced, up to this time
//   ch, saved when something last changed, and what's been saved to the Excel file, up to this time

const STORAGE_KEY = 'pebble-counter-v1';
const STAMP_KEY = STORAGE_KEY + '-stamp'; // says which tab wrote last
const DAMAGED_KEY = STORAGE_KEY + '-damaged'; // what couldn't be read, kept so it can be downloaded

/* ---------- the browser's database ---------- */
let database = null;
function openDatabase() {
	database ||= new Promise((done, failed) => {
		const r = indexedDB.open('pebble-counter', 1);
		r.onupgradeneeded = () => r.result.createObjectStore('h');
		r.onerror = () => failed(r.error);
		r.onblocked = () => failed(new Error('The database is in use'));
		r.onsuccess = () => {
			r.result.onclose = r.result.onversionchange = () => {
				r.result.close();
				database = null;
			};
			done(r.result);
		};
	});
	database.catch(() => (database = null));
	return database;
}
// One request, such as databaseRequest('readonly', store => store.get('s')). An iPhone can drop the connection
// while the tool is in the background, so it tries once more with a new one.
async function databaseRequest(mode, ask, again = true) {
	const db = await openDatabase();
	try {
		return await new Promise((done, failed) => {
			const job = db.transaction('h', mode),
				r = ask(job.objectStore('h'));
			r.onsuccess = () => done(r.result);
			r.onerror = () => failed(r.error);
			job.onabort = () => failed(job.error || new Error('Not saved'));
		});
	} catch (e) {
		database = null;
		if (!again || e.name === 'QuotaExceededError') throw e;
		return databaseRequest(mode, ask, false);
	}
}

/* ---------- saving ---------- */
let databaseTimer,
	databaseSaves = 0,
	notKeptWarnings = 0,
	stamp = '', // the newest copy this tab has written or read
	knownSheet; // the Sheet in that copy, to tell which tab changed it

function saveState() {
	mergeOtherTabs();
	state.t = Date.now();
	let kept = true;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
		localStorage.setItem(STAMP_KEY, (stamp = newId()));
		knownSheet = JSON.stringify(state.sh);
	} catch {
		kept = false; // full, or not allowed: the database may still work
	}
	clearTimeout(databaseTimer);
	databaseTimer = setTimeout(() => {
		databaseRequest('readwrite', (s) => s.put(JSON.stringify(state), 's')).then(
			() => {
				if (!databaseSaves++) navigator.storage?.persist?.().catch(() => {});
			},
			() => {
				if (!kept && !notKeptWarnings++) toast('This browser is not keeping counts between visits. Save before you close the page.');
			},
		);
	}, 250);
}
const readLocal = () => {
	try {
		return localStorage.getItem(STORAGE_KEY);
	} catch {
		return null;
	}
};

/* ---------- the tool open in several tabs ---------- */
// Each tab has everything in memory, so without this the older tab's next save would undo what the other did.
// Takes in what another tab has saved since. True if that changed anything here.
function mergeOtherTabs() {
	let other;
	try {
		const now = localStorage.getItem(STAMP_KEY);
		if (!now || now === stamp) return false;
		stamp = now;
		other = upgradeState(repairState(JSON.parse(readLocal())));
	} catch {
		return false;
	}
	let changed = false;
	for (const [k, t] of Object.entries(other.del)) state.del[k] = Math.max(state.del[k] || 0, t);
	const left = state.samples.filter((s) => !(state.del[s.uid] >= s.u));
	if (left.length !== state.samples.length) {
		state.samples = left;
		changed = true;
	}
	for (const q of other.projects) {
		if (state.del['p:' + q.name.toLowerCase()] >= q.u) continue;
		const mine = findProject(q.name);
		if (!mine) state.projects.push(q);
		else if (q.u > mine.u) Object.assign(mine, q);
		else continue;
		changed = true;
	}
	if (other.lu > state.lu) {
		state.lith = other.lith;
		state.lu = other.lu;
		changed = true;
	}
	const at = new Map(state.samples.map((s, i) => [s.uid, i]));
	for (const s of other.samples) {
		if (!isUsed(s) || state.del[s.uid] >= s.u) continue;
		const i = at.get(s.uid);
		if (i === undefined) state.samples.push(s);
		else if (s.u > state.samples[i].u) state.samples[i] = s;
		else continue;
		changed = true;
	}
	if (JSON.stringify(other.sh) !== knownSheet) {
		state.sh = other.sh;
		state.sa = other.sa;
		knownSheet = JSON.stringify(other.sh);
		changed = true;
	}
	if (changed) state.ch = Math.max(state.ch, other.ch, Date.now());
	return changed;
}
addEventListener('storage', (e) => {
	if (e.key !== STAMP_KEY || !state || !mergeOtherTabs()) return;
	settleState();
	redrawView();
	renderStatus();
});

/* ---------- opening what was saved ---------- */
// Makes what was read safe to use: anything missing or of the wrong kind is filled in or left out, so one bad
// sample can't stop the tool from opening. Throws if there's nothing to work with.
function repairState(s) {
	if (!s || typeof s !== 'object' || !Array.isArray(s.samples)) throw new Error('Not a list of samples');
	const text = (v) => (v == null ? '' : String(v)),
		number = (v) => (Number.isFinite(+v) ? +v : 0),
		object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
	const seen = new Set();
	s.samples = s.samples.filter((x) => x && typeof x === 'object');
	for (const x of s.samples) {
		x.uid = text(x.uid);
		if (!x.uid || seen.has(x.uid)) x.uid = newId();
		seen.add(x.uid);
		for (const k of ['no', 'project', 'coll', 'date', 'by', 'remarks']) x[k] = text(x[k]);
		for (const k of ['coll', 'date']) if (x[k] && !isDate(x[k])) x[k] = '';
		x.u = number(x.u);
		x.c = Object.fromEntries(
			Object.entries(object(x.c))
				.filter(([, a]) => Array.isArray(a))
				.map(([id, a]) => [id, SHAPE_CODES.map((_, k) => Math.max(0, Math.round(number(a[k]))))]),
		);
		x.n = Object.fromEntries(Object.entries(object(x.n)).map(([id, v]) => [id, text(v)]));
		if (x.geo && !toLatLon(x.geo)) delete x.geo;
	}
	if (!s.samples.length) s.samples.push(newSample());
	s.lith = (Array.isArray(s.lith) ? s.lith : [])
		.filter((l) => l && l.id)
		.map((l) => ({ ...l, code: text(l.code), name: text(l.name), ask: text(l.ask), off: !!l.off }));
	if (!s.lith.length) s.lith = structuredClone(DEFAULT_LITHOLOGIES);
	if (s.projects) {
		s.projects = (Array.isArray(s.projects) ? s.projects : [])
			.filter((q) => q && text(q.name).trim())
			.map((q) => ({ ...newProjectRecord(text(q.name)), ...q, target: number(q.target), u: number(q.u) || 1 }));
		if (!s.projects.length) s.projects.push(newProjectRecord(DEFAULT_PROJECT));
		s.cp = text(s.cp) || s.projects[0].name;
		if (s.sc !== null && !Array.isArray(s.sc)) s.sc = [s.cp];
	}
	if (!Array.isArray(s.del)) s.del = object(s.del);
	for (const k of ['ch', 'saved', 'lu', 't']) s[k] = number(s[k]);
	return s;
}
// Changes what an earlier version saved into what this one uses
function upgradeState(s) {
	if (Array.isArray(s.del)) s.del = Object.fromEntries(s.del.map((x) => [x, Date.now()]));
	s.sort ||= 'form';
	s.at ||= {};
	if (!s.projects) {
		// from before there were projects: the old settings go to the default project, and every name in use becomes one
		const first = s.dp ?? DEFAULT_PROJECT,
			same = (a, b) => a.toLowerCase() === b.toLowerCase();
		s.projects = [];
		for (const x of s.samples) x.project = x.project.trim() || first || NO_PROJECT;
		for (const n of new Set([first || NO_PROJECT, ...s.samples.map((x) => x.project)])) {
			if (s.projects.some((q) => same(q.name, n))) continue;
			const mine = n === first ? { prefix: s.prefix || '', by: s.db || '' } : {};
			s.projects.push(newProjectRecord(n, { target: s.target ?? 100, u: Date.now(), ...mine }));
		}
		for (const x of s.samples) x.project = s.projects.find((q) => same(q.name, x.project)).name;
		s.cp = (s.samples.find((x) => x.uid === s.cur) || s.samples[0]).project;
		s.sc = [s.cp];
		for (const k of ['dp', 'db', 'prefix', 'target']) delete s[k];
	}
	s.lith = tidyLithologies(s.lith, s.samples);
	delete s.later;
	return s;
}
// Opens the newer of the two copies on this device, or the other one if that can't be read
async function openSaved(fallback) {
	const copies = [];
	const add = (text) => {
		if (!text) return;
		try {
			const s = JSON.parse(text);
			copies.push({ text, s, t: +s?.t || 0 });
		} catch {
			copies.push({ text, t: -1 });
		}
	};
	try {
		stamp = localStorage.getItem(STAMP_KEY) || '';
	} catch {}
	add(readLocal());
	try {
		const late = new Promise((r) => setTimeout(r, 1500)); // a database that doesn't answer can't hold up the page
		add(await Promise.race([databaseRequest('readonly', (s) => s.get('s')), late]));
	} catch {}
	copies.sort((a, b) => b.t - a.t);
	if (fallback?.samples) copies.push({ s: fallback });
	let opened = null;
	for (const c of copies) {
		try {
			opened = upgradeState(repairState(c.s));
			break;
		} catch (e) {
			console.warn('A saved copy could not be read', e);
		}
	}
	const lost = !opened && copies[0]?.text;
	if (lost)
		try {
			localStorage.setItem(DAMAGED_KEY, lost);
		} catch {}
	state = opened || freshState();
	knownSheet = JSON.stringify(state.sh);
	return lost || '';
}
const downloadText = (text, name) => saveFile(new Blob([text], { type: 'application/json' }), name);
function sayDamaged(text) {
	openDialog(
		`<h2>Your saved samples couldn’t be opened</h2><p>What’s on this device is damaged, so the tool has started with an empty list. Nothing’s been thrown away: download the damaged copy, in case someone can recover it.</p><p>If you use a Google Sheet or an Excel file, connect it again in Setup and your samples come back from there.</p><div class="row"><button class="b p" id="dmg">Download the damaged copy</button><button class="b" id="dmx">Close</button></div>`,
	);
	$('dmg').onclick = () => downloadText(text, 'Pebble counter damaged copy.json');
	$('dmx').onclick = closeDialog;
}

// ─── src/errors.js ────────────────────────────────────────────────────────────────────────────────────

// If something goes wrong that nothing else has dealt with: says so, says the counts are safe, and offers the
// details to pass on. If the tool can't even start, it gives a way to get the samples out.
let hasStarted = false,
	lastErrorShown = 0;

function reportProblem(problem) {
	const what = String(problem?.message || problem || '');
	// Not the tool's: a browser's note about resizing, and scripts added by an extension
	if (/ResizeObserver|^Script error/i.test(what) || /extension:\/\//.test(problem?.stack || '')) return;
	const details = [`Pebble counter ${VERSION}`, new Date().toISOString(), navigator.userAgent, what, problem?.stack || ''].join('\n');
	if (!hasStarted) return showRescue(details);
	if (Date.now() - lastErrorShown < 60000) return;
	lastErrorShown = Date.now();
	toast('Something went wrong. Your counts are saved. If it keeps happening, reload the page.', 'Copy details', () =>
		navigator.clipboard?.writeText(details).then(
			() => toast('Copied. Paste it to whoever looks after this tool.'),
			() => toast('Copying was blocked.'),
		),
	);
}
function showRescue(details) {
	document.documentElement.classList.add('ready');
	const saved = readLocal(),
		page = document.createElement('main');
	page.id = 'rescue';
	page.innerHTML = `<h1>The Pebble counter couldn’t start</h1><p>${saved ? 'Your samples are still on this device. Download a copy before trying anything else.' : 'Reloading the page may fix it.'}</p><p><button class="b p" id="rs1">Reload</button> ${saved ? '<button class="b" id="rs2">Download my samples</button>' : ''}</p><details><summary>Details, for whoever looks after this tool</summary><pre></pre></details>`;
	page.querySelector('pre').textContent = details;
	document.body.replaceChildren(page);
	$('rs1').onclick = () => location.reload();
	if (saved)
		$('rs2').onclick = () => {
			const a = document.createElement('a');
			a.href = URL.createObjectURL(new Blob([saved], { type: 'application/json' }));
			a.download = 'Pebble counter samples.json';
			a.click();
		};
}
addEventListener('error', (e) => reportProblem(e.error || e.message));
addEventListener('unhandledrejection', (e) => reportProblem(e.reason));

// ─── src/dialogs.js ───────────────────────────────────────────────────────────────────────────────────

// Pop-ups, and the date boxes with their calendar.

const setDate = (k, v) => {
	const s = currentSample();
	if (s[k] !== v) {
		s[k] = v;
		touchSample(s);
		renderSampleBar();
	}
};
// a box that takes a typed date, or opens the calendar (a mouse) or the phone's own picker
const setUpDateBox = (x, get, set) => {
	const w = x.parentNode,
		p = w.querySelector('.fdp');
	x.oninput = (e) => {
		if (x.selectionStart === x.value.length && !/^delete/.test(e.inputType || '')) {
			const d = x.value.replace(/\D/g, '').slice(0, 8);
			x.value = d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
		}
		if (!x.value || isDate(x.value)) set(x.value);
	};
	x.onblur = () => {
		if (x.value && !isDate(x.value)) {
			toast('The date should look like 2026-07-12.');
			x.value = get();
		}
	};
	p.onclick = () => {
		p.value = get();
		try {
			p.showPicker();
		} catch {}
	};
	p.onchange = () => {
		if (p.value) {
			x.value = p.value;
			set(p.value);
		}
	};
	w.querySelector('.fcal').onclick = () => openCalendar(w, x, get, set);
};
/* calendar for a mouse and keyboard; phones use their own. There is one, and it moves to the box that opened it. */
let openCalendar;
{
	const C = document.createElement('span');
	C.id = 'cal';
	C.hidden = true;
	C.setAttribute('role', 'dialog');
	C.setAttribute('aria-label', 'Choose a date');
	let Fw, Fx, Fget, Fset;
	const FB = () => Fw.querySelector('.fcal'),
		Z = (v) => new Date(v + 'T00:00:00Z'),
		I = (d) => d.toISOString().slice(0, 10),
		add = (v, n) => {
			const d = Z(v);
			d.setUTCDate(d.getUTCDate() + n);
			return I(d);
		},
		mon = (v, n) => {
			const d = Z(v),
				k = d.getUTCDate();
			d.setUTCDate(1);
			d.setUTCMonth(d.getUTCMonth() + n);
			d.setUTCDate(Math.min(k, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
			return I(d);
		};
	let at;
	const close = (f) => {
			if (C.hidden) return;
			C.hidden = true;
			FB().setAttribute('aria-expanded', false);
			if (f) FB().focus();
		},
		choose = (v) => {
			Fx.value = v;
			Fset(v);
			close(1);
		};
	const draw = () => {
		const m = at.slice(0, 7),
			f = Z(m + '-01'),
			s = add(m + '-01', -f.getUTCDay()),
			sel = Fget(),
			t = today();
		C.innerHTML = `<header><button data-m="-1" aria-label="Previous month">‹</button><b>${f.toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button data-m="1" aria-label="Next month">›</button></header><div class="cg">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((x) => `<span>${x}</span>`).join('')}${Array.from(
			{ length: 42 },
			(_, i) => add(s, i),
		)
			.map(
				(v) =>
					`<button data-v="${v}" class="${v.slice(0, 7) === m ? '' : 'o'}" tabindex="${v === at ? 0 : -1}" aria-selected="${v === sel}" ${v === t ? 'aria-current="date"' : ''}>${+v.slice(8)}</button>`,
			)
			.join('')}</div><footer><button data-v="${t}">Today</button><button data-v="">Clear</button></footer>`;
		C.querySelector(`.cg [data-v="${at}"]`).focus();
	};
	openCalendar = (w, x, get, set) => {
		if (!C.hidden) {
			const same = w === Fw && C.isConnected;
			close(same);
			if (same) return;
		}
		Fw = w;
		Fx = x;
		Fget = get;
		Fset = set;
		w.append(C);
		at = get() || today();
		C.hidden = false;
		FB().setAttribute('aria-expanded', true);
		draw();
	};
	for (const k of ['coll', 'date'])
		setUpDateBox(
			$('f-' + k),
			() => currentSample()[k] || '',
			(v) => setDate(k, v),
		);
	C.onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.m) {
			at = mon(at, +b.dataset.m);
			draw();
		} else choose(b.dataset.v);
	};
	C.onkeydown = (e) => {
		const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
		e.stopPropagation();
		if (n) at = add(at, n);
		else if (e.key === 'PageUp' || e.key === 'PageDown') at = mon(at, e.key === 'PageUp' ? -1 : 1);
		else {
			if (e.key === 'Escape') {
				e.preventDefault();
				close(1);
			}
			return;
		}
		e.preventDefault();
		draw();
	};
	document.addEventListener('pointerdown', (e) => {
		if (!e.target.closest('#cal,.fcal')) close();
	});
}
/* ---------- dialogs ---------- */
const dialog = $('dlg'),
	openDialog = (h, lg) => {
		dialog.innerHTML =
			h +
			(h.includes('class="dh"')
				? ''
				: '<button class="dx" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>');
		const X = dialog.querySelector('.dx');
		if (X)
			X.onclick = () => {
				const b = $('nok') || $('ez');
				b ? b.click() : leaveDialog();
			};
		dialog.onclick = dialog.onchange = null;
		dialog.className = lg ? 'lg' : '';
		const f = [...dialog.querySelectorAll('input,textarea,select')].filter((x) => !x.disabled);
		f.forEach((x) => (x.disabled = true));
		if (!dialog.open) dialog.showModal();
		f.forEach((x) => (x.disabled = false));
		if (matchMedia('(pointer:coarse)').matches) dialog.focus();
	},
	closeDialog = () => {
		backTo = null;
		dialog.close();
	},
	leaveDialog = () => {
		const b = backTo;
		if (!b) return closeDialog();
		backTo = null;
		b();
	};
let backTo = null; // where closing a pop-up goes, if it was opened from another one
dialog.addEventListener('close', () => {
	if (!dialog.open) backTo = null;
});
dialog.addEventListener('keydown', (e) => {
	if (e.key === 'Escape' && backTo && !e.defaultPrevented) {
		e.preventDefault();
		leaveDialog();
	}
});
dialog.addEventListener('cancel', (e) => {
	if (backTo) {
		e.preventDefault();
		leaveDialog();
	}
});

// ─── src/filters.js ───────────────────────────────────────────────────────────────────────────────────

// Narrowing the samples down by who logged them and when, and hiding single ones. Count, Summary, printing and CSV
// follow it. Excel and the Google Sheet always have everything.
// state.f: by lists names in lower case ('' is no name), k is which date to go by, from a to b. state.hid lists the hidden ones.

const loggerKey = (s) => (s.by || '').trim().toLowerCase(),
	isHidden = (s) => !!state.hid?.includes(s.uid),
	matchesFilter = (s) => {
		const f = state.f;
		if (!f) return true;
		if (f.by && !f.by.includes(loggerKey(s))) return false;
		const v = s[f.k] || '';
		return !(f.a || f.b) || (!!v && (!f.a || v >= f.a) && (!f.b || v <= f.b));
	};
const samplesInScope = () => shownProjects().flatMap((q) => orderedSamples(q.name)),
	isVisible = (s) => !isUsed(s) || (!isHidden(s) && (!state.f || (!!s.auto && !pebbleTotal(s)) || matchesFilter(s)));
const countList = () =>
		state.f || state.hid?.length ? samplesInScope().filter((s) => isVisible(s) || s.uid === state.cur) : samplesInScope(),
	visibleSamples = () => samplesInScope().filter((s) => isUsed(s) && isVisible(s)),
	hiddenCount = () => (state.hid?.length ? samplesInScope().filter((s) => isUsed(s) && isHidden(s)).length : 0); // the sample that is open stays in the Count list
const monthEnd = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10),
	monthLabel = (d) => new Date(d + '-01T00:00:00Z').toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
	loggerLabel = (b) => (!b ? 'No name' : state.samples.find((s) => loggerKey(s) === b)?.by.trim() || b);
const dateRangeLabel = (a, b) =>
	a && b
		? a === b
			? a
			: a.endsWith('-01-01') && b === a.slice(0, 4) + '-12-31'
				? a.slice(0, 4)
				: a.endsWith('-01') && b === monthEnd(a)
					? monthLabel(a.slice(0, 7))
					: `${a} to ${b}`
		: a
			? 'from ' + a
			: b
				? 'up to ' + b
				: '';
const filterLabel = () => {
	const f = state.f;
	if (!f) return '';
	const n = (f.by || []).map(loggerLabel),
		d = dateRangeLabel(f.a, f.b);
	return [n.length > 3 ? n.length + ' people' : n.join(', '), d && (f.k === 'coll' ? 'collected ' : 'logged ') + d]
		.filter(Boolean)
		.join(', ');
};
const hiddenLabel = (n) => `${n} sample${n === 1 ? '' : 's'} hidden`,
	filterNotice = () => {
		const n = hiddenCount();
		return (
			(state.f
				? `<div class="frw"><span>Filtered: ${escapeHtml(filterLabel())}</span><button class="b" data-cf="1">Clear filter</button></div>`
				: '') +
			(n
				? `<div class="frw hd2"><span>${hiddenLabel(n)}</span><button class="b ib" data-uh="1" aria-label="Show hidden samples" title="Show them again">${ICON_SHOW}</button></div>`
				: '')
		);
	};
const refreshAfterFilter = () => {
	if (!isVisible(currentSample())) {
		const g = visibleSamples()[0];
		if (g) state.cur = g.uid;
	}
	settleState();
	selectedIds = new Set([state.cur]);
	selectionAnchor = state.cur;
	saveState();
	showView(currentView);
};
const allSamplesLabel = () => (state.f ? 'All filtered samples' : hiddenCount() ? 'All samples that aren’t hidden' : 'All samples');
function setFilter(f) {
	state.f = f && (f.by || f.a || f.b) ? f : null;
	refreshAfterFilter();
}
function hideSamples(ids, on = true) {
	const was = state.hid || [];
	state.hid = on ? [...new Set([...was, ...ids])] : was.filter((u) => !ids.includes(u));
	if (!state.hid.length) delete state.hid;
	refreshAfterFilter();
	if (on)
		toast(
			`${ids.length === 1 ? state.samples.find((s) => s.uid === ids[0])?.no || 'The sample' : ids.length + ' samples'} hidden. The counts are kept.`,
			'Undo',
			() => {
				state.hid = was;
				refreshAfterFilter();
			},
		);
}
document.addEventListener('click', (e) => {
	if (e.target.closest?.('[data-cf]')) {
		if (dialog.open) closeDialog();
		setFilter(null);
	} else if (e.target.closest?.('[data-uh]')) {
		if (dialog.open) closeDialog();
		hideSamples(
			samplesInScope()
				.filter(isHidden)
				.map((s) => s.uid),
			false,
		);
	}
});
/* ---------- samples and setup ---------- */
const listedSamples = () => samplesInScope().filter((s) => isUsed(s) && (isVisible(s) || (isHidden(s) && matchesFilter(s)))); // hidden ones stay here, fainter, and leave everything else
/* the filter pop-up */
$('fbt').onclick = () => {
	const every = samplesInScope().filter(isUsed),
		pp = new Map(every.map((s) => [loggerKey(s), (s.by || '').trim()])),
		f = { k: every.some((s) => s.coll) ? 'coll' : 'date', ...state.f };
	for (const b of f.by || []) if (!pp.has(b)) pp.set(b, loggerLabel(b));
	let by = new Set(f.by || []);
	const box = (id, t) =>
		`<div class="dt"><label for="${id}">${t}</label><span class="cutl"><input id="${id}" class="fdt" inputmode="numeric" maxlength="10" placeholder="yyyy-mm-dd" autocomplete="off"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10.500h16M8 3.500v4M16 3.500v4"/></svg><button type="button" class="fcal" aria-label="${t}: open calendar" aria-haspopup="dialog" aria-expanded="false"></button><input type="date" class="fdp" tabindex="-1" aria-label="${t}: pick a date"></span></div>`;
	openDialog(`<h2>Filter samples</h2><div class="sg" role="group" aria-label="Which date"><button data-fk="coll">Date collected</button><button data-fk="date">Date logged</button></div><div class="fd3"><label>Month or year<select id="fq"></select></label>${box('fa', 'From')}${box('fb', 'To')}</div>
  <h3 class="fh3">Logged by</h3><div id="fpl">${[...pp]
		.sort((x, y) => (x[0] ? 0 : 1) - (y[0] ? 0 : 1) || collator.compare(x[1], y[1]))
		.map(
			([v, n]) =>
				`<label class="ck"><input type="checkbox" value="${escapeHtml(v)}" ${by.has(v) ? 'checked' : ''}><span>${escapeHtml(n || 'No name')}</span></label>`,
		)
		.join(
			'',
		)}</div><p class="dim">Tick nobody to include everyone.</p><p id="fn" role="status"></p><div class="row"><button class="b p" id="fok"></button>${state.f ? '<button class="b" data-cf="1">Clear filter</button>' : ''}</div>`);
	dialog.classList.add('fdlg');
	const quick = () => {
		const m = [...new Set(every.map((s) => (s[f.k] || '').slice(0, 7)).filter(Boolean))].sort().reverse(),
			y = [...new Set(m.map((x) => x.slice(0, 4)))],
			o = (v, n) => `<option value="${v}">${n}</option>`;
		$('fq').innerHTML =
			o('', 'Any date') +
			(m.length
				? `<optgroup label="Year">${y.map((v) => o(v, v)).join('')}</optgroup><optgroup label="Month">${m.map((v) => o(v, monthLabel(v))).join('')}</optgroup>`
				: '') +
			'<option value="*" hidden>Custom dates</option>';
	};
	const upd = () => {
		dialog.querySelectorAll('[data-fk]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.fk === f.k));
		f.by = by.size ? [...by] : undefined;
		const q =
			!f.a && !f.b
				? ''
				: [...$('fq').options]
						.map((o) => o.value)
						.find(
							(v) =>
								v && v !== '*' && f.a === (v.length < 5 ? v + '-01-01' : v + '-01') && f.b === (v.length < 5 ? v + '-12-31' : monthEnd(v)),
						);
		$('fq').value = q ?? '*';
		if ($('fa') !== document.activeElement) $('fa').value = f.a || '';
		if ($('fb') !== document.activeElement) $('fb').value = f.b || '';
		const was = state.f;
		state.f = f;
		const n = every.filter((s) => !isHidden(s) && matchesFilter(s)).length;
		state.f = was;
		const un = f.a || f.b ? every.filter((s) => !s[f.k]).length : 0,
			odd = f.a && f.b && f.a > f.b;
		$('fok').textContent = `Show ${n} sample${n === 1 ? '' : 's'}`;
		$('fok').disabled = !n;
		$('fn').textContent = odd
			? 'The From date is after the To date.'
			: un
				? `${un} ha${un === 1 ? 's' : 've'} no ${f.k === 'coll' ? 'collected' : 'logged'} date, so ${un === 1 ? 'it isn’t' : 'they aren’t'} included.`
				: '';
	};
	quick();
	upd();
	dialog.querySelectorAll('[data-fk]').forEach(
		(b) =>
			(b.onclick = () => {
				f.k = b.dataset.fk;
				quick();
				upd();
			}),
	);
	setUpDateBox(
		$('fa'),
		() => f.a || '',
		(v) => {
			f.a = v;
			upd();
		},
	);
	setUpDateBox(
		$('fb'),
		() => f.b || '',
		(v) => {
			f.b = v;
			upd();
		},
	);
	$('fq').onchange = () => {
		const v = $('fq').value;
		f.a = v && (v.length < 5 ? v + '-01-01' : v + '-01');
		f.b = v && (v.length < 5 ? v + '-12-31' : monthEnd(v));
		upd();
	};
	$('fpl').onchange = (e) => {
		e.target.checked ? by.add(e.target.value) : by.delete(e.target.value);
		upd();
	};
	$('fok').onclick = () => {
		closeDialog();
		setFilter({ ...f });
	};
};

// ─── src/coordinates.js ───────────────────────────────────────────────────────────────────────────────

// Coordinates: reading them however they were typed, and turning them into latitude and longitude for the map.

/* coordinates, kept as they were typed: x is easting or longitude, y is northing or latitude, z is the UTM zone (blank for latitude and longitude), d the datum */
const DATUMS = ['NAD83', 'WGS84', 'NAD27'],
	parseCoordinate = (v) => {
		let t = String(v ?? '')
				.trim()
				.replace(/[\s,°]|m$/gi, ''),
			g = /[WS]$/i.test(t);
		t = t.replace(/[NSEW]$/i, '').replace('−', '-');
		return t && !isNaN(t) ? (g ? '-' + t.replace('-', '') : t) : null;
	};
// 13, 13N and 13V are all zone 13 north. The letters C to M, and S, are the southern half.
const parseZone = (v) => {
	const m = String(v ?? '')
		.trim()
		.toUpperCase()
		.match(/(\d{1,2})\s*([A-Z]?)/);
	return m && +m[1] > 0 && +m[1] < 61 ? +m[1] + (/[C-MS]/.test(m[2]) ? 'S' : 'N') : '';
};
// Some exports put the zone in the datum column: 13V, NAD83 13V, WGS84 UTM Zone 13N
const splitDatum = (v) => {
	const t = String(v ?? '').trim(),
		m =
			t.match(/^(?:(.*?)[\s,/]+)??(?:utm\s*)?(?:zone\s*)?(\d{1,2})\s*([C-HJ-NP-X])$/i) ||
			t.match(/^(?:(.*?)[\s,/]+)??(?:utm\s*)?zone\s*(\d{1,2})()$/i) ||
			t.match(/^()(\d{1,2})()$/);
	return m && parseZone(m[2] + m[3]) ? [(m[1] || '').replace(/[\s,/]*\butm$/i, '').trim(), m[2] + m[3]] : [t, ''];
};
// latitude or longitude as decimal degrees, or degrees, minutes and seconds
const parseDegrees = (v) => {
	const t = String(v ?? '')
			.trim()
			.replace('−', '-'),
		p = t.match(
			/^([NSEW])?\s*(-?\d{1,3})\s*[°ºd\s:]\s*(\d{1,2}(?:\.\d+)?)\s*(?:['′’m:\s]\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:["″”s]|'')?)?)?\s*([NSEW])?$/i,
		);
	if (!p || +p[3] >= 60 || +(p[4] || 0) >= 60) return parseCoordinate(v);
	const n = Math.abs(+p[2]) + p[3] / 60 + (p[4] || 0) / 3600;
	return (p[2][0] === '-' || /[SW]/i.test(p[1] || p[5] || '') ? '-' : '') + String(+n.toFixed(6));
};
function makeCoordinates(x, y, z, d) {
	const f = z === undefined ? parseDegrees : parseCoordinate,
		a = f(x),
		b = f(y);
	if (a === null || b === null) return null;
	d = String(d || '').trim() || 'NAD83';
	if (z !== undefined) {
		const k = parseZone(z);
		return k && +a >= 1e5 && +a <= 9e5 && +b >= 0 && +b <= 1e7 ? { x: a, y: b, z: k, d } : null;
	}
	return Math.abs(b) <= 90 && Math.abs(a) <= 180 ? { x: a, y: b, z: '', d } : null;
}
const coordinatesLabel = (g) => (g ? (g.z ? `${g.x} E, ${g.y} N, zone ${g.z}, ${g.d}` : `${g.y}, ${g.x}, ${g.d}`) : '');
const coordinateSystem = (g) => (g ? (g.z ? `${g.d} UTM ${g.z}` : `${g.d} latitude/longitude`) : ''),
	fromCoordinateSystem = (x, y, t) => {
		const m = String(t || '').match(/^(.*?)\s*(?:UTM\s*(\d+\s*[NS]?)|lat.*)$/i);
		return m ? makeCoordinates(x, y, m[2], m[1]) : undefined;
	};
const lastCoordinates = (p, not, z) =>
	state.samples.filter((s) => s.geo && (!z || s.geo.z) && s !== not && s.project === p).sort((a, b) => b.u - a.u)[0]?.geo;
function openCoordinates() {
	const s = currentSample(),
		g = s.geo,
		b = g || lastCoordinates(s.project, s);
	let utm = b ? !!b.z : true;
	openDialog(`<h2>Coordinates</h2><p class="dim">${escapeHtml(s.no || 'This sample')}. To add many at once, import a list in Setup.</p><div class="sg" role="group" aria-label="Kind of coordinates"><button data-gk="1">UTM</button><button data-gk="">Latitude, longitude</button></div>
  <div class="fg" id="gu"><label>Easting (m)<input id="gx" inputmode="decimal" autocomplete="off" value="${g?.z ? escapeHtml(g.x) : ''}"></label><label>Northing (m)<input id="gy" inputmode="decimal" autocomplete="off" value="${g?.z ? escapeHtml(g.y) : ''}"></label><label>Zone<input id="gz" autocomplete="off" placeholder="For example 13V" value="${escapeHtml(b?.z || lastCoordinates(s.project, s, 1)?.z || '')}"></label></div>
  <div class="fg" id="gl"><label>Latitude<input id="ga" autocomplete="off" placeholder="For example 55.1234" value="${g && !g.z ? escapeHtml(g.y) : ''}"></label><label>Longitude<input id="go" autocomplete="off" placeholder="For example -105.1234" value="${g && !g.z ? escapeHtml(g.x) : ''}"></label></div>
  <label style="margin-top:12px">Datum<select id="gd">${[...new Set([...DATUMS, b?.d].filter(Boolean))].map((d) => `<option ${d === (b?.d || 'NAD83') ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}</select></label><p id="ge" role="status" style="color:var(--red);font-weight:600"></p>
  <div class="row"><button class="b p" id="gk">Save</button>${g ? '<button class="b" id="gr">Remove</button>' : ''}<button class="b" id="gc">Cancel</button></div>`);
	const kind = () => {
		$('gu').hidden = !utm;
		$('gl').hidden = utm;
		dialog.querySelectorAll('[data-gk]').forEach((x) => x.setAttribute('aria-pressed', !!x.dataset.gk === utm));
	};
	kind();
	dialog.querySelectorAll('[data-gk]').forEach(
		(x) =>
			(x.onclick = () => {
				utm = !!x.dataset.gk;
				$('ge').textContent = '';
				kind();
			}),
	);
	$('gc').onclick = closeDialog;
	const put = (v) => {
		const was = s.geo;
		if (v) s.geo = v;
		else delete s.geo;
		touchSample(s);
		closeDialog();
		renderSampleBar();
		toast(v ? 'Coordinates saved.' : 'Coordinates removed.', 'Undo', () => {
			if (was) s.geo = was;
			else delete s.geo;
			touchSample(s);
			renderSampleBar();
		});
	};
	if ($('gr')) $('gr').onclick = () => put(null);
	$('gk').onclick = () => {
		const v = utm
			? makeCoordinates($('gx').value, $('gy').value, $('gz').value, $('gd').value)
			: makeCoordinates($('go').value, $('ga').value, undefined, $('gd').value);
		if (v) return put(v);
		$('ge').textContent = utm
			? !parseZone($('gz').value)
				? 'Enter a zone from 1 to 60.'
				: 'Check the numbers. An easting is usually 6 digits and a northing 7.'
			: 'Check the numbers. Latitude goes from -90 to 90 and longitude from -180 to 180. West is negative.';
	};
	if (matchMedia('(pointer:fine)').matches) $(utm ? 'gx' : 'ga').focus();
}
$('geo').onclick = $('geo2').onclick = openCoordinates;
/* where a sample is, as latitude and longitude on WGS84. UTM is worked back from its zone, and NAD27 is shifted with
   Canada's average values, which is good to about 20 m. NAD83 and WGS84 are within a metre or two, so they're treated alike. */
function toLatLon(g) {
	if (!g) return null;
	const o27 = /27/.test(g.d),
		a = o27 ? 6378206.4 : 6378137,
		f = o27 ? 1 / 294.9786982 : 1 / 298.257222101,
		e2 = f * (2 - f),
		R = Math.PI / 180;
	let la, lo;
	if (g.z) {
		const k0 = 0.9996,
			x = (+g.x - 5e5) / k0,
			y = (+g.y - (/S/.test(g.z) ? 1e7 : 0)) / k0,
			ep = e2 / (1 - e2),
			e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)),
			m = y / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
		const p =
			m +
			((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * m) +
			((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * m) +
			((151 * e1 ** 3) / 96) * Math.sin(6 * m) +
			((1097 * e1 ** 4) / 512) * Math.sin(8 * m);
		const s = Math.sin(p),
			c = Math.cos(p),
			t = Math.tan(p) ** 2,
			C = ep * c * c,
			N = a / Math.sqrt(1 - e2 * s * s),
			M = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5,
			D = x / N;
		la =
			p -
			((N * Math.tan(p)) / M) *
				(D ** 2 / 2 -
					((5 + 3 * t + 10 * C - 4 * C * C - 9 * ep) * D ** 4) / 24 +
					((61 + 90 * t + 298 * C + 45 * t * t - 252 * ep - 3 * C * C) * D ** 6) / 720);
		lo =
			(parseInt(g.z) * 6 - 183) * R +
			(D - ((1 + 2 * t + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * t - 3 * C * C + 8 * ep + 24 * t * t) * D ** 5) / 120) / c;
	} else {
		la = g.y * R;
		lo = g.x * R;
	}
	if (o27) {
		const N = a / Math.sqrt(1 - e2 * Math.sin(la) ** 2),
			X = N * Math.cos(la) * Math.cos(lo) - 10,
			Y = N * Math.cos(la) * Math.sin(lo) + 158,
			Z = N * (1 - e2) * Math.sin(la) + 187,
			A = 6378137,
			E = 0.00669437999;
		const q = Math.hypot(X, Y);
		la = Math.atan2(Z, q * (1 - E));
		for (let i = 0; i < 5; i++) la = Math.atan2(Z + ((E * A) / Math.sqrt(1 - E * Math.sin(la) ** 2)) * Math.sin(la), q);
		lo = Math.atan2(Y, X);
	}
	la /= R;
	lo /= R;
	return isFinite(la) && isFinite(lo) ? [la, lo] : null;
}

// ─── src/counting.js ──────────────────────────────────────────────────────────────────────────────────

// The Count tab: the table of lithologies and shapes, adding and undoing pebbles, searching and the keyboard.

// on screen, the cell flashes; a short message is only for a change you couldn't see, and for Undo
// the fullest cell in the sample sets the top of the scale, but not until it holds 8, so the first few pebbles stay faint
const heatScale = (s) => {
	const m = Math.max(8, ...Object.values(s.c).flat());
	return (v) => (v ? Math.round(14 + (61 * (v - 1)) / (m - 1)) + '%' : '');
};
const isCellVisible = (b) => {
	if (!b || b.closest('.lr').hidden) return false;
	const y = b.getBoundingClientRect(),
		v = $('scr').getBoundingClientRect();
	return (
		y.top >= $('top').getBoundingClientRect().bottom - 2 &&
		y.bottom <= v.bottom + 2 - (wideScreen.matches && !$('trow').hidden ? $('trow').offsetHeight : 0)
	);
};
const briefToast = (m) => {
	const T = $('toast');
	if (!T.hidden && T.querySelector('button')) return;
	toast(m);
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (T.hidden = true), 2000);
};
function addPebble(lid, k, d = stepSize, un) {
	const s = currentSample(),
		a = s.c[lid] || (s.c[lid] = [0, 0, 0, 0, 0]),
		was = a[k];
	a[k] = Math.max(0, was + d);
	const real = a[k] - was;
	if (!real) return toast('That cell is already at zero.');
	if (!s.date) {
		s.date = today();
		$('f-date').value = s.date;
	}
	if (!un) {
		undoHistory.push([s.uid, lid, k, real]);
		if (undoHistory.length > 500) undoHistory.shift();
		lastLithId = lid;
	}
	touchSample(s);
	renderCells();
	const said = (un ? 'Undid ' : real < 0 ? 'Removed ' : 'Added ') + findLithology(lid).name + ', ' + SHAPE_NAMES[k].toLowerCase();
	$('last').textContent = said; // read out by screen readers
	const b = document.querySelector(`[data-c="${lid}.${k}"]`);
	if (b) {
		b.classList.add('fl');
		setTimeout(() => b.classList.remove('fl'), 350);
	}
	setTimeout(() => {
		if (un || !isCellVisible(b)) briefToast(said + '.');
	});
	navigator.vibrate?.(12);
	const T = targetOf(s);
	if (!un && !s.all && T && real > 0 && pebbleTotal(s) >= T && pebbleTotal(s) - real < T) toast(`Target of ${T} reached.`);
}
function undoLast() {
	const h = undoHistory.pop();
	if (!h) return;
	const hs = state.samples.find((s) => s.uid === h[0]);
	if (hs && state.cur !== h[0]) {
		if (!inScope(hs)) showProjects([hs.project]);
		state.cur = h[0];
		renderCount();
	}
	if (currentSample().uid === h[0]) addPebble(h[1], h[2], -h[3], true);
	renderCells();
}
function renderCount() {
	const s = currentSample();
	$('f-project').innerHTML = projectsAZ()
		.filter((q) => !q.archived || q.name === s.project)
		.map((q) => `<option>${escapeHtml(q.name)}</option>`)
		.join('');
	for (const f of ['no', 'project', 'coll', 'date', 'by', 'remarks']) $('f-' + f).value = s[f] || '';
	$('hd').innerHTML =
		`<div><button id="srt" aria-label="Sort lithologies, now ${LITH_SORT_LABELS[state.sort]}">Lithology<small>${LITH_SORT_LABELS[state.sort]}</small></button></div>` +
		SHAPE_CODES.map((h, i) => `<div title="${SHAPE_NAMES[i]}"><kbd>${i + 1}</kbd>${h}</div>`).join('') +
		'<div style="align-self:end"><span class="tl">Total</span><span class="ts">Tot.</span></div>';
	$('grid').innerHTML =
		sortedLithologies()
			.map(
				(l) =>
					`<div class="g lr" data-l="${escapeHtml(l.id)}"><button class="nm" data-n="${escapeHtml(l.id)}"></button>${SHAPE_CODES.map((_, k) => `<button data-c="${escapeHtml(l.id)}.${k}"></button>`).join('')}<div class="rt"></div></div>`,
			)
			.join('') +
		'<div id="none" hidden></div><div id="trow" class="g"><div>Total</div>' +
		SHAPE_CODES.map(() => '<div></div>').join('') +
		'<div></div></div>';
	$('last').textContent = '';
	renderCells();
	filterLithologies();
	renderBanner();
}
function renderCells() {
	const s = currentSample(),
		t = pebbleTotal(s),
		ht = heatScale(s);
	document.querySelectorAll('.lr').forEach((r) => {
		const l = findLithology(r.dataset.l),
			a = s.c[l.id] || [],
			n = s.n[l.id],
			need = l.ask && sumCounts(a) && !n;
		const m = l.name.match(/^(.*?)\s*(\(.*\))?$/);
		r.children[0].innerHTML = `${escapeHtml(m[1])}<small class="${need ? 'need' : ''}">${n ? escapeHtml(n) : need ? 'Add: ' + escapeHtml(l.ask.toLowerCase()) : `<span class="cd">${escapeHtml(l.code)} </span>${escapeHtml(m[2] || '')}`}</small>`;
		r.children[0].setAttribute('aria-label', l.name + ', description and comment');
		for (let k = 0; k < 5; k++) {
			const b = r.children[k + 1],
				v = a[k] || 0;
			b.textContent = v || '';
			b.classList.toggle('on', v > 0);
			b.style.setProperty('--h', ht(v));
			b.setAttribute('aria-label', `${l.name}, ${SHAPE_NAMES[k]}, ${v}`);
		}
		r.children[6].textContent = sumCounts(a) || '';
	});
	[...$('trow').children].forEach((d, i) => {
		if (i) d.textContent = (i < 6 ? Object.values(s.c).reduce((x, a) => x + a[i - 1], 0) : t) || '';
	});
	const T = targetOf(s),
		B = $('next');
	B.disabled = !s.all && !t;
	B.setAttribute('aria-pressed', !!s.all);
	B.textContent = s.all ? '✓ Completed' : 'Mark as completed';
	$('tot').innerHTML = t + (T ? `<small> / ${T}</small>` : '');
	$('prog').firstElementChild.style.width = (T ? Math.min(100, (t / T) * 100) : 0) + '%';
	$('undo').disabled = !undoHistory.length;
	renderSampleBar();
	const bar = (n, v, c) =>
		`<div class="bar"><span title="${escapeHtml(n)}">${c ? `<span class="lc">${escapeHtml(c)}</span>` : ''}<span class="ln">${escapeHtml(n)}</span></span><b>${v} (${Math.round((v / t) * 100)}%)</b><i style="width:${(v / t) * 100}%"></i></div>`;
	$('sum').innerHTML = t
		? '<h2>Lithology</h2><div>' +
			topLithologies(s)
				.map(([l, v]) => bar(l.name, v, l.code))
				.join('') +
			'</div><h2>Shape</h2><div>' +
			SHAPE_CODES.map((_, k) => [SHAPE_NAMES[k], Object.values(s.c).reduce((x, a) => x + a[k], 0)])
				.filter((x) => x[1])
				.map((x) => bar(...x))
				.join('') +
			'</div>'
		: '<h2>Lithology</h2><p class="dim">The breakdown builds here as you count.</p>';
}
function filterLithologies() {
	const q = $('q').value.trim().toLowerCase();
	$('qx').hidden = !$('q').value;
	searchHit = null;
	let best = 9;
	document.querySelectorAll('.lr').forEach((r) => {
		const l = findLithology(r.dataset.l),
			n = l.name.toLowerCase(),
			c = l.code.toLowerCase();
		const k = !q
			? 9
			: c === q
				? 0
				: n.startsWith(q)
					? 1
					: c.startsWith(q)
						? 2
						: n.split(/[\s/(-]+/).some((w) => w.startsWith(q))
							? 3
							: q.length > 1 && n.includes(q)
								? 4
								: 9;
		r.hidden = !!q && k === 9;
		r.classList.toggle('mt', !!q && k < 9);
		r.classList.remove('hit');
		if (k < best) {
			best = k;
			searchHit = l.id;
		}
	});
	if (searchHit) document.querySelector(`.lr[data-l="${searchHit}"]`).classList.add('hit');
	const no = $('none'),
		nf = !!q && !searchHit;
	no.hidden = !nf;
	$('trow').hidden = !!q;
	$('grid').style.minHeight = q && !wideScreen.matches ? '100vh' : '';
	if (nf) {
		no.innerHTML = `<p>No lithology matches “${escapeHtml($('q').value.trim())}”</p><div class="row"><button class="b" data-cl="1">Clear search</button><button class="b" data-ad="1">Add it as a lithology</button></div>`;
	}
}
const scrollToFirstMatch = () => {
	const y = $('lay').offsetTop;
	$('scr').scrollTop = wideScreen.matches ? Math.min($('scr').scrollTop, y) : y;
};
$('q').oninput = () => {
	filterLithologies();
	scrollToFirstMatch();
};
$('q').onfocus = () => {
	if ($('scr').scrollTop > $('lay').offsetTop) scrollToFirstMatch();
};
$('hd').onclick = (e) => {
	if (!e.target.closest('#srt')) return;
	const k = Object.keys(LITH_SORT_LABELS);
	state.sort = k[(k.indexOf(state.sort) + 1) % 3];
	saveState();
	renderCount();
};
$('qx').onclick = () => {
	$('q').value = '';
	filterLithologies();
	$('q').focus();
};
$('q').onkeydown = (e) => {
	const sd = e.shiftKey && !/^[1-5]$/.test(e.key) && /^Digit[1-5]$/.test(e.code);
	if ((sd || /^[1-5]$/.test(e.key)) && !e.ctrlKey && !e.metaKey) {
		e.preventDefault();
		const q = $('q').value.trim(),
			l = q ? searchHit : lastLithId;
		if (!l) return toast(q ? 'No lithology matches “' + q + '”.' : 'Type a lithology first.');
		addPebble(l, (sd ? e.code[5] : e.key) - 1, sd ? -stepSize : stepSize);
		$('q').value = '';
		filterLithologies();
	} else if (e.key === 'Escape') {
		$('q').value = '';
		filterLithologies();
	}
};
let focusedCell = { l: null, k: 0 }; // where the arrow keys are in the table; k is -1 on the name
function landOnCell() {
	const x = document.querySelector(`.lr[data-l="${focusedCell.l}"]`);
	if (!x) return;
	x.children[focusedCell.k + 1].focus({ preventScroll: true });
	const C = $('scr'),
		v = C.getBoundingClientRect(),
		y = x.getBoundingClientRect(),
		t = $('top').getBoundingClientRect().bottom,
		b = v.bottom - (wideScreen.matches && !$('trow').hidden ? $('trow').offsetHeight : 0);
	if (y.top < t) C.scrollTop -= t - y.top;
	else if (y.bottom > b) C.scrollTop += y.bottom - b;
}
$('grid').addEventListener('focusin', (e) => {
	const x = e.target.closest('.lr');
	if (x) focusedCell = { l: x.dataset.l, k: [...x.children].indexOf(e.target) - 1 };
});
document.addEventListener('keydown', (e) => {
	if (currentView !== 'count' || $('dlg').open) return;
	const inp = /INPUT|TEXTAREA/.test(e.target.tagName);
	if ((e.ctrlKey || e.metaKey) && e.key === 'z' && (!inp || (e.target === $('q') && !$('q').value))) {
		e.preventDefault();
		return undoLast();
	}
	if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
		e.preventDefault();
		return $('next').click();
	}
	if (/^Arrow(Up|Down)$/.test(e.key) && (e.ctrlKey || e.metaKey)) {
		e.preventDefault();
		const v = countList(),
			i = v.indexOf(currentSample()) + (e.key === 'ArrowUp' ? -1 : 1);
		if (v[i]) {
			const g = $('grid').contains(e.target);
			openSample(v[i].uid);
			if (g) landOnCell();
		}
		return;
	}
	if (e.target === $('sdl') || e.ctrlKey || e.metaKey || e.altKey) return;
	const inQ = e.target === $('q'),
		cell = $('grid').contains(e.target) && e.target.closest('.lr');
	if (cell && e.key === 'Enter') {
		e.preventDefault();
		return e.target.dataset.n
			? openLithology(e.target.dataset.n)
			: e.target.dataset.c && e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: e.shiftKey }));
	}
	if (cell && e.key === 'Escape') return e.target.blur();
	if (/^Arrow/.test(e.key) && !e.shiftKey && (!inp || (inQ && (!$('q').value || /Up|Down/.test(e.key))))) {
		e.preventDefault();
		const v = [...document.querySelectorAll('.lr')].filter((x) => !x.hidden);
		if (!v.length) return;
		let y = v.findIndex((x) => x.dataset.l === focusedCell.l);
		if (!cell) {
			if (y < 0 || (inQ && $('q').value)) focusedCell = { l: v[0].dataset.l, k: 0 };
		} else {
			if (e.key === 'ArrowUp') y = Math.max(0, y - 1);
			if (e.key === 'ArrowDown') y = Math.min(v.length - 1, y + 1);
			if (e.key === 'ArrowLeft') focusedCell.k = Math.max(-1, focusedCell.k - 1);
			if (e.key === 'ArrowRight') focusedCell.k = Math.min(4, focusedCell.k + 1);
			focusedCell.l = v[Math.max(0, y)].dataset.l;
		}
		return landOnCell();
	}
	if (!inp && !e.ctrlKey && !e.metaKey && !e.altKey && (/^[a-z1-5]$/i.test(e.key) || (e.shiftKey && /^Digit[1-5]$/.test(e.code)))) {
		$('q').focus({ preventScroll: true });
		if (!/[a-z]/i.test(e.key)) {
			e.preventDefault();
			$('q').onkeydown(e);
		}
	}
});
let gridUsedByMouse = false;
$('grid').addEventListener('pointerdown', (e) => (gridUsedByMouse = e.pointerType === 'mouse'), true);
$('grid').onclick = (e) => {
	const b = e.target.closest('button');
	if (!b) return;
	if (b.dataset.cl) {
		$('q').value = '';
		filterLithologies();
		return $('q').focus();
	}
	if (b.dataset.ad) {
		let n = $('q').value.trim();
		n = n[0].toUpperCase() + n.slice(1);
		state.lith.push({ id: 'X' + newId(), code: '', name: n, ask: '', off: false });
		lithologiesChanged();
		$('q').value = '';
		renderCount();
		$('q').value = n;
		filterLithologies();
		return toast(n + ' added to the list.');
	}
	if (b.dataset.n) {
		// with a mouse, one click selects the name and two open it, like the cells
		if (gridUsedByMouse && e.detail) {
			b.focus({ preventScroll: true });
			if (e.detail !== 2) return;
		}
		return openLithology(b.dataset.n);
	}
	const [l, k] = b.dataset.c.split('.');
	if (gridUsedByMouse && e.detail && !e.shiftKey) {
		b.focus({ preventScroll: true });
		if (e.detail % 2) return;
	}
	addPebble(l, +k, e.shiftKey ? -stepSize : stepSize);
	if (!gridUsedByMouse && e.detail) b.blur();
	if ($('q').value) {
		$('q').value = '';
		filterLithologies();
	}
};
let lastRightClick = {};
$('grid').oncontextmenu = (e) => {
	const b = e.target.closest('[data-c]');
	if (!b || !matchMedia('(pointer:fine)').matches) return;
	e.preventDefault();
	b.focus({ preventScroll: true });
	const two = lastRightClick.b === b && e.timeStamp - lastRightClick.t < 500;
	lastRightClick = two ? {} : { b, t: e.timeStamp };
	if (!two) return;
	const [l, k] = b.dataset.c.split('.');
	addPebble(l, +k, -stepSize);
};
const setStep = (n) => {
	stepSize = n;
	document.querySelectorAll('#step button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.s === n));
	$('grid').classList.toggle('rm', n < 0);
};
$('step').onclick = (e) => e.target.dataset.s && setStep(+e.target.dataset.s);
$('undo').onclick = undoLast;
$('f-project').onchange = (e) => {
	const s = currentSample(),
		was = s.project,
		v = e.target.value;
	s.project = v;
	touchSample(s);
	if (!inScope(s)) showProjects([v]);
	else renderSampleBar();
	if (isUsed(s))
		toast(`Moved to ${v}.`, 'Undo', () => {
			s.project = was;
			touchSample(s);
			if (!inScope(s)) showProjects([was]);
			else showView(currentView);
		});
};
for (const f of ['no', 'by', 'remarks'])
	$('f-' + f).oninput = (e) => {
		const s = currentSample();
		if (f === 'no') delete s.auto;
		s[f] = f === 'no' ? e.target.value.trim() : e.target.value;
		touchSample(s);
		renderSampleBar();
	};
$('f-no').onchange = () => {
	if (isDuplicate(currentSample())) toast('Another sample already uses this number.');
};
$('more').onclick = () => {
	$('meta').classList.toggle('open');
	renderSampleBar();
};

// ─── src/lithology-details.js ─────────────────────────────────────────────────────────────────────────

// The pop-up for one lithology: its description, and the comment for this sample.

const GRAIN_SIZES = ['Fine grained', 'Medium grained', 'Coarse grained'];
// Clicking outside a pop-up closes it. A comment or a project's details are kept, the same as Save or Done.
{
	const out = (e) => {
		const b = dialog.getBoundingClientRect();
		return e.target === dialog && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom);
	};
	let dn = false;
	dialog.addEventListener('pointerdown', (e) => {
		dn = out(e);
	});
	dialog.addEventListener('click', (e) => {
		if (!dn || !out(e)) return;
		dn = false;
		const b = $('nok') || $('ez');
		b ? b.click() : closeDialog();
		if ($('pjl')) closeDialog();
	});
}
function openLithology(id) {
	const l = findLithology(id),
		s = currentSample(),
		g = LITH_GUIDE[id],
		a = s.c[id] || [],
		t = sumCounts(a),
		seen = [
			...new Set(
				state.samples
					.filter((x) => x !== s)
					.map((x) => x.n[id])
					.filter(Boolean),
			),
		].slice(-6);
	const chips = (n, x) =>
		x.length
			? `<h3>${n}</h3><div class="cs">${x.map((c) => `<button class="chip" data-w="${escapeHtml(c)}" aria-pressed="false">${escapeHtml(c)}</button>`).join('')}</div>`
			: '';
	openDialog(
		`<div class="dh"><div><h2>${escapeHtml(l.name)}</h2><p class="dim">${escapeHtml(l.code)}${l.code ? ', ' : ''}${t} in this sample${
			t
				? ': ' +
					SHAPE_CODES.map((h, k) => (a[k] ? a[k] + ' ' + h : ''))
						.filter(Boolean)
						.join(', ')
				: ''
		}</p></div><button id="nc" aria-label="Close without saving" title="Close without saving"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>
  <div class="db" tabindex="-1"><h3 class="yc">Your comment for this sample</h3><label for="nt" class="dim">${l.ask ? 'Note the ' + escapeHtml(l.ask.toLowerCase()) : 'Optional'}</label><textarea id="nt" rows="2" placeholder="Type, or tap the words below">${escapeHtml(s.n[id])}</textarea>
  ${seen.length ? `<h3>Used on other samples</h3><div class="cs">${seen.map((x, i) => `<button class="chip" data-i="${i}">${escapeHtml(x)}</button>`).join('')}</div>` : ''}
  ${chips('Colour', g ? g.C.split('|') : ['White', 'Grey', 'Black', 'Pink', 'Red', 'Green', 'Brown'])}${g?.n ? '' : chips('Grain size', GRAIN_SIZES)}${g ? chips('Features', g.F.split('|')) : ''}
  <div class="gd" id="ngd"><h3>What it looks like</h3>${g ? `<p style="margin:0">${g.k}</p><dl><dt>Colour</dt><dd>${g.c}</dd><dt>Minerals</dt><dd>${g.m}</dd><dt>Telling it apart</dt><dd>${g.t}</dd></dl>` : '<p class="dim">No description for this one yet. </p>'}
  ${l.tip ? `<dl><dt>Your added tip</dt><dd>${escapeHtml(l.tip)}</dd></dl>` : ''}
  <details><summary>${l.tip ? 'Edit your tip' : 'Add your own tip'}</summary><p class="dim">Adds to this description, so it shows whenever anyone opens ${escapeHtml(l.name)}. Use the comment box above for this sample only.</p><textarea id="tip" rows="3" aria-label="Your own tip">${escapeHtml(l.tip)}</textarea></details></div></div>
  <div class="df"><button class="b p" id="nok">Save</button><button class="b" id="nx">Cancel</button></div>`,
		1,
	);
	const N = $('nt'),
		words = () =>
			N.value
				.split(',')
				.map((x) => x.trim())
				.filter(Boolean),
		same = (x, y) => x.toLowerCase() === y.toLowerCase();
	const known = [...(g ? (g.C + '|' + g.F).split('|') : []), ...GRAIN_SIZES, 'White', 'Grey', 'Black', 'Pink', 'Red', 'Green', 'Brown'],
		low = (x) => (/^[A-Z][^a-z]/.test(x) ? x : x[0].toLowerCase() + x.slice(1));
	const tidy = (w) =>
		w
			.map((x, i) => {
				const k = known.find((y) => same(y, x));
				return !k ? x : i ? low(k) : k;
			})
			.join(', ');
	const mark = () => {
		const w = words();
		dialog.querySelectorAll('[data-w]').forEach((b) =>
			b.setAttribute(
				'aria-pressed',
				w.some((x) => same(x, b.dataset.w)),
			),
		);
	};
	mark();
	N.oninput = mark;
	dialog.querySelector('.db').scrollTop = 0;
	if (matchMedia('(pointer:fine)').matches) N.focus();
	else dialog.querySelector('.db').focus();
	dialog.onclick = (e) => {
		const b = e.target.closest('.chip');
		if (!b) return;
		if (b.dataset.i) N.value = seen[b.dataset.i];
		else {
			const w = words(),
				i = w.findIndex((x) => same(x, b.dataset.w));
			if (i < 0) w.push(b.dataset.w);
			else w.splice(i, 1);
			N.value = tidy(w);
		}
		mark();
	};
	$('nx').onclick = $('nc').onclick = closeDialog;
	$('nok').onclick = () => {
		const v = N.value.trim(),
			tip = $('tip').value.trim();
		if (v !== (s.n[id] || '')) {
			if (v) s.n[id] = v;
			else delete s.n[id];
			touchSample(s);
		}
		if (tip !== (l.tip || '')) {
			l.tip = tip;
			lithologiesChanged();
		}
		renderCells();
		closeDialog();
	};
}

// ─── src/shortcuts.js ─────────────────────────────────────────────────────────────────────────────────

// The list of keyboard and mouse shortcuts.

const shortcutList = (v) => {
	const a = signKey(stepSize),
		b = signKey(-stepSize),
		pr = inClaude ? [] : [[keyCaps(MOD_KEY, 'P'), 'Print']];
	return [
		[
			'count',
			'Counting',
			[
				[keyCaps('G', 'R', 'A', ' ', '3'), a + ' by name or code, then shape'],
				[keyCaps('3'), a + ' to the same lithology again'],
				[keyCaps('Shift', '3'), b + ' instead'],
				[keyCaps('Enter'), a + ' to the selected cell'],
				[keyCaps('Shift', 'Enter'), b + ' to the selected cell'],
				[keyCaps(MOD_KEY, 'Z'), 'Undo'],
			],
		],
		[
			'count',
			'Mouse',
			[
				['Double-click', a + ' to a cell'],
				['Double right-click', b + ' to a cell'],
				['Double-click a name', 'Its description and comment'],
				['Drag a side line', 'Resize that side. Double-click resets it'],
				[keyCaps('Shift') + ' click', b + ' to a cell'],
			],
		],
		[
			'count',
			'Moving around',
			[
				[keyCaps('←', '↑', '↓', '→'), 'Move around the table'],
				[keyCaps(MOD_KEY, '↑', ' ', MOD_KEY, '↓').replace('</kbd> <', '</kbd>' + KEYS_OR + '<'), 'Change sample'],
				[keyCaps(MOD_KEY, 'Enter'), 'Mark as completed, or undo that'],
				[keyCaps('Esc'), 'Leave the table, or clear the search'],
			],
		],
		[
			'count',
			'Sample list',
			[
				[keyCaps('Shift') + KEYS_OR + keyCaps(MOD_KEY) + ' click', 'Pick several samples'],
				[keyCaps(MOD_KEY, 'A'), 'Pick them all'],
				[keyCaps('Delete'), 'Delete the ones picked'],
			],
		],
		[
			'setup',
			v ? 'Lithology order' : 'Lithology order, in Setup',
			[
				['Drag a handle', 'Move that lithology, or all the picked ones'],
				[keyCaps(MOD_KEY) + ' click', 'Pick several. They drop in the order you picked them'],
				[keyCaps('Shift') + ' click', 'Pick everything in between'],
				[keyCaps('↑') + KEYS_OR + keyCaps('↓'), 'Move it with the keyboard, from its handle'],
				[keyCaps('Space'), 'Pick it with the keyboard, from its handle'],
				[keyCaps('Esc'), 'Let go of the picked ones, or cancel a drag'],
			],
		],
		[
			'samples',
			v ? 'Sample order' : 'Sample order, in Samples',
			[
				['Drag a handle', 'Move that sample, or all the picked ones'],
				[keyCaps(MOD_KEY) + ' click', 'Pick several. They drop in the order you picked them'],
				[keyCaps('Shift') + ' click', 'Pick everything in between'],
				[keyCaps('↑') + KEYS_OR + keyCaps('↓'), 'Move it with the keyboard, from its handle'],
				[keyCaps('Space'), 'Pick it with the keyboard, from its handle'],
				[keyCaps('Esc'), 'Let go of the picked ones, or cancel a drag'],
			],
		],
		[
			'',
			v ? 'On every tab' : 'Everywhere',
			[['Drop a file', 'Import samples from it'], ...pr, [keyCaps('?'), 'Show shortcuts for the tab you’re on']],
		],
	]
		.filter((x) => !v || !x[0] || x[0] === v)
		.map(
			([, t, x]) => `<div class="ks1"><h4>${t}</h4><dl class="kb">${x.map((y) => `<dt>${y[0]}</dt><dd>${y[1]}</dd>`).join('')}</dl></div>`,
		)
		.join('');
};
const VIEW_NAMES = { count: 'Count', samples: 'Samples', summary: 'Summary', setup: 'Setup' };
const openShortcuts = () => {
	openDialog(
		`<div class="dh"><div><h2>Shortcuts</h2><p class="dim" style="margin:0">${VIEW_NAMES[currentView]}</p></div><button id="kx" aria-label="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="db kbs ${currentView === 'count' ? '' : 'one'}" tabindex="-1">${shortcutList(currentView)}</div><div class="df"><button class="b" id="kg">View all shortcuts</button><button class="b p" id="kc">Done</button></div>`,
		1,
	);
	dialog.classList.toggle('wd', currentView === 'count');
	dialog.querySelector('.db').focus();
	$('kx').onclick = $('kc').onclick = closeDialog;
	$('kg').onclick = () => openGuide('keys');
};
document.addEventListener(
	'keydown',
	(e) => {
		if (e.key !== '?' || dialog.open || (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !(e.target === $('q') && !$('q').value))) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		openShortcuts();
	},
	true,
);
document.querySelectorAll('.ksb').forEach((b) => (b.onclick = openShortcuts));

// ─── src/sample-bar.js ────────────────────────────────────────────────────────────────────────────────

// Getting from sample to sample: the list on the left on a computer, and the sample menu on a phone.

const sampleRow = (s, before, many, on) => {
	const t = pebbleTotal(s),
		T = targetOf(s);
	return `${many && s.project !== before?.project ? `<div class="sph">${escapeHtml(s.project)}</div>` : ''}<button class="sr" data-u="${escapeHtml(s.uid)}" ${s.uid === state.cur ? 'aria-current="true"' : ''} tabindex="-1" aria-selected="${on}" title="${escapeHtml(s.no)}"><span><bdi dir="ltr">${escapeHtml(s.no || 'No sample number')}</bdi></span><span>${t}${T ? ' / ' + T : ''}</span>${T ? `<i style="--p:${Math.min(100, (t / T) * 100)}%"></i>` : ''}</button>`;
};
const sampleCountLabel = () => {
	const n = samplesInScope().filter(isUsed).length;
	return state.f || hiddenCount() ? `${visibleSamples().length} of ${n}` : n || '';
};
// the button says just New when the whole label doesn't fit
const fitNewSampleButton = () => {
	const x = $('sdh'),
		n = $('sdn');
	x.classList.remove('tite');
	x.classList.toggle('tite', x.scrollWidth > x.clientWidth || n.scrollWidth > n.clientWidth);
};
new ResizeObserver(fitNewSampleButton).observe($('side'));
function renderSidebar() {
	if (!wideScreen.matches) return;
	const q = $('sdq').value.trim().toLowerCase(),
		all = countList(),
		many = shownProjects().length > 1,
		a = all.filter((s) => s.no.toLowerCase().includes(q));
	$('sdn').textContent = sampleCountLabel();
	$('sdf').innerHTML = filterNotice();
	selectedIds = new Set(a.filter((s) => selectedIds.has(s.uid)).map((s) => s.uid));
	if (selectedIds.size < 2) selectedIds = new Set([state.cur]);
	$('sdb').classList.toggle('on', selectedIds.size > 1);
	if (selectedIds.size > 1) $('sdb').firstElementChild.textContent = selectedIds.size + ' selected';
	$('sdl').innerHTML =
		a.map((s, i) => sampleRow(s, a[i - 1], many, selectedIds.has(s.uid))).join('') ||
		'<p class="dim" style="padding:0 16px">No sample matches.</p>';
	$('sda').disabled = hasBlankSample();
	fitNewSampleButton();
}
// drag the line beside either side panel; the widths stay on this device
{
	const R = document.documentElement,
		W = (() => {
			try {
				return JSON.parse(localStorage.getItem('pebble-widths')) || {};
			} catch {
				return {};
			}
		})();
	const G = { gL: ['lw', $('side'), 215, () => innerWidth * 0.32, 1], gR: ['rw', $('rp'), 244, () => innerWidth * 0.38, -1] };
	for (const [id, [k, el, lo, hi, dir]] of Object.entries(G)) {
		const g = $(id),
			set = (v) => {
				if (v == null) {
					delete W[k];
					R.style.removeProperty('--' + k);
				} else {
					W[k] = Math.round(Math.max(lo, Math.min(hi(), v)));
					R.style.setProperty('--' + k, W[k] + 'px');
				}
			},
			keep = () => {
				try {
					localStorage.setItem('pebble-widths', JSON.stringify(W));
				} catch {}
				g.setAttribute('aria-valuenow', Math.round(el.getBoundingClientRect().width));
				if (state) renderSampleBar();
			};
		if (W[k] >= lo) R.style.setProperty('--' + k, W[k] + 'px');
		let d = null;
		g.addEventListener('pointerdown', (e) => {
			if (e.button) return;
			e.preventDefault();
			d = { x: e.clientX, w: el.getBoundingClientRect().width };
			g.setPointerCapture(e.pointerId);
			g.classList.add('on');
			document.body.classList.add('rsz');
		});
		g.addEventListener('pointermove', (e) => {
			if (d && e.clientX !== d.x) set(d.w + (e.clientX - d.x) * dir);
		});
		const end = () => {
			if (!d) return;
			d = null;
			g.classList.remove('on');
			document.body.classList.remove('rsz');
			keep();
		};
		g.addEventListener('pointerup', end);
		g.addEventListener('pointercancel', end);
		g.addEventListener('dblclick', () => {
			set(null);
			keep();
		});
		g.addEventListener('keydown', (e) => {
			const n = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
			if (n) {
				e.preventDefault();
				e.stopPropagation();
				set(el.getBoundingClientRect().width + n * dir);
				keep();
			} else if (e.key === 'Home') {
				e.preventDefault();
				set(null);
				keep();
			}
		});
	}
}
$('sdq').oninput = renderSidebar;
$('sda').onclick = () => startSample();
let selectedIds = new Set(),
	selectionAnchor = null;
const listedIds = () => [...document.querySelectorAll('.sr')].map((x) => x.dataset.u);
const idsBetween = (a, b) => {
	const u = listedIds(),
		i = u.indexOf(a),
		j = u.indexOf(b);
	return i < 0 ? [b] : u.slice(Math.min(i, j), Math.max(i, j) + 1);
};
$('sdl').onclick = (e) => {
	const b = e.target.closest('.sr');
	if (!b) return;
	const u = b.dataset.u;
	if (e.shiftKey) selectedIds = new Set(idsBetween(selectionAnchor || state.cur, u));
	else if (e.ctrlKey || e.metaKey) {
		if (!selectedIds.size) selectedIds.add(state.cur);
		selectedIds.has(u) ? selectedIds.delete(u) : selectedIds.add(u);
		selectionAnchor = u;
	} else {
		selectedIds = new Set([u]);
		selectionAnchor = u;
		openSample(u);
	}
	renderSidebar();
	$('sdl').focus({ preventScroll: true });
};
let selectionEnd = null;
$('sdl').onkeydown = (e) => {
	const c = e.ctrlKey || e.metaKey;
	if (e.key === 'Delete' || e.key === 'Backspace') {
		e.preventDefault();
		return askDeleteSamples(state.samples.filter((s) => (selectedIds.size ? selectedIds.has(s.uid) : s.uid === state.cur)));
	}
	if (c && e.key.toLowerCase() === 'a') {
		e.preventDefault();
		selectedIds = new Set(listedIds());
		return renderSidebar();
	}
	if (e.key === 'Escape') {
		selectedIds = new Set([state.cur]);
		selectionAnchor = state.cur;
		return renderSidebar();
	}
	if (/^Arrow(Up|Down)$/.test(e.key)) {
		e.preventDefault();
		e.stopPropagation();
		const u = listedIds(),
			d = e.key === 'ArrowUp' ? -1 : 1,
			from = e.shiftKey && selectionEnd && selectedIds.size > 1 ? selectionEnd : state.cur,
			n = u[u.indexOf(from) + d];
		if (!n) return;
		if (e.shiftKey) {
			selectionEnd = n;
			selectedIds = new Set(idsBetween(selectionAnchor || state.cur, n));
			renderSidebar();
			document.querySelector(`.sr[data-u="${n}"]`).scrollIntoView({ block: 'nearest' });
		} else {
			selectionEnd = null;
			selectedIds = new Set([n]);
			selectionAnchor = n;
			openSample(n);
		}
		$('sdl').focus({ preventScroll: true });
	}
};
$('sdd').onclick = () => askDeleteSamples(state.samples.filter((s) => selectedIds.has(s.uid)));
const placePanels = () => {
	const hd = document.querySelector('header'),
		C = $('scr');
	if (wideScreen.matches) C.before(hd);
	else C.prepend(hd);
	(sidePanelScreen.matches ? $('rpt') : document.querySelector('#lay>section')).append($('end'));
	if (state) renderSampleBar();
};
sidePanelScreen.onchange = placePanels;
wideScreen.onchange = placePanels;
// a long sample number shows its end, not its start, until you tap it
const fitSampleNumber = () => {
	const e = $('f-no');
	$('nov').firstElementChild.textContent = e.value;
	e.parentNode.classList.toggle('long', e.scrollWidth > e.clientWidth + 1);
};
addEventListener('resize', fitSampleNumber);
$('f-no').addEventListener('blur', fitSampleNumber);
$('sdel').onclick = () => askDeleteSamples([currentSample()]);
function renderSampleBar() {
	$('sdel').disabled = !isUsed(currentSample());
	renderSidebar();
	const s = currentSample();
	$('pjn').textContent = scopeName();
	$('mrt').textContent = [s.by, s.date || s.coll].filter(Boolean).join(', ') || 'Add';
	$('geo2').textContent = s.geo ? coordinatesLabel(s.geo) : 'Add coordinates';
	$('geo').classList.toggle('has', !!s.geo);
	$('geo').title = s.geo ? 'Coordinates: ' + coordinatesLabel(s.geo) : 'Add coordinates';
	$('geo').setAttribute('aria-label', $('geo').title);
	$('more').setAttribute('aria-expanded', $('meta').classList.contains('open'));
	fitSampleNumber();
}
function openSample(id) {
	state.cur = id;
	state.at[currentSample().project] = id;
	saveState();
	setStep(1);
	lastLithId = null;
	$('q').value = '';
	renderCount();
	document.querySelector('.sr[aria-current]')?.scrollIntoView({ block: 'nearest' });
	if (state.ch > (state.sa || 0) || (linkedFile && filePermitted && hasUnsavedChanges())) queueSave();
}
// The sample menu. It opens with the current sample at the top, and its arrows go up and down the list
$('pick').onclick = () => {
	const V = countList(),
		many = shownProjects().length > 1;
	openDialog(
		`<div class="dh"><h2>Samples</h2><span class="dim">${sampleCountLabel()}</span><button id="px" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div id="pf">${filterNotice()}<input id="pq" placeholder="Find a sample" aria-label="Find a sample" autocomplete="off" spellcheck="false"></div><div id="pl"></div><div id="pnf"><button class="b ib" id="pu" aria-label="Previous sample" title="Previous sample"><svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4.500M5.500 11L12 4.500 18.500 11" stroke-linecap="round"/></svg></button><button class="b ib" id="pd" aria-label="Next sample" title="Next sample"><svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15.500M5.500 13l6.500 6.500 6.500-6.500" stroke-linecap="round"/></svg></button><button class="b p" id="pn" ${hasBlankSample() ? 'disabled' : ''}>New sample</button></div>`,
		1,
	);
	dialog.classList.add('spk');
	let listed;
	const draw = () => {
		const q = $('pq').value.trim().toLowerCase(),
			i = (listed = V.filter((s) => s.no.toLowerCase().includes(q))).indexOf(currentSample());
		$('pu').disabled = i === 0 || !listed.length;
		$('pd').disabled = i === listed.length - 1;
		$('pl').innerHTML =
			listed.map((s, i, a) => sampleRow(s, a[i - 1], many, s.uid === state.cur)).join('') ||
			'<p class="dim" style="padding:0 16px">No sample matches.</p>';
	};
	draw();
	const showCurrent = (block) => {
		const row = $('pl').querySelector('[aria-current]'),
			heading = row?.previousElementSibling; // its project's name, when it's the first one under it
		row?.scrollIntoView({ block });
		if (heading?.matches('.sph')) heading.scrollIntoView({ block });
	};
	showCurrent('start');
	// if a search has left the current sample out of the list, either arrow goes to the first one in it
	const step = (d) => {
		openSample(listed[Math.max(0, listed.indexOf(currentSample()) + d)].uid);
		const at = $('pl').scrollTop;
		draw();
		$('pl').scrollTop = at;
		showCurrent('nearest');
	};
	$('pu').onclick = () => step(-1);
	$('pd').onclick = () => step(1);
	$('pq').oninput = draw;
	$('px').onclick = closeDialog;
	$('pl').onclick = (e) => {
		const b = e.target.closest('.sr');
		if (b) {
			closeDialog();
			openSample(b.dataset.u);
		}
	};
	$('pn').onclick = () => {
		closeDialog();
		checkThenLeave(startSample);
	};
};

// ─── src/sample-flow.js ───────────────────────────────────────────────────────────────────────────────

// Starting, checking, completing and numbering samples.

function nextSampleNumber() {
	const pre = currentProject().prefix || '',
		pool = samplesInProject(state.cp);
	let no;
	if (pre) {
		const m = pool
			.map((s) => s.no.match(new RegExp('^' + escapeRegExp(pre) + '(\\d+)$', 'i')))
			.filter(Boolean)
			.sort((a, b) => b[1] - a[1])[0];
		no = m ? nextNumber(m[0]) : pre + '001';
	} else no = nextNumber((currentSample().project === state.cp ? currentSample() : pool.filter((s) => s.no).at(-1))?.no || '');
	while (no && pool.some((s) => s.no.toLowerCase() === no.toLowerCase())) no = nextNumber(no);
	return no;
}
function startSample() {
	const p = currentSample(),
		no = nextSampleNumber();
	if (state.f && !matchesFilter({ by: currentProject().by || p.by, date: today(), coll: '' })) {
		state.f = null;
		toast('Filter cleared, because the new sample doesn’t match it.');
	}
	const e = state.samples.find((s) => !isUsed(s)),
		s = e || newSample();
	Object.assign(s, { no, project: state.cp, by: currentProject().by || p.by, auto: 1 });
	state.samples = state.samples.filter((x) => x !== s);
	state.samples.push(s);
	state.cur = s.uid;
	touchSample(s);
	setStep(1);
	lastLithId = null;
	showView('count');
	$('scr').scrollTop = 0;
	saveNow();
}
// A completed sample's own count is its full number. Nothing else moves: the arrows, the list and New go to another sample.
const sampleProblems = (s) => {
	const w = [];
	if (!s.no) w.push('No sample number');
	if (isDuplicate(s)) w.push('Another sample has the same number');
	if (!pebbleTotal(s)) w.push('No pebbles counted');
	missingNotes(s).forEach((l) => w.push(`${l.name}: ${l.ask.toLowerCase()} not noted`));
	return w;
};
const completeSample = (s, then) => {
	const t = pebbleTotal(s);
	setCompleted(s, 1);
	then();
	toast(`${s.no || 'This sample'} is completed, with ${t} pebble${t === 1 ? '' : 's'}.`, 'Undo', () => {
		setCompleted(s, 0);
		if (!inScope(s)) showProjects([s.project]);
		state.cur = s.uid;
		showView('count');
	});
};
const checkThenLeave = (done) => {
	const s = currentSample(),
		t = pebbleTotal(s),
		T = targetOf(s),
		w = sampleProblems(s);
	if (!w.length && !isShort(s)) return done();
	if (!w.length) {
		openDialog(
			`<h2>Is that every pebble?</h2><p>${escapeHtml(s.no || 'This sample')} has ${t} of ${T}.</p><div class="row"><button class="b p" id="gy">Yes, mark as completed</button><button class="b" id="ga">No, finish it later</button></div>`,
		);
		$('gy').onclick = () => {
			closeDialog();
			completeSample(s, done);
		};
		$('ga').onclick = () => {
			closeDialog();
			done();
		};
		return;
	}
	if (isShort(s)) w.push(`${t} of ${T} pebbles counted`);
	openDialog(
		`<h2>Before you move on</h2><ul>${w.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Continue anyway</button></div>`,
	);
	$('gb').onclick = closeDialog;
	$('ga').onclick = () => {
		closeDialog();
		done();
	};
};
$('next').onclick = () => {
	const s = currentSample();
	if (s.all) {
		setCompleted(s, 0);
		renderCells();
		return toast('No longer marked as completed.');
	}
	if (!pebbleTotal(s)) return;
	const w = sampleProblems(s);
	if (!w.length) return completeSample(s, renderCells);
	openDialog(
		`<h2>Before you mark it completed</h2><ul>${w.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Mark as completed anyway</button></div>`,
	);
	$('gb').onclick = closeDialog;
	$('ga').onclick = () => {
		closeDialog();
		completeSample(s, renderCells);
	};
};

// ─── src/samples.js ───────────────────────────────────────────────────────────────────────────────────

// The Samples tab, deleting samples, and the made-up examples.

function renderSamples() {
	const every = samplesInScope().filter(isUsed),
		a = listedSamples(),
		many = shownProjects().length > 1,
		k = [...new Set(shownProjects().map((q) => q.sort || 'added'))],
		k1 = k.length > 1 ? '' : k[0];
	const by = (n, up, dn, c = '') =>
			`<span class="${c}"><button data-st="${k1 === up ? dn : up}" title="${SORT_LABELS[k1 === up ? dn : up]}">${n}<i aria-hidden="true">${k1 === up ? '↑' : k1 === dn ? '↓' : ''}</i></button></span>`,
		hd = (n, c = '') => `<span class="${c}">${n}</span>`,
		tap = matchMedia('(pointer:coarse)').matches;
	$('slist').innerHTML = a.length
		? `<div class="smh"><span></span>${by('Sample', 'no', 'za')}${by('Collected', 'co', 'cn', 'to')}${by('Logged', 'old', 'new', 'to')}${hd('Pebbles', 'pn')}${hd('Most common', 'tp')}<span class="ac"></span></div>` +
			a
				.map((s) => {
					const t = pebbleTotal(s),
						w = [many ? s.project : '', s.by].filter(Boolean).join(', '),
						d = s.coll || s.date,
						h = isHidden(s),
						nm = escapeHtml(s.no || 'this sample');
					return `<div class="sm ${h ? 'hdn' : ''}" data-u="${escapeHtml(s.uid)}" title="${tap ? '' : 'Double-click to open'}">${dragHandle(s.no || 'this sample')}<div><b class="sno" tabindex="0" role="link" aria-label="Open ${nm}">${escapeHtml(s.no || 'No number')}</b><div class="dim so">${escapeHtml(w)}${w && d ? '<span class="sd">,&nbsp;</span>' : ''}${d ? `<span class="sd">${escapeHtml(d)}</span>` : ''}</div>${isDuplicate(s) ? '<b class="du">Duplicate number</b>' : ''}</div><div class="to">${escapeHtml(s.coll)}</div><div class="to">${escapeHtml(s.date)}</div><div class="big n">${t}${isShort(s) ? `<small> / ${targetOf(s)}</small>` : ''}</div><div class="tp">${
						topLithologies(s)
							.slice(0, 3)
							.map(([l, v]) => escapeHtml(l.name) + ' ' + Math.round((v / t) * 100) + '%')
							.join(', ') || '<span class="dim">Not started</span>'
					}</div><div class="row ac"><button class="b ib" data-h="${escapeHtml(s.uid)}" aria-label="${h ? 'Show' : 'Hide'} ${nm}" title="${h ? 'Show again' : 'Hide from the lists'}">${h ? ICON_SHOW : ICON_HIDE}</button><button class="b ib" data-d="${escapeHtml(s.uid)}" aria-label="Delete ${nm}" title="Delete">${ICON_TRASH}</button></div></div>`;
				})
				.join('')
		: every.length
			? '<p>No samples match this filter.</p>'
			: `<p>Samples you count are listed here. To see a finished workbook first, load 15 made-up samples.</p><button class="b" data-ex="1">Load example samples</button>`;
	$('srow').hidden = every.length < 2 && !state.f;
	$('ssel').innerHTML =
		(k.length > 1 ? '<option value="">Different in each project</option>' : '') +
		Object.entries(SORT_LABELS)
			.map(([v, n]) => `<option value="${v}">${n}</option>`)
			.join('');
	$('ssel').value = k.length > 1 ? '' : k[0];
	$('fbt').classList.toggle('fon', !!state.f);
	$('fs').innerHTML = state.f
		? `<span>${escapeHtml(filterLabel())}: ${a.length} of ${every.length}</span><button class="b" data-cf="1">Clear filter</button>`
		: '';
	markSampleRows();
}
const openFromList = (u) => {
	state.cur = u;
	saveState();
	showView('count');
	$('scr').scrollTop = 0;
};
$('slist').ondblclick = (e) => {
	const x = e.target.closest('.sm[data-u]');
	if (x && !e.target.closest('button')) openFromList(x.dataset.u);
};
$('slist').onkeydown = (e) => {
	if (e.key === 'Enter' && e.target.classList.contains('sno')) {
		e.preventDefault();
		openFromList(e.target.closest('.sm').dataset.u);
	}
};
$('ssel').onchange = (e) => setSampleSort(e.target.value);
function setSampleSort(v) {
	if (!v) return;
	const seen = samplesInScope().filter(isUsed);
	shownProjects().forEach((q) => {
		if ((q.sort || 'added') === v) return;
		if (v === 'mine' && !q.order?.length) q.order = seen.filter((s) => s.project === q.name).map((s) => s.uid);
		q.sort = v;
		touchProject(q);
	});
	renderSamples();
	renderSampleBar();
}
$('slist').onclick = (e) => {
	const b = e.target.closest('button');
	if (!b) {
		const x = e.target.closest('.sm[data-u]');
		if (x && matchMedia('(pointer:coarse)').matches) openFromList(x.dataset.u);
		return;
	}
	if (b.dataset.st) {
		const v = b.dataset.st;
		setSampleSort(v);
		return $('slist')
			.querySelector(`[data-st=${{ no: 'za', za: 'no', old: 'new', new: 'old', co: 'cn', cn: 'co' }[v]}]`)
			?.focus();
	}
	if (b.classList.contains('hd')) return;
	if (b.dataset.ex) return loadExamples();
	if (b.dataset.h) {
		const u = b.dataset.h;
		hideSamples([u], !isHidden({ uid: u }));
		return $('slist').querySelector(`[data-h="${u}"]`)?.focus();
	}
	if (b.dataset.d) askDeleteSamples([state.samples.find((x) => x.uid === b.dataset.d)]);
};
// asks, deletes one or many, then offers Undo
function askDeleteSamples(a) {
	if (!a.length) return;
	const n = a.reduce((x, s) => x + pebbleTotal(s), 0),
		many = a.length > 1,
		c = state.cur,
		was = [...state.samples],
		who = many ? a.length + ' samples' : a[0].no || 'this sample';
	openDialog(
		`<h2>Delete ${escapeHtml(who)}?</h2><p>${n ? `${many ? 'Their' : 'Its'} ${n} pebble${n > 1 ? 's' : ''} will be removed` : `${many ? 'They have' : 'It has'} no pebbles yet. ${many ? 'They' : 'It'} will be removed`}${state.sh ? ' from every device that shares the sheet' : ''}.</p><div class="row"><button class="b r" id="dy">Delete</button><button class="b" id="dn">Keep ${many ? 'them' : 'it'}</button></div>`,
	);
	$('dn').onclick = closeDialog;
	$('dy').focus();
	$('dy').onclick = () => {
		closeDialog();
		deleteSamples(a);
		selectedIds = new Set([state.cur]);
		selectionAnchor = state.cur;
		showView(currentView);
		toast(`Deleted ${many ? who : a[0].no || 'sample'}${n ? ` (${n} pebbles)` : ''}.`, 'Undo', () => {
			a.forEach((s) => {
				s.u = Math.max(Date.now(), (state.del[s.uid] || 0) + 1);
				delete state.del[s.uid];
			});
			const now = state.samples.filter((s) => !was.includes(s) && isUsed(s));
			state.samples = [...was.filter((s) => a.includes(s) || state.samples.includes(s)), ...now];
			state.cur = c;
			settleState();
			state.ch = Date.now();
			saveState();
			renderStatus();
			queueSave();
			showView(currentView);
		});
	};
}
function deleteSamples(a) {
	const v = countList(),
		at = v.indexOf(currentSample());
	if (a.includes(v[at])) {
		const n = [...v.slice(at + 1), ...v.slice(0, at).reverse()].find((s) => !a.includes(s));
		if (n) state.cur = n.uid;
	} // the next one down opens, or the one above
	state.samples = state.samples.filter((s) => !a.includes(s));
	a.forEach((s) => (state.del[s.uid] = Math.max(Date.now(), s.u + 1)));
	settleState();
	undoHistory = undoHistory.filter((h) => state.samples.some((s) => s.uid === h[0]));
	state.ch = Date.now();
	saveState();
	renderStatus();
	queueSave();
	renderBanner();
}
$('add').onclick = startSample;
const EXAMPLE_PROJECT = 'Example project';
function loadExamples() {
	state.back = state.cp;
	delete state.exd;
	if (!findProject(EXAMPLE_PROJECT)) state.projects.push(newProjectRecord(EXAMPLE_PROJECT, { u: Date.now() }));
	delete state.del['p:' + EXAMPLE_PROJECT.toLowerCase()];
	let r = 7;
	const R = () => (r = (r * 16807) % 2147483647) / 2147483647,
		N = [100, 64, 100, 81, 47, 100, 38, 72, 100, 55, 26, 100, 90, 61, 33];
	for (let i = 14; i >= 0; i--) {
		const d = (i % 5) / 4,
			line = Math.floor(i / 5),
			day = new Date(today() + 'T00:00:00Z');
		day.setUTCDate(day.getUTCDate() - 2 + line);
		const out = new Date(day);
		out.setUTCDate(out.getUTCDate() - 40);
		const s = newSample({
			no: 'EXAMPLE-' + String(i + 1).padStart(2, '0'),
			project: EXAMPLE_PROJECT,
			by: ['Alex', 'Sam', 'Jo'][line],
			coll: out.toISOString().slice(0, 10),
			date: day.toISOString().slice(0, 10),
			u: Date.now(),
			geo: {
				x: (-104.62 - d * 0.3 - line * 0.07 + (R() - 0.5) * 0.03).toFixed(5),
				y: (55.36 - d * 0.2 + line * 0.05 + (R() - 0.5) * 0.015).toFixed(5),
				z: '',
				d: 'NAD83',
			},
		});
		const mix = [
				['L21', 44 * (1 - d) ** 1.6 + 2],
				['L25', line === 2 ? 20 * (1 - d) ** 2 : 0],
				['L8', 14 + 24 * d],
				['L9', 8 + 8 * d],
				['L18', 12],
				['L17', 9],
				['L16', 8],
				['L12', 7],
				['L1', 5],
				['L20', 3],
				['L3', i % 4 ? 0 : 2],
			],
			W = mix.reduce((x, m) => x + m[1], 0);
		for (let p = 0; p < N[i]; p++) {
			let x = R() * W,
				l;
			for (const [a, w] of mix) {
				l = a;
				if ((x -= w) < 0) break;
			}
			(s.c[l] ||= [0, 0, 0, 0, 0])[Math.min(4, Math.floor(R() * (1.7 + 1.2 * d) + R() * (1.9 + 1.3 * d)))]++;
		}
		if (N[i] < 100 && i !== 14) s.all = 1;
		if (s.c.L21 && i !== 3) s.n.L21 = ['Pink, medium grained', 'Purple, fine grained', 'White, coarse grained'][i % 3];
		if (s.c.L3) s.n.L3 = 'Limestone';
		state.samples.unshift(s);
	}
	state.ch = Date.now();
	saveState();
	renderStatus();
	queueSave();
	showProjects([EXAMPLE_PROJECT], 'samples');
	renderBanner();
}
const exampleSamples = () => state.samples.filter((s) => /^EXAMPLE-\d/.test(s.no));
function renderBanner() {
	const ex = state.exd ? [] : exampleSamples(),
		b = $('ban');
	b.hidden = !ex.length;
	b.innerHTML = ex.length
		? '<div class="w row"><p>Example samples are for demonstration purposes.</p><button class="b" id="bx">Remove examples</button><button class="b" id="bz">Dismiss</button></div>'
		: '';
	if (ex.length)
		$('bz').onclick = () => {
			state.exd = 1;
			saveState();
			renderBanner();
		};
	if (ex.length)
		$('bx').onclick = () => {
			deleteSamples(exampleSamples());
			if (findProject(EXAMPLE_PROJECT) && !samplesInProject(EXAMPLE_PROJECT).some(isUsed)) {
				state.projects = state.projects.filter((q) => q.name !== EXAMPLE_PROJECT);
				state.del['p:' + EXAMPLE_PROJECT.toLowerCase()] = Date.now();
				if (state.cp === EXAMPLE_PROJECT) state.cp = findProject(state.back)?.name || state.projects[0]?.name || DEFAULT_PROJECT;
				showProjects([getProject(state.cp).name]);
			} else showView(currentView);
		};
}

// ─── src/import.js ────────────────────────────────────────────────────────────────────────────────────

// Adding samples from pasted text, a range, or an Excel, CSV or text file.

const expandRange = (t) =>
	t
		.split(/\r?\n/)
		.flatMap((x) => (/\t|,|;/.test(x) ? x.split(/[\t,;]/) : [x]))
		.map((x) => x.trim().replace(/^"|"$/g, '').trim())
		.filter(Boolean)
		.flatMap((x) => {
			const m = x.match(/^(.*?)(\d+)\s*(?:to|-{2}|\.{2,}|–|—)\s*(.*?)(\d+)$/i);
			if (!m || (m[3] && m[3].toLowerCase() !== m[1].toLowerCase()) || +m[4] < +m[2] || m[4] - m[2] > 2000) return [x];
			return Array.from({ length: m[4] - m[2] + 1 }, (_, i) => m[1] + String(+m[2] + i).padStart(m[2].length, '0'));
		});
/* What each column of an imported table means, by its heading */
const IMPORT_COLUMNS = [
	['no', 'Sample number', /^(?!.*(date|collected|sampled)).*(sample|station|site)|^(no\.?|number|id|name)$/i],
	['x', 'Easting', /east|^(utm)?[ _]?x$|^utm[ _]?e$/i],
	['y', 'Northing', /north|^(utm)?[ _]?y$|^utm[ _]?n$/i],
	['z', 'Zone', /zone/i],
	['lat', 'Latitude', /^lat/i],
	['lon', 'Longitude', /^(lon|lng)/i],
	['d', 'Datum', /datum/i],
	['date', 'Date logged', /date.*(log|count)|(log|count).*date/i],
	['coll', 'Date collected', /date|^(collected|sampled)( on)?$/i],
	['by', 'Logged by', /logged|geologist|sampler|^by$/i],
	['project', 'Project', /project|program/i],
	['remarks', 'Remarks', /remark|comment|note/i],
];
function openImport(text = '', rows, from = '', into = state.cp) {
	let map = {},
		hd = false,
		cols = [];
	if (rows) {
		const n = Math.max(0, ...rows.map((x) => x.length)),
			H = (i) => String(rows[0][i] ?? '').trim();
		cols = [...Array(n).keys()].filter((i) => rows.some((x) => String(x[i] ?? '').trim()));
		for (const [k, , re] of IMPORT_COLUMNS) {
			const fr = (i) => !Object.values(map).includes(i),
				own = { x: /^easting/i, y: /^northing/i }[k],
				i = (own && cols.find((i) => own.test(H(i)) && fr(i))) ?? cols.find((i) => re.test(H(i)) && fr(i));
			if (i != null) map[k] = i;
		}
		hd = Object.keys(map).length > 0;
		map.no ??= cols.find((i) => !Object.values(map).includes(i)) ?? cols[0] ?? 0;
	}
	const lg = lastCoordinates(into, null, 1),
		head = (i) => (hd && String(rows[0][i] ?? '').trim()) || 'Column ' + (i + 1);
	openDialog(`<h2>Import samples</h2>${rows ? `<p class="dim">${from ? `From ${escapeHtml(from)}. ` : ''}Check that the columns were read correctly.</p>` : `<p class="dim">Paste a list, type a range such as TS-001 to TS-050, or choose an Excel, CSV or text file. A table can include coordinates, dates and more. A workbook exported from this tool brings its counts too.</p><div class="row"><button class="b" id="if">Choose file</button><button class="b" id="is">Download sample file</button></div>`}
  <label style="margin-top:10px">Add to project<select id="iq">${projectsAZ()
		.filter((q) => !q.archived || q.name === into)
		.map((q) => `<option ${q.name === into ? 'selected' : ''}>${escapeHtml(q.name)}</option>`)
		.join('')}</select></label>${map.project != null ? '<p class="dim">Rows with a project of their own go there instead.</p>' : ''}
  ${
		rows
			? `<details style="margin-top:8px"><summary>Columns</summary><div class="fg">${IMPORT_COLUMNS.map(([k, n]) => `<label>${n}<select data-m="${k}">${k === 'no' ? '' : '<option value="">None</option>'}${cols.map((i) => `<option value="${i}" ${map[k] === i ? 'selected' : ''}>${escapeHtml(head(i))}</option>`).join('')}</select></label>`).join('')}</div></details>
  <div id="iz" class="fg" style="margin-top:10px"><label id="izz">Zone, where the file doesn’t say<input id="iz1" autocomplete="off" placeholder="For example 13V" value="${escapeHtml(lg?.z || '')}"></label><label id="izd">Datum, where the file doesn’t say<select id="id1">${DATUMS.map((d) => `<option ${d === (lg?.d || 'NAD83') ? 'selected' : ''}>${d}</option>`).join('')}</select></label></div><div class="scroll" id="pv0"></div>`
			: `<label style="margin-top:10px">Sample numbers<textarea id="it" rows="6" spellcheck="false" autocapitalize="off"></textarea></label>`
	}
  <label class="rb" id="ipl"><input id="ip" type="checkbox"><span></span></label>
  <label class="rb" id="idnl" hidden><input id="idn" type="checkbox" checked><span></span></label>
  <p id="in" role="status" style="font-weight:600"></p><div class="row"><button class="b p" id="ia">Import</button>${rows ? '<button class="b" id="ib">Start over</button>' : ''}<button class="b" id="ix">Cancel</button></div>`);
	if (!rows) $('it').value = text;
	let hand = false;
	const Q = () => findProject($('iq').value),
		at = (x, k) => (map[k] == null ? '' : (x[map[k]] ?? ''));
	const free = () => {
		const c = currentSample();
		return !isUsed(c) || (c.auto && !pebbleTotal(c) && !c.remarks && !c.geo && !Object.keys(c.n).length) ? c : null;
	};
	// o: samples to make; up: coordinates for samples already here
	const plan = () => {
		const q = Q(),
			pre = q.prefix,
			spare = free(),
			raw = rows
				? rows
						.slice(hd ? 1 : 0)
						.map((x) => ({ no: String(at(x, 'no')).trim(), x }))
						.filter((v) => v.no)
				: expandRange($('it').value).map((no) => ({ no })),
			has = (n) => n.toLowerCase().startsWith(pre.toLowerCase());
		$('ipl').hidden = !pre;
		if (pre) {
			$('ipl').lastElementChild.textContent = `Add ${pre} to numbers that don’t have it`;
			if (!hand) {
				const w = raw.filter((v) => !has(v.no));
				$('ip').checked = w.length > 0 && w.every((v) => /^\d+[a-z]?$/i.test(v.no));
			}
		}
		const o = [],
			up = [],
			seen = new Map(),
			key = (p, n) => p.toLowerCase() + '|' + n.toLowerCase();
		let dupe = 0,
			bad = 0,
			zone = false,
			datum = false,
			noz = 0,
			east = 0,
			dated = 0; // how many could take their collected date from the sample number
		const both = [0, 0];
		state.samples.forEach((s) => {
			if (s !== spare && s.no) seen.set(key(s.project, s.no), s);
		});
		for (const v of raw) {
			let no = v.no;
			if ($('ip').checked && pre && !has(no)) no = pre + no;
			const x = v.x,
				p = (x && String(at(x, 'project')).trim()) || q.name,
				k = key(findProject(p)?.name || p, no);
			let geo = null;
			if (x) {
				const e = at(x, 'x'),
					n = at(x, 'y'),
					la = at(x, 'lat'),
					lo = at(x, 'lon'),
					[d, dz] = splitDatum(at(x, 'd')),
					u = String(e).trim() && String(n).trim(),
					l = String(la).trim() && String(lo).trim();
				// with both, latitude and longitude win unless they were rounded too far: 4 decimals is about 10 m
				if (u || l) {
					const z0 = parseZone(at(x, 'z')) || parseZone(dz),
						z = z0 || $('iz1').value,
						dd = d || $('id1').value,
						L = l && makeCoordinates(lo, la, undefined, dd),
						U = u && makeCoordinates(e, n, z, dd),
						fine = L && [L.x, L.y].every((q) => (q.split('.')[1] || '').length >= 4);
					geo = (fine || !U ? L : U) || null;
					if (!d) datum = true;
					if (u && !z0 && !fine) zone = true;
					if (u && l && geo) both[geo.z ? 1 : 0]++;
					if (geo && !geo.z && +geo.x > 0) east++;
					if (!geo) {
						if (u && !parseZone(z)) noz++;
						else bad++;
					}
				}
			}
			let coll = x ? toIsoDate(at(x, 'coll')) : '';
			// a date in the file comes first, and one already on a sample stays
			if (!coll && !(seen.has(k) && (!seen.get(k) || seen.get(k).coll))) {
				const found = dateInNumber(v.no);
				if (found) dated++;
				if ($('idn').checked) coll = found;
			}
			if (seen.has(k)) {
				const s = seen.get(k);
				const cd = coll,
					g2 = s && geo && JSON.stringify(s.geo) !== JSON.stringify(geo),
					c2 = s && cd && cd !== s.coll;
				if (g2 || c2) up.push([s, g2 ? geo : s.geo, c2 ? cd : s.coll || '', g2, c2]);
				else dupe++;
				continue;
			}
			seen.set(k, null);
			o.push({
				no,
				project: p,
				geo,
				coll,
				date: x ? toIsoDate(at(x, 'date')) : '',
				by: x ? String(at(x, 'by')).trim() : '',
				remarks: x ? String(at(x, 'remarks')).trim() : '',
			});
		}
		return { o, up, dupe, bad, zone, datum, noz, spare, both, east, dated };
	};
	const what = (u) => [u.some((x) => x[3]) && 'coordinates', u.some((x) => x[4]) && 'collected dates'].filter(Boolean).join(' and ');
	const upd = () => {
		const { o, up, dupe, bad, zone, datum, noz, both, east, dated } = plan(),
			c = (n) => n + ' sample' + (n === 1 ? '' : 's'),
			t = [];
		$('idnl').hidden = !dated;
		$('idnl').lastElementChild.textContent = `Use the date in the sample number as the date collected (${c(dated)})`;
		if (rows) {
			$('iz').hidden = !zone && !datum;
			$('izz').hidden = !zone;
			$('izd').hidden = !datum;
			const g = o.some((v) => v.geo) || up.some((v) => v[1]),
				cl = o.some((v) => v.coll) || up.some((v) => v[2]);
			$('pv0').innerHTML =
				o.length || up.length
					? `<table class="pvw"><thead><tr><th>Sample</th>${cl ? '<th>Collected</th>' : ''}${g ? '<th>Coordinates</th>' : ''}</tr></thead><tbody>${[
							...o.map((v) => [v.no, v.geo, v.coll]),
							...up.map(([s, y, d]) => [s.no, y, d]),
						]
							.slice(0, 4)
							.map(
								([n, y, d]) =>
									`<tr><td>${escapeHtml(n)}</td>${cl ? `<td style="white-space:nowrap">${escapeHtml(d)}</td>` : ''}${g ? `<td>${y ? escapeHtml(coordinatesLabel(y)) : ''}</td>` : ''}</tr>`,
							)
							.join('')}</tbody></table>`
					: '';
		}
		if (o.length) t.push(c(o.length) + ' to add' + (rows ? '' : ': ' + o[0].no + (o.length > 1 ? ' to ' + o.at(-1).no : '')));
		if (up.length) t.push(`${what(up)} for ${c(up.length)} already here`);
		if (dupe) t.push(`${dupe} already in the list`);
		if (both[0]) t.push('This file has both kinds of coordinates, so latitude and longitude are used');
		else if (both[1])
			t.push('This file has both kinds of coordinates. The latitudes and longitudes are rounded, so easting and northing are used');
		if (east) t.push(`${east} ha${east === 1 ? 's' : 've'} a longitude east of zero. In Canada it should be negative`);
		if (noz) t.push(`${noz} need a zone before their coordinates can be used`);
		if (bad) t.push(`${bad} with coordinates that don’t look right, which will be left out`);
		$('in').textContent = t.length ? t.join('. ').replace(/(^|\. )([a-z])/g, (m, a, b) => a + b.toUpperCase()) + '.' : '';
		$('ia').disabled = !o.length && !up.length;
		$('ia').textContent = o.length ? `Add ${c(o.length)}` : up.length ? 'Add ' + what(up) : 'Import';
	};
	upd();
	if (rows) {
		dialog.querySelectorAll('[data-m]').forEach(
			(x) =>
				(x.onchange = () => {
					if (x.value === '') delete map[x.dataset.m];
					else map[x.dataset.m] = +x.value;
					upd();
				}),
		);
		$('iz1').oninput = $('id1').onchange = upd;
		$('ib').onclick = () => openImport('', undefined, '', $('iq').value);
	} else {
		$('it').oninput = () => {
			const v = $('it').value;
			if (v.includes('\t')) {
				const g = parseCsv(v).filter((x) => x.some((y) => y.trim()));
				if (g.some((x) => x.length > 1)) return openImport('', g, '', $('iq').value);
			}
			upd();
		};
		$('if').onclick = () => {
			importProjectName = $('iq').value;
			$('lf').click();
		};
		$('is').onclick = downloadImportTemplate;
	}
	$('iq').onchange = () => {
		hand = false;
		upd();
	};
	$('idn').onchange = upd;
	$('ip').onchange = () => {
		hand = true;
		upd();
	};
	$('ix').onclick = closeDialog;
	$('ia').onclick = () => {
		const { o, up, spare } = plan(),
			t = Date.now(),
			was = up.map(([s]) => [s, s.geo, s.coll || '']),
			p = currentSample();
		const add = o.map(({ geo, ...v }) => {
			const q = getProject(v.project);
			return newSample({ ...v, project: q.name, by: v.by || q.by || (p.project === q.name ? p.by : ''), u: t, ...(geo ? { geo } : {}) });
		});
		up.forEach(([s, g, d]) => {
			if (g) s.geo = g;
			s.coll = d;
			s.u = Math.max(t, s.u + 1);
		});
		if (add.length) {
			if (spare) {
				if (isUsed(spare)) state.del[spare.uid] = Math.max(t, spare.u + 1);
				state.samples = state.samples.filter((s) => s !== spare);
			}
			state.samples = [...state.samples.filter(isUsed), ...add];
			if (spare) state.cur = add[0].uid;
		}
		state.ch = t;
		const to = [...add, ...up.map((x) => x[0])];
		closeDialog();
		if (to.some(inScope)) {
			settleState();
			saveState();
			renderStatus();
			queueSave();
			showView('samples');
		} else {
			renderStatus();
			queueSave();
			showProjects([to[0].project], 'samples');
		}
		toast(
			[
				add.length && `${add.length} sample${add.length > 1 ? 's' : ''} added.`,
				up.length && `${what(up).replace(/^c/, 'C')} added to ${up.length} sample${up.length > 1 ? 's' : ''}.`,
			]
				.filter(Boolean)
				.join(' '),
			'Undo',
			() => {
				was.forEach(([s, g, d]) => {
					if (g) s.geo = g;
					else delete s.geo;
					s.coll = d;
					s.u = Math.max(Date.now(), s.u + 1);
				});
				deleteSamples(add.filter((s) => state.samples.includes(s) && !pebbleTotal(s)));
				showView(currentView);
			},
		);
	};
}
let importProjectName;
async function downloadImportTemplate() {
	if (!(await excelReady())) return toast('The Excel part did not load. Go online and reopen the tool.');
	const wb = new ExcelJS.Workbook(),
		a = wb.addWorksheet('Samples to import'),
		b = wb.addWorksheet('How to fill it in'),
		F = { name: 'Calibri', size: 11 },
		hf = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE58A' } };
	const c = [
		['Sample number', 'TS-26-001', 'Yes', 'Letters and numbers, as written on the bag.', 18],
		[
			'Easting',
			512345,
			'',
			'In metres. Latitude and longitude are simpler, because they need no zone. If you fill in both, they’re the ones used.',
			12,
		],
		['Northing', 6112345, '', 'In metres.', 12],
		['Zone', '13V', 'With easting', '13, 13N and 13V all work.', 11],
		['Latitude', '', '', 'Decimal degrees with at least 4 decimals, such as 55.12345. Degrees, minutes and seconds also work.', 12],
		['Longitude', '', '', 'West is negative, such as -105.12345.', 12],
		['Datum', 'NAD83', '', 'NAD83, WGS84 or NAD27. The tool asks if it’s blank. A zone here, such as 13V, is read as the zone.', 10],
		[
			'Date collected',
			'2026-07-12',
			'',
			'yyyy-mm-dd. When it was collected in the field. If it’s blank and the sample number has a date in it, such as Name_20260712_1430, that’s used.',
			14,
		],
		['Date logged', '', '', 'Leave this blank. It fills in by itself when counting starts.', 13],
		['Logged by', '', '', 'Blank uses the project’s own.', 16],
		['Project', '', '', 'Blank uses the project you choose when importing.', 28],
		['Remarks', '', '', '', 40],
	];
	a.columns = c.map((x) => ({ width: x[4] }));
	a.addRow(c.map((x) => x[0]));
	a.getColumn(1).numFmt = '@';
	a.getColumn(8).numFmt = a.getColumn(9).numFmt = 'yyyy-mm-dd';
	a.views = [{ state: 'frozen', ySplit: 1 }];
	b.columns = [18, 16, 14, 70].map((width) => ({ width }));
	b.addRow(['Column', 'Example', 'Needed', 'What goes in it']);
	c.forEach((x) => b.addRow(x.slice(0, 4)));
	b.addRow([]);
	b.addRow(['Only the sample number is needed. Delete columns you don’t use, or keep them in any order. Extra columns are ignored.']);
	for (const w of [a, b])
		w.eachRow((x, i) =>
			x.eachCell((y) => {
				y.font = { ...F, bold: i === 1 };
				if (i === 1) y.fill = hf;
			}),
		);
	await saveWorkbookFile(wb, 'Pebble counter sample list.xlsx');
}
async function importFile(f) {
	const into = findProject(importProjectName)?.name || state.cp;
	importProjectName = '';
	try {
		if (/\.xls[xm]$/i.test(f.name)) {
			if (!(await excelReady())) return toast('The Excel part did not load. Go online and try again.');
			const buf = await f.arrayBuffer(),
				wb = new ExcelJS.Workbook();
			await wb.xlsx.load(buf);
			if (wb.getWorksheet('Samples') && wb.getWorksheet('Counts')) {
				const n = await importWorkbook(buf);
				closeDialog();
				showView('samples');
				renderStatus();
				queueSave();
				return toast(n ? `${n} sample${n === 1 ? '' : 's'} added from ${f.name}.` : `Nothing new in ${f.name}.`);
			}
			const w = wb.worksheets.find((w) => w.rowCount),
				o = [];
			w?.eachRow((x) => {
				const a = [];
				x.eachCell({ includeEmpty: true }, (c, i) => {
					const v = cellValue(c);
					a[i - 1] = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
				});
				if (a.some((y) => String(y ?? '').trim())) o.push(a);
			});
			if (!o.length) return toast('That file is empty.');
			if (o.length === 1 && IMPORT_COLUMNS.some((c) => c[2].test(o[0][0] || '')))
				return toast('That file has headings but no samples yet.');
			return openImport('', o, f.name, into);
		}
		if (/\.xls$/i.test(f.name)) return toast('Save that older .xls file as .xlsx or CSV first.');
		const t = (await f.text()).replace(/^\uFEFF/, ''),
			o = parseCsv(t).filter((x) => x.some((y) => y.trim())),
			tb = o.length && (o.some((x) => x.length > 1) || /sample/i.test(o[0][0]));
		if (o.length) openImport(tb ? '' : t, tb ? o : undefined, f.name, into);
		else toast('That file is empty.');
	} catch (e) {
		console.warn(e);
		toast('That file could not be read.');
	}
}
$('imp').onclick = () => openImport();
$('lf').onchange = (e) => {
	const f = e.target.files[0];
	e.target.value = '';
	if (f) importFile(f);
};
let dragDepth = 0;
const dropZone = document.body;
for (const [n, fn] of Object.entries({
	dragenter: () => dragDepth++,
	dragleave: () => dragDepth--,
	dragover() {},
	drop(e) {
		dragDepth = 0;
		const f = e.dataTransfer.files[0],
			t = e.dataTransfer.getData('text');
		if (f) importFile(f);
		else if (t) openImport(t);
	},
}))
	dropZone.addEventListener(n, (e) => {
		if (
			![...(e.dataTransfer?.types || [])].some((t) => t === 'Files' || t === 'text/plain') ||
			(/INPUT|TEXTAREA/.test(e.target.tagName) && !e.dataTransfer.types.includes('Files'))
		)
			return;
		e.preventDefault();
		fn(e);
		dropZone.classList.toggle('drop', dragDepth > 0);
	});

// ─── src/sortable.js ──────────────────────────────────────────────────────────────────────────────────

// Lists whose rows can be dragged into order, or moved with the keyboard.

/* Handles: click, Ctrl-click and Shift-click pick rows, and dragging any picked one moves them all, in the order they were picked.
   o: view, row (selector), id (of a row), ids (all, in order), name (of one), many (word for several), move(gap, picked, say) */
function makeSortable(B, o) {
	let ls = [],
		la = '',
		ld = null;
	const line = document.createElement('div'),
		tag = document.createElement('div');
	line.className = 'lline';
	tag.className = 'ltag';
	const rows = () => [...B.querySelectorAll(o.row)],
		mark = () => {
			const all = o.ids();
			ls = ls.filter((x) => all.includes(x));
			rows().forEach((x) => {
				const n = ls.indexOf(o.id(x));
				x.classList.toggle('lsel', n >= 0);
				x.querySelector('.hd').setAttribute('aria-pressed', n >= 0);
				x.querySelector('.hd i').textContent = n >= 0 && ls.length > 1 ? n + 1 : '';
			});
		};
	const pick = (id, e) => {
		const ids = o.ids(),
			add = e.ctrlKey || e.metaKey || e.pointerType === 'touch';
		if (e.shiftKey && ids.includes(la)) {
			const a = ids.indexOf(la),
				b = ids.indexOf(id),
				g = ids.slice(Math.min(a, b), Math.max(a, b) + 1);
			ls = add ? [...ls, ...g.filter((x) => !ls.includes(x))] : g;
		} else {
			la = id;
			ls = add ? (ls.includes(id) ? ls.filter((x) => x !== id) : [...ls, id]) : [id];
		}
		mark();
	};
	const end = (drop) => {
		const d = ld;
		ld = null;
		if (!d) return;
		cancelAnimationFrame(d.f);
		line.remove();
		tag.remove();
		document.body.classList.remove('ldr');
		B.querySelectorAll('.mv').forEach((x) => x.classList.remove('mv'));
		if (drop && d.on) o.move(d.at, ls, true);
	};
	const aim = () => {
		const d = ld;
		if (!d?.on) return;
		const s = $('scr'),
			b = s.getBoundingClientRect(),
			up = b.top + 60 - d.y,
			dn = d.y - (b.bottom - 60);
		if (up > 0) s.scrollTop -= Math.min(12, up / 4);
		else if (dn > 0) s.scrollTop += Math.min(12, dn / 4);
		const rs = rows();
		d.at = rs.filter((x) => {
			const q = x.getBoundingClientRect();
			return d.y > q.top + q.height / 2;
		}).length;
		const q = (rs[d.at] || rs.at(-1)).getBoundingClientRect(),
			z = B.getBoundingClientRect();
		line.style.top = (rs[d.at] ? q.top : q.bottom) - z.top - 2 + 'px';
		tag.style.transform = `translate(${d.x + 16}px,${d.y + 10}px)`;
		d.f = requestAnimationFrame(aim);
	};
	B.addEventListener('pointerdown', (e) => {
		const x = e.target.closest(o.row);
		if (!x || e.button || !e.target.closest('.hd')) return;
		ld = { id: o.id(x), x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
		B.setPointerCapture?.(e.pointerId);
	});
	B.addEventListener('pointermove', (e) => {
		const d = ld;
		if (!d) return;
		d.x = e.clientX;
		d.y = e.clientY;
		if (d.on || Math.hypot(d.x - d.sx, d.y - d.sy) < 5) return;
		d.on = true;
		if (!ls.includes(d.id)) {
			ls = [d.id];
			la = d.id;
			mark();
		}
		rows().forEach((x) => x.classList.toggle('mv', ls.includes(o.id(x))));
		tag.textContent = ls.length > 1 ? ls.length + ' ' + o.many : o.name(d.id);
		document.body.append(tag);
		B.append(line);
		document.body.classList.add('ldr');
		aim();
	});
	B.addEventListener('pointerup', (e) => {
		const d = ld;
		if (!d) return;
		if (!d.on) pick(d.id, e);
		end(true);
	});
	B.addEventListener('pointercancel', () => end());
	addEventListener('keydown', (e) => {
		if (e.key !== 'Escape' || currentView !== o.view || dialog.open) return;
		if (ld) end();
		else if (ls.length) {
			ls = [];
			mark();
		}
	});
	// Ctrl or Shift works anywhere on a row; an ordinary click elsewhere lets go
	B.addEventListener('mousedown', (e) => {
		const x = e.target.closest(o.row);
		if (!x || e.target.closest('.hd') || e.button || !mouseDesktop.matches) return;
		if ((e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest('button') && e.target !== document.activeElement) {
			e.preventDefault();
			pick(o.id(x), e);
		}
	});
	addEventListener('mousedown', (e) => {
		if (ls.length && currentView === o.view && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.target.closest?.('.hd,#toast')) {
			ls = [];
			mark();
		}
	});
	B.addEventListener('keydown', (e) => {
		const x = e.target.closest('.hd')?.closest(o.row);
		if (!x) return;
		const id = o.id(x);
		if (e.key === ' ' || e.key === 'Enter') {
			e.preventDefault();
			pick(id, { ctrlKey: e.ctrlKey || e.metaKey || e.key === ' ', shiftKey: e.shiftKey });
		} else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			e.preventDefault();
			if (!ls.includes(id)) {
				ls = [id];
				la = id;
			}
			const all = o.ids(),
				p = ls.map((y) => all.indexOf(y));
			o.move(e.key === 'ArrowUp' ? Math.max(0, Math.min(...p) - 1) : Math.min(all.length, Math.max(...p) + 2), ls, false);
			mark();
			rows()
				.find((y) => o.id(y) === id)
				?.querySelector('.hd')
				.focus();
		}
	});
	return mark;
}
const dragHandle = (n) =>
	`<button class="hd" aria-label="Move ${escapeHtml(n)}" title="Drag to move"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg><i></i></button>`;
// ids with the picked ones moved into the gap at `at`, together and in the order picked
const moveIds = (ids, at, p) => {
	const r = ids.filter((x) => !p.includes(x));
	r.splice(ids.slice(0, at).filter((x) => !p.includes(x)).length, 0, ...p);
	return r;
};

// ─── src/setup.js ─────────────────────────────────────────────────────────────────────────────────────

// The Setup tab: projects and the lithology list.

const editedProject = (e) => findProject(e.target.closest('.pe').querySelector('#dp').defaultValue);
const projectFieldHandlers = {
	prefix(e) {
		const q = editedProject(e);
		q.prefix = e.target.value.trim();
		const s = currentSample();
		if (q.prefix && s.project === q.name && (!isUsed(s) || (s.auto && !pebbleTotal(s)))) {
			s.no = '';
			s.no = nextSampleNumber();
			s.auto = 1;
			touchSample(s);
		}
		touchProject(q);
	},
};
let openProjectName; // the project whose fields are open in Setup; undefined until you choose, null for none
const projectFields = (q) =>
	`<div class="fg"><label>Project name<input id="dp" autocomplete="off" value="${escapeHtml(q.name)}"></label><label>Logged by<input id="db" autocomplete="off" value="${escapeHtml(q.by)}"></label><label>Sample prefix<input id="prefix" placeholder="For example TS-26-" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escapeHtml(q.prefix)}"></label><label>Pebbles per sample (target)<input id="target" type="number" min="0" inputmode="numeric" value="${q.target || ''}"></label><label>Pebble size counted<input id="psz" placeholder="For example 10 to 30 mm" autocomplete="off" value="${escapeHtml(q.size)}"></label></div><p class="dim wd">Leave Logged by blank to copy it from the previous sample. Pebble size matters when you compare projects.</p>`;
function renderProjectList() {
	const E = openProjectName === undefined ? (shownProjects().length === 1 ? state.cp : null) : openProjectName,
		on = (q) => shownProjects().includes(q);
	const row = (q) => {
		const x = q.name === E;
		return `<div class="pe ${x ? 'ed' : ''}" data-pe="${escapeHtml(q.name)}"><div class="pr1" title="${matchMedia('(pointer:coarse)').matches ? '' : x ? 'Double-click to close' : 'Double-click to open'}"><div><b class="sno" tabindex="0" role="button" aria-expanded="${x}">${escapeHtml(q.name)}</b>${activeLabel(q)}<span class="dim">${projectSummary(q)}</span></div>${x ? '<button class="wx" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>' : ''}</div>${x ? projectFields(q) : ''}</div>`;
	};
	const live = projectsAZ().filter((q) => !q.archived),
		old = projectsAZ().filter((q) => q.archived);
	$('plist').innerHTML =
		live.map(row).join('') +
		(old.length
			? `<details ${old.some((q) => q.name === E || on(q)) ? 'open' : ''}><summary>Archived (${old.length})</summary>${old.map(row).join('')}</details>`
			: '');
}
// double-click (or a tap, on a phone) opens a project's settings and closes them again
const toggleProjectRow = (e) => {
	const x = e.target.closest('.pe');
	if (!x || e.target.closest('input,select,textarea,label')) return;
	const n = x.dataset.pe;
	openProjectName = x.classList.contains('ed') ? null : n;
	getSelection()?.removeAllRanges();
	renderProjectList();
	[...document.querySelectorAll('#plist .pe')]
		.find((y) => y.dataset.pe === n)
		?.querySelector('.sno')
		.focus({ preventScroll: true });
};
$('plist').ondblclick = (e) => {
	if (!e.target.closest('button')) toggleProjectRow(e);
};
$('plist').onkeydown = (e) => {
	if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('sno')) {
		e.preventDefault();
		toggleProjectRow(e);
	}
};
$('plist').onclick = (e) => {
	if (e.target.closest('.wx') || (matchMedia('(pointer:coarse)').matches && e.target.closest('.pr1'))) toggleProjectRow(e);
};
$('ver').textContent = 'Version ' + VERSION;
$('ver').href = CHANGES_URL;
function renderSetup() {
	renderProjectList();
	renderSaveSettings();
	renderLithologyList();
}
const lithologyRow = (l, i) => {
	const n = l || { id: 'X', code: '', name: '', ask: '' };
	return `<div class="ls ${l ? '' : 'gh'} ${n.off ? 'loff' : ''}" ${l ? `data-i="${i}"` : ''}>${dragHandle(n.name || n.code || 'this lithology')}<input data-f="code" value="${escapeHtml(n.code)}" placeholder="Code" aria-label="Code"><input data-f="name" value="${escapeHtml(n.name)}" aria-label="Lithology name" placeholder="${l ? 'Lithology name' : 'Add a lithology'}"><label class="as"><span>Comment reminder</span><input data-f="ask" value="${escapeHtml(n.ask)}" placeholder="Such as colour" aria-label="Comment reminder"></label><div class="row"><button class="b" data-a="up" aria-label="Move up">↑</button><button class="b" data-a="dn" aria-label="Move down">↓</button>${n.id[0] === 'X' && !state.samples.some((s) => (s.c[n.id] && sumCounts(s.c[n.id])) || s.n[n.id]) ? '<button class="b ib" data-a="rm" aria-label="Remove" title="Remove">' + ICON_TRASH + '</button>' : `<button class="b ib" data-a="off" aria-label="${n.off ? 'Show' : 'Hide'} ${escapeHtml(n.name)}" title="${n.off ? 'Show again' : 'Hide from the grid'}">${n.off ? ICON_SHOW : ICON_HIDE}</button>`}</div></div>`;
};
function renderLithologyList() {
	$('llist').innerHTML =
		'<div class="ls lsh"><span class="hd"></span><span>Code</span><span>Lithology</span><span>Comment reminder</span><span></span></div>' +
		state.lith.map(lithologyRow).join('') +
		lithologyRow();
	flagBlankLithologies();
	markLithologyRows();
}
const markLithologyRows = makeSortable($('llist'), {
	view: 'setup',
	row: '.ls[data-i]',
	id: (x) => state.lith[x.dataset.i].id,
	ids: () => state.lith.map((l) => l.id),
	name: (id) => findLithology(id).name || findLithology(id).code || '1 lithology',
	many: 'lithologies',
	move(at, p, say) {
		const old = [...state.lith],
			now = moveIds(
				old.map((l) => l.id),
				at,
				p,
			).map(findLithology);
		if (now.every((l, i) => l === old[i])) return;
		const n = p.length === 1 ? this.name(p[0]) : p.length + ' lithologies';
		state.lith = now;
		lithologiesChanged();
		renderLithologyList();
		if (say)
			toast(`Moved ${n}.`, 'Undo', () => {
				const now = state.lith;
				state.lith = [...old.filter((l) => now.includes(l)), ...now.filter((l) => !old.includes(l))];
				lithologiesChanged();
				showView(currentView);
			});
	},
});
// samples stay in their own project: with several showing, each project keeps its part of the new order
const markSampleRows = makeSortable($('slist'), {
	view: 'samples',
	row: '.sm[data-u]',
	id: (x) => x.dataset.u,
	ids: () => listedSamples().map((s) => s.uid),
	name: (id) => state.samples.find((s) => s.uid === id)?.no || '1 sample',
	many: 'samples',
	move(at, p, say) {
		const ids = this.ids(),
			pr = Object.fromEntries(state.samples.map((s) => [s.uid, s.project])),
			part = moveIds(ids, at, p),
			all = samplesInScope()
				.filter(isUsed)
				.map((s) => s.uid),
			now = all.map((u) => (ids.includes(u) ? part.shift() : u)),
			was = [];
		for (const q of shownProjects()) {
			const a = all.filter((u) => pr[u] === q.name),
				b = now.filter((u) => pr[u] === q.name);
			if (a.join() === b.join()) continue;
			was.push([q, q.sort, q.order]);
			q.sort = 'mine';
			q.order = b;
			touchProject(q);
		}
		if (!was.length) return;
		renderSamples();
		renderSampleBar();
		const n = p.length === 1 ? this.name(p[0]) : p.length + ' samples';
		if (say)
			toast(`Moved ${n}.`, 'Undo', () => {
				was.forEach(([q, s, o]) => {
					q.sort = s;
					q.order = o;
					touchProject(q);
				});
				showView(currentView);
			});
	},
});
let newLithId = '';
const flagBlankLithologies = () =>
	document.querySelectorAll('#llist .ls[data-i]').forEach((x) => {
		const l = state.lith[x.dataset.i];
		for (const f of ['code', 'name']) x.querySelector(`[data-f=${f}]`).classList.toggle('bl', !l[f] && l.id !== newLithId && !l.off);
	});
$('llist').addEventListener('focusout', (e) => {
	const x = e.target.closest('.ls');
	if (x && newLithId && state.lith[x.dataset.i]?.id === newLithId && !x.contains(e.relatedTarget))
		setTimeout(() => {
			const i = state.lith.findIndex((l) => l.id === newLithId),
				l = state.lith[i];
			newLithId = '';
			if (l && !l.name && !l.code && !l.ask) {
				state.lith.splice(i, 1);
				x.remove();
			}
			flagBlankLithologies();
		});
});
// typing in the empty row makes it a lithology, and another empty one takes its place
$('llist').addEventListener('input', (e) => {
	const x = e.target.closest('.gh');
	if (!x || !e.target.value.trim()) return;
	newLithId = 'X' + newId();
	state.lith.push({ id: newLithId, code: '', name: '', ask: '', off: false });
	x.dataset.i = state.lith.length - 1;
	x.classList.remove('gh');
	x.querySelector('[data-f=name]').placeholder = 'Lithology name';
	x.insertAdjacentHTML('afterend', lithologyRow());
	markLithologyRows();
});
const lithologiesChanged = () => {
	state.lu = state.ch = Date.now();
	saveState();
	renderStatus();
	queueSave();
};
$('llist').onchange = (e) => {
	const l = state.lith[e.target.closest('.ls').dataset.i],
		f = e.target.dataset.f;
	let v = e.target.value.trim();
	if (f === 'code') v = v.toUpperCase().replace(/[^A-Z]/g, '');
	const clash = v && f !== 'ask' && state.lith.some((o) => o !== l && o[f].toLowerCase() === v.toLowerCase());
	if (clash || (f === 'name' && !v && l.name)) {
		toast(clash ? `“${v}” is already in the list.` : 'A lithology needs a name. Use Hide to take it off the grid.');
		e.target.value = l[f];
		return;
	}
	l[f] = v;
	e.target.value = v;
	if (v) e.target.classList.remove('bl');
	lithologiesChanged();
	renderBanner();
};
$('llist').onclick = (e) => {
	const a = e.target.closest('[data-a]')?.dataset.a;
	if (!a || !e.target.closest('[data-i]')) return;
	const i = +e.target.closest('.ls').dataset.i,
		l = state.lith[i];
	if (a === 'rm') {
		state.lith.splice(i, 1);
		lithologiesChanged();
		renderSetup();
		renderBanner();
		if (l.name || l.code)
			toast(`Removed ${l.name || l.code}.`, 'Undo', () => {
				state.lith.splice(i, 0, l);
				lithologiesChanged();
				showView(currentView);
			});
		return;
	}
	if (a === 'off') l.off = !l.off;
	else {
		const j = i + (a === 'up' ? -1 : 1);
		if (!state.lith[j]) return;
		[state.lith[i], state.lith[j]] = [state.lith[j], l];
	}
	lithologiesChanged();
	renderSetup();
	renderBanner();
	if (a === 'off') $('llist').querySelector(`[data-i="${i}"] [data-a=off]`)?.focus();
};
$('laz').onclick = () => {
	const old = [...state.lith];
	state.lith.sort((a, b) => (a.name || '~').localeCompare(b.name || '~'));
	lithologiesChanged();
	renderSetup();
	toast('Sorted A to Z.', 'Undo', () => {
		state.lith = old;
		lithologiesChanged();
		showView(currentView);
	});
};
$('ladd').onclick = () => {
	const n = $('llist').lastElementChild;
	n.scrollIntoView({ block: 'center' });
	n.querySelector('[data-f=name]').focus({ preventScroll: true });
};
projectFieldHandlers.dp = (e) => {
	const q = editedProject(e),
		old = q.name,
		v = e.target.value.trim(),
		o = findProject(v);
	if (!v || (o && o !== q)) {
		e.target.value = old;
		return fieldError(
			e.target,
			v ? `${o.name} is already a project, so the name wasn’t changed.` : 'A project needs a name, so it wasn’t changed.',
		);
	}
	if (v === old) return;
	const mine = samplesInProject(old);
	q.name = v;
	mine.forEach((s) => {
		s.project = v;
		if (isUsed(s)) s.u = Math.max(Date.now(), s.u + 1);
	});
	if (v.toLowerCase() !== old.toLowerCase()) state.del['p:' + old.toLowerCase()] = Date.now();
	delete state.del['p:' + v.toLowerCase()];
	if (state.sc) state.sc = state.sc.map((x) => (x === old ? v : x));
	if (state.back === old) state.back = v;
	if (state.cp === old) state.cp = v;
	state.at[v] = state.at[old];
	if (openProjectName === old) openProjectName = v;
	touchProject(q);
	renderSampleBar();
	e.target.defaultValue = v;
	const w = e.target.closest('.pe');
	if (w.querySelector('b')) w.querySelector('b').textContent = v;
	if (w.dataset.pe) w.dataset.pe = v;
};
projectFieldHandlers.db = (e) => {
	const q = editedProject(e),
		old = q.by,
		v = e.target.value.trim();
	q.by = v;
	if (v)
		samplesInProject(q.name).forEach((s) => {
			if (!pebbleTotal(s) && (!s.by || s.by === old)) {
				s.by = v;
				if (isUsed(s)) s.u = Math.max(Date.now(), s.u + 1);
			}
		});
	touchProject(q);
}; // samples not started yet follow the change
projectFieldHandlers.target = (e) => {
	const q = editedProject(e);
	q.target = Math.max(0, parseInt(e.target.value) || 0);
	touchProject(q);
	renderSampleBar();
};
projectFieldHandlers.psz = (e) => {
	const q = editedProject(e);
	q.size = e.target.value.trim();
	touchProject(q);
};
$('pnew').onclick = () => openNewProject();
$('plist').onchange = (e) => projectFieldHandlers[e.target.id]?.(e);
$('parc').onclick = openArchive;
$('pdel').onclick = () => openDeleteProjects();

// ─── src/map.js ───────────────────────────────────────────────────────────────────────────────────────

// The map in Summary: a dot for each sample, sized and shaded by its share of one lithology.

let mapLithId = '';
/* ---------- map: a dot for each sample, by its share of one lithology ---------- */
const MAP_BACKGROUNDS = {
	osm: {
		n: 'Street map',
		u: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
		o: {
			maxZoom: 19,
			referrerPolicy: 'strict-origin-when-cross-origin',
			attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
		},
	},
	topo: {
		n: 'Topographic map',
		wms: 1,
		u: 'https://maps.geogratis.gc.ca/wms/toporama_en',
		o: {
			layers: 'WMS-Toporama',
			format: 'image/png',
			version: '1.3.0',
			maxZoom: 18,
			tileSize: 512,
			attribution:
				'Toporama, <a href="https://open.canada.ca/en/open-government-licence-canada" target="_blank" rel="noopener">Natural Resources Canada</a>',
		},
	},
	grid: { n: 'Plain grid' },
};
const FEW_PEBBLES = 30,
	sampleMap = { el: document.createElement('section'), m: null, base: '', seen: '' };
let onMapLithologyChange = () => {};
sampleMap.el.id = 'map';
sampleMap.el.innerHTML =
	'<h3>Map</h3><div class="mh"><label>Lithology<select id="ml"></select></label><label>Background<select id="mb">' +
	Object.entries(MAP_BACKGROUNDS)
		.map(([k, v]) => `<option value="${k}">${v.n}</option>`)
		.join('') +
	'</select></label><button class="b" id="mf">Full screen</button></div><p class="mt"></p><div id="mc"></div><div class="lg"></div><p class="dim mn" role="status" hidden></p><p class="dim miss"></p>';
const inMap = (s) => sampleMap.el.querySelector(s),
	wantedBackground = () => {
		try {
			const b = localStorage.getItem('pebble-map');
			return MAP_BACKGROUNDS[b] ? b : 'osm';
		} catch {
			return 'osm';
		}
	};
// lines of latitude and longitude with their values, for when there's no background
function drawGridLines() {
	const F = window.L,
		m = sampleMap.m,
		g = sampleMap.grid;
	g.clearLayers();
	if (sampleMap.base !== 'grid') return;
	const b = m.getBounds(),
		span = b.getNorth() - b.getSouth(),
		st = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001].find((x) => span / x >= 3) || 0.001,
		dp = Math.max(0, Math.ceil(-Math.log10(st))),
		ln = { color: '#8a8577', weight: 1, opacity: 0.5, interactive: false },
		lab = (p, t, a) =>
			F.marker(p, {
				interactive: false,
				keyboard: false,
				icon: F.divIcon({ className: 'gl', html: t, iconSize: [0, 0], iconAnchor: a }),
			}).addTo(g);
	for (let y = Math.ceil(b.getSouth() / st) * st; y < b.getNorth(); y += st) {
		F.polyline(
			[
				[y, b.getWest() - 5],
				[y, b.getEast() + 5],
			],
			ln,
		).addTo(g);
		lab([y, b.getWest()], Math.abs(y).toFixed(dp) + '° ' + (y < 0 ? 'S' : 'N'), [-6, 16]);
	}
	const sx = st * 2;
	for (let x = Math.ceil(b.getWest() / sx) * sx; x < b.getEast(); x += sx) {
		F.polyline(
			[
				[b.getSouth() - 5, x],
				[b.getNorth() + 5, x],
			],
			ln,
		).addTo(g);
		lab([b.getNorth(), x], Math.abs(x).toFixed(dp) + '° ' + (x < 0 ? 'W' : 'E'), [-4, -4]);
	}
}
// puts a background on. If it doesn't load, tries the street map, then the plain grid.
function setBackground(k, say = '') {
	const F = window.L,
		m = sampleMap.m;
	sampleMap.tiles?.remove();
	sampleMap.tiles = null;
	clearTimeout(sampleMap.wait);
	if (k !== 'grid' && !navigator.onLine) {
		k = 'grid';
		say = 'There’s no internet connection, so this is a plain grid. The map comes back when you’re online.';
	}
	sampleMap.base = k;
	inMap('#mc').classList.toggle('gridm', k === 'grid');
	const n = inMap('.mn');
	n.hidden = !say;
	n.textContent = say;
	drawGridLines();
	if (k === 'grid') return;
	const B = MAP_BACKGROUNDS[k],
		t = (sampleMap.tiles = B.wms ? F.tileLayer.wms(B.u, B.o) : F.tileLayer(B.u, B.o));
	let ok = 0,
		bad = 0;
	const fail = () => {
		if (ok || sampleMap.tiles !== t) return;
		k === 'osm'
			? setBackground('grid', 'The street map isn’t loading, so this is a plain grid.')
			: setBackground('osm', 'The topographic map isn’t loading, so this is the street map.');
	};
	t.on('tileload', () => {
		ok++;
		clearTimeout(sampleMap.wait);
	});
	t.on('tileerror', () => {
		if (++bad >= 4) fail();
	});
	sampleMap.wait = setTimeout(fail, 15000);
	t.addTo(m).bringToBack();
}
const dotStyle = (p, few, mx) => {
	const R = p ? 5 + 19 * Math.sqrt(p / mx) : 4;
	return {
		radius: R,
		color: '#191a1c',
		weight: p ? 1.5 : 1.2,
		dashArray: few ? '3 3' : null,
		fillColor: p ? `hsl(${46 - (26 * p) / mx} 100% ${62 - (24 * p) / mx}%)` : '#fff',
		fillOpacity: p ? (few ? 0.45 : 0.88) : 0.75,
	};
};
function drawMap(ss, li) {
	const E = sampleMap.el,
		all = visibleSamples(),
		at = ss.map((s) => [s, toLatLon(s.geo)]).filter((x) => x[1]),
		none = all.filter((s) => !toLatLon(s.geo)),
		F = window.L;
	sampleMap.args = [ss, li];
	const show = at.length > 0;
	for (const q of ['.mh', '.mt', '#mc', '.lg']) inMap(q).hidden = !show;
	inMap('.mn').hidden = inMap('.mn').hidden || !show;
	inMap('.miss').hidden = !none.length;
	inMap('.miss').textContent = !show
		? `Samples with coordinates show here on a map. ${wideScreen.matches ? 'Choose the pin on the Count page' : 'Open Details on the Count page'} to enter them, or import a list in Setup.`
		: `${none.length} sample${none.length === 1 ? ' has' : 's have'} no coordinates: ${none
				.slice(0, 12)
				.map((s) => s.no || 'no number')
				.join(', ')}${none.length > 12 ? ` and ${none.length - 12} more` : ''}.`;
	if (!show) return;
	if (!F) {
		inMap('.mt').textContent = 'The map is loading…';
		if ((sampleMap.tries = (sampleMap.tries || 0) + 1) < 40)
			setTimeout(() => {
				if (currentView === 'summary' && sampleMap.args[0] === ss) drawMap(ss, li);
			}, 300);
		else inMap('.mt').textContent = 'The map part did not load. Go online and reopen the tool.';
		return;
	}
	if (!li.some((x) => x.l.id === mapLithId)) mapLithId = li[0].l.id;
	inMap('#ml').innerHTML = li
		.map((x) => `<option value="${escapeHtml(x.l.id)}" ${x.l.id === mapLithId ? 'selected' : ''}>${escapeHtml(x.l.name)}</option>`)
		.join('');
	if (!sampleMap.m) {
		const touch = matchMedia('(pointer:coarse)').matches,
			m = (sampleMap.m = F.map(inMap('#mc'), { scrollWheelZoom: false, dragging: !touch, zoomSnap: 0.5, worldCopyJump: true }));
		sampleMap.touch = touch;
		inMap('#mc').classList.toggle('nodrag', touch);
		m.attributionControl.setPrefix(false);
		F.control.scale({ imperial: false }).addTo(m);
		sampleMap.grid = F.layerGroup().addTo(m);
		sampleMap.dots = F.layerGroup().addTo(m);
		m.on('moveend', drawGridLines);
		m.on('click', () => m.scrollWheelZoom.enable());
		m.on('mouseout', () => {
			if (!E.classList.contains('fs')) m.scrollWheelZoom.disable();
		});
		m.setView([55, -105], 5);
		inMap('#mb').value = wantedBackground();
	}
	const m = sampleMap.m;
	m.invalidateSize(false);
	const sh = at
			.map(([s, p]) => {
				const t = pebbleTotal(s),
					n = sumCounts(s.c[mapLithId]);
				return { s, p, t, n, v: (n / t) * 100 };
			})
			.sort((a, b) => b.v - a.v),
		mx = Math.max(...sh.map((x) => x.v), 1),
		f = (v) => (v < 10 && v % 1 ? v.toFixed(1) : Math.round(v)) + '%';
	const key = sh
		.map((x) => x.s.uid + x.p)
		.sort()
		.join();
	if (key !== sampleMap.seen) {
		sampleMap.seen = key;
		m.fitBounds(F.latLngBounds(sh.map((x) => x.p)), { padding: [42, 42], maxZoom: 12, animate: false });
	}
	if (!sampleMap.base) setBackground(wantedBackground());
	else drawGridLines();
	inMap('.mt').textContent = `${findLithology(mapLithId).name}, as a share of each sample’s pebbles`;
	sampleMap.dots.clearLayers();
	const many = shownProjects().length > 1;
	for (const x of sh) {
		const c = F.circleMarker(x.p, dotStyle(x.v, x.t < FEW_PEBBLES, mx)).addTo(sampleMap.dots);
		c.bindTooltip(escapeHtml(x.s.no || 'No number') + ', ' + f(x.v), { direction: 'top', offset: [0, -c.options.radius] });
		c.bindPopup(
			() =>
				`<b>${escapeHtml(x.s.no || 'No number')}</b>${many ? `<br>${escapeHtml(x.s.project)}` : ''}<p>${escapeHtml(findLithology(mapLithId).name)}: <b>${f(x.v)}</b> (${x.n} of ${x.t})</p><p class="dim">${topLithologies(
					x.s,
				)
					.slice(0, 3)
					.map(([l, v]) => escapeHtml(l.name) + ' ' + Math.round((v / x.t) * 100) + '%')
					.join(
						', ',
					)}</p><p class="dim">${x.p.map((v) => v.toFixed(5)).join(', ')}</p><button class="b" data-ms="${escapeHtml(x.s.uid)}">Open sample</button>`,
		);
	}
	const ic = (p, few) => {
		const o = dotStyle(p, few, mx),
			z = Math.ceil(o.radius * 2 + 4);
		return `<svg width="${z}" height="${z}" aria-hidden="true"><circle cx="${z / 2}" cy="${z / 2}" r="${o.radius}" fill="${o.fillColor}" fill-opacity="${o.fillOpacity}" stroke="light-dark(#191a1c,#f0eee8)" stroke-width="${o.weight}" ${few ? 'stroke-dasharray="3 3"' : ''}/></svg>`;
	};
	const st = mx >= 20 ? [mx, mx / 2, mx / 8] : [mx, mx / 3];
	inMap('.lg').innerHTML =
		st.map((v) => `<span>${ic(v)}${f(v)}</span>`).join('') +
		(sh.some((x) => !x.n) ? `<span>${ic(0)}None found</span>` : '') +
		(sh.some((x) => x.t < FEW_PEBBLES) ? `<span>${ic(mx / 3, 1)}Fewer than ${FEW_PEBBLES} pebbles, so less certain</span>` : '');
}
sampleMap.el.addEventListener('change', (e) => {
	if (e.target.id === 'ml') {
		mapLithId = e.target.value;
		onMapLithologyChange();
		drawMap(...sampleMap.args);
	} else if (e.target.id === 'mb') {
		try {
			localStorage.setItem('pebble-map', e.target.value);
		} catch {}
		setBackground(e.target.value);
	}
});
const setMapFullScreen = (on) => {
	const E = sampleMap.el;
	if (on) {
		sampleMap.hold = document.createElement('div');
		sampleMap.hold.style.height = E.offsetHeight + 'px';
		E.replaceWith(sampleMap.hold);
		document.body.append(E);
	} else sampleMap.hold.replaceWith(E);
	E.classList.toggle('fs', on);
	{
		const b = inMap('#mf');
		b.innerHTML = on ? ICON_CLOSE : 'Full screen';
		b.classList.toggle('ib', on);
		b.setAttribute('aria-label', on ? 'Close full screen' : 'Full screen');
	}
	const m = sampleMap.m;
	inMap('#mc').classList.toggle('nodrag', !on && sampleMap.touch);
	if (sampleMap.touch) m.dragging[on ? 'enable' : 'disable']();
	m.scrollWheelZoom[on ? 'enable' : 'disable']();
	m.invalidateSize();
	inMap('#mf').focus();
};
sampleMap.el.addEventListener('click', (e) => {
	if (e.target.closest?.('#mf')) return setMapFullScreen(!sampleMap.el.classList.contains('fs'));
	const u = e.target.dataset?.ms;
	if (!u) return;
	if (sampleMap.el.classList.contains('fs')) setMapFullScreen(false);
	sampleMap.m.closePopup();
	state.cur = u;
	saveState();
	showView('count');
});
addEventListener(
	'keydown',
	(e) => {
		if (e.key === 'Escape' && sampleMap.el.classList.contains('fs')) {
			e.stopPropagation();
			setMapFullScreen(false);
		}
	},
	true,
);
addEventListener('online', () => {
	if (sampleMap.m && sampleMap.base === 'grid' && wantedBackground() !== 'grid') setBackground(wantedBackground());
});

// ─── src/summary.js ───────────────────────────────────────────────────────────────────────────────────

// The Summary tab.

// projects side by side, as shares, with a warning when they may not be comparable
function compareProjects(q, ss, li, f, pc) {
	const d = q.map((x) => {
		const a = ss.filter((s) => s.project === x.name),
			n = a.reduce((y, s) => y + pebbleTotal(s), 0);
		return {
			x,
			a,
			n,
			l: Object.fromEntries(li.map((y) => [y.l.id, a.reduce((z, s) => z + sumCounts(s.c[y.l.id]), 0)])),
			k: SHAPE_CODES.map((_, k) => a.reduce((z, s) => z + Object.values(s.c).reduce((w, c) => w + c[k], 0), 0)),
		};
	});
	const none = q.filter((x) => !x.size),
		sizes = new Set(
			q
				.filter((x) => x.size)
				.map((x) =>
					x.size
						.toLowerCase()
						.replace(/\s|mm/g, '')
						.replace(/to|–|—/g, '-'),
				),
		),
		mx = Math.max(...d.flatMap((y) => Object.values(y.l).map((v) => pc(v, y.n))), 1),
		ms = Math.max(...d.flatMap((y) => y.k.map((v) => pc(v, y.n))), 1);
	const cell = (v, n, m) =>
		`<td style="${v ? `background:color-mix(in srgb,var(--book) ${Math.round(14 + (pc(v, n) / m) * 61)}%,var(--bg))` : ''}">${v ? f(pc(v, n)) : ''}</td>`;
	return `<h3>Compare projects</h3>${sizes.size > 1 ? `<p class="wn"><b>Different pebble sizes:</b> ${q.map((x) => escapeHtml(x.name) + ', ' + escapeHtml(x.size || 'not recorded')).join('; ')}. Lithology shares can change with size alone.</p>` : none.length ? `<p class="dim">Pebble size isn’t recorded for ${none.map((x) => escapeHtml(x.name)).join(', ')}. Add it in Setup, since shares can change with size alone.</p>` : ''}
  <div class="scroll"><table class="shp vs"><thead><tr><th>Share of pebbles</th>${d.map((y) => `<th>${escapeHtml(y.x.name)}<small>${y.a.length} sample${y.a.length === 1 ? '' : 's'}, ${y.n.toLocaleString('en-CA')} pebbles</small></th>`).join('')}</tr></thead><tbody>${li.map((y) => `<tr><th scope="row">${escapeHtml(y.l.name)}</th>${d.map((z) => cell(z.l[y.l.id], z.n, mx)).join('')}</tr>`).join('')}${SHAPE_CODES.map((_, k) => `<tr class="${k ? '' : 'vb'}"><th scope="row">${SHAPE_NAMES[k]}</th>${d.map((z) => cell(z.k[k], z.n, ms)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function renderSummary() {
	const all = visibleSamples(),
		many = shownProjects().filter((q) => all.some((s) => s.project === q.name && pebbleTotal(s))),
		ss = all.filter(pebbleTotal),
		N = ss.reduce((x, s) => x + pebbleTotal(s), 0),
		V = $('sumv'),
		pc = (v, t) => (v / t) * 100,
		f = (x) => (x < 10 && x % 1 ? x.toFixed(1) : Math.round(x)) + '%';
	if (!N) {
		V.innerHTML =
			state.f || hiddenCount()
				? filterNotice() + '<p>None of the samples showing have pebbles counted.</p>'
				: '<p>Totals for all your samples appear here once you have counted some pebbles.</p>';
		return;
	}
	const li = state.lith
		.map((l) => {
			const w = ss.map((s) => [s, pc(sumCounts(s.c[l.id]), pebbleTotal(s))]).filter((x) => x[1]),
				hi = [...w].sort((a, b) => b[1] - a[1])[0];
			return {
				l,
				n: ss.reduce((x, s) => x + sumCounts(s.c[l.id]), 0),
				in: w.length,
				hi,
				sh: SHAPE_CODES.map((_, k) => ss.reduce((x, s) => x + (s.c[l.id]?.[k] || 0), 0)),
			};
		})
		.filter((x) => x.n)
		.sort((a, b) => b.n - a.n);
	if (!li.some((x) => x.l.id === mapLithId)) mapLithId = li[0].l.id;
	const sh = SHAPE_CODES.map((_, k) => li.reduce((x, y) => x + y.sh[k], 0)),
		bar = (n, v, t, sub) =>
			`<div class="bar"><span>${escapeHtml(n)}</span><b>${v} (${f(pc(v, t))})</b><i style="width:${pc(v, t)}%"></i>${sub ? `<small>${sub}</small>` : ''}</div>`;
	const todo = [];
	all.forEach((s) => {
		const t = pebbleTotal(s),
			w = [];
		if (!s.no) w.push('no sample number');
		if (isDuplicate(s)) w.push('duplicate number');
		if (!t) w.push('not started');
		else if (targetOf(s) && t < targetOf(s)) w.push(`${t} of ${targetOf(s)} pebbles`);
		missingNotes(s).forEach((l) => w.push(l.name.toLowerCase() + ' note missing'));
		if (w.length) todo.push([s, w]);
	});
	V.innerHTML =
		filterNotice() +
		`<div id="kf"><div><b>${ss.length}${all.length > ss.length ? `<small style="font-size:20px"> of ${all.length}</small>` : ''}</b>samples counted</div><div><b>${N.toLocaleString('en-CA')}</b>pebbles</div><div><b>${Math.round(N / ss.length)}</b>pebbles per sample, on average</div><div><b>${li.length}</b>lithologies found</div></div>
  <div id="mslot"></div>
  ${many.length > 1 ? compareProjects(many, ss, li, f, pc) : ''}
  <div class="two"><div><h3>Lithology, all samples together</h3>${li.map((x) => bar(x.l.name, x.n, N, ss.length > 1 ? `In ${x.in} of ${ss.length} samples. Highest in ${escapeHtml(x.hi[0].no || 'unnumbered')}, ${f(x.hi[1])}` : '')).join('')}</div>
  <div><h3>Shape, all samples together</h3>${sh.map((v, k) => (v ? bar(SHAPE_NAMES[k], v, N) : '')).join('')}
  <h3>Compare samples</h3><label>Lithology<select id="cl">${li.map((x) => `<option value="${escapeHtml(x.l.id)}" ${x.l.id === mapLithId ? 'selected' : ''}>${escapeHtml(x.l.name)}</option>`).join('')}</select></label><p class="dim" style="margin:8px 0 4px">The longest bar is the highest share. Tap a sample to open it.</p><div id="cmp"></div></div></div>
  <h3>Shape by lithology</h3><p class="dim" style="margin-top:0">Share of each lithology’s pebbles. Small totals can swing a lot.</p><table id="shp" class="shp"><thead><tr><th>Lithology</th>${SHAPE_CODES.map((x, k) => `<th title="${SHAPE_NAMES[k]}">${x}</th>`).join('')}<th>Total</th></tr></thead><tbody>${li.map((x) => `<tr><th scope="row">${escapeHtml(x.l.name)}</th>${x.sh.map((v) => `<td style="${v ? `background:color-mix(in srgb,var(--book) ${Math.round(14 + (v / x.n) * 61)}%,var(--bg))` : ''}">${v ? Math.round(pc(v, x.n)) + '%' : ''}</td>`).join('')}<td>${x.n}</td></tr>`).join('')}</tbody></table>
  ${todo.length ? `<h3>Needs attention</h3><p class="dim" style="margin-top:0">${matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Double-click'} a sample to open it. What needs fixing is highlighted for a few seconds.</p>${todo.map(([s, w]) => `<div class="fx" data-fx="${escapeHtml(s.uid)}"><span><b class="sno" tabindex="0" role="link">${escapeHtml(s.no || 'No number')}</b><br><span class="dim">${escapeHtml(w.join(', '))}</span></span></div>`).join('')}` : ''}`;
	const cmp = () => {
		const v = ss.map((s) => [s, sumCounts(s.c[mapLithId]), pebbleTotal(s)]),
			mx = Math.max(...v.map((x) => pc(x[1], x[2]))) || 1;
		$('cmp').innerHTML = v
			.map(
				([s, n, t]) =>
					`<button class="cmp" data-o="${escapeHtml(s.uid)}"><span class="bar"><span>${escapeHtml(s.no || 'No number')}</span><b>${f(pc(n, t))} (${n} of ${t})</b>${n ? `<i style="width:${(pc(n, t) / mx) * 100}%"></i>` : ''}</span></button>`,
			)
			.join('');
	};
	cmp();
	$('cl').onchange = (e) => {
		mapLithId = e.target.value;
		cmp();
		drawMap(ss, li);
	};
	onMapLithologyChange = () => {
		$('cl').value = mapLithId;
		cmp();
	};
	$('mslot').replaceWith(sampleMap.el.classList.contains('fs') ? sampleMap.hold : sampleMap.el);
	drawMap(ss, li);
}
let attentionTimer;
function highlightProblems() {
	const s = currentSample(),
		t = pebbleTotal(s),
		a = []; // colour whatever is wrong with this sample
	if (!s.no || isDuplicate(s)) a.push(...[$('f-no'), document.querySelector('.sr[aria-current]')].filter(Boolean));
	if (!t || (targetOf(s) && t < targetOf(s))) a.push($('tot'));
	const rows = missingNotes(s)
		.map((l) => document.querySelector(`.lr[data-l="${l.id}"]`))
		.filter(Boolean);
	a.push(...rows);
	document.querySelectorAll('.att').forEach((x) => x.classList.remove('att'));
	if (a.includes($('f-no'))) $('f-no').parentNode.classList.add('att');
	a.forEach((x) => x.classList.add('att'));
	if (rows.length) {
		const C = $('scr'),
			y = rows[0].getBoundingClientRect(),
			v = C.getBoundingClientRect();
		if (y.bottom > v.bottom - 20) C.scrollTop += y.top - v.top - v.height / 2;
	}
	clearTimeout(attentionTimer);
	attentionTimer = setTimeout(() => document.querySelectorAll('.att').forEach((x) => x.classList.remove('att')), 2000);
}
$('sumv').onclick = (e) => {
	const b = e.target.closest('[data-o]');
	if (b) {
		state.cur = b.dataset.o;
		saveState();
		showView('count');
		$('scr').scrollTop = 0;
		return;
	}
	if (matchMedia('(pointer:coarse)').matches) openProblemSample(e);
};
const openProblemSample = (e) => {
	const x = e.target.closest('.fx');
	if (x) {
		openFromList(x.dataset.fx);
		highlightProblems();
	}
};
$('sumv').ondblclick = openProblemSample;
$('sumv').addEventListener('keydown', (e) => {
	if (e.key === 'Enter' && e.target.classList.contains('sno')) openProblemSample(e);
});

// ─── src/projects.js ──────────────────────────────────────────────────────────────────────────────────

// The project menu, and making, archiving and deleting projects.

/* a list of projects to tick, used by archive, delete and export */
const projectTicks = (list, on) =>
		`<div id="ckl">${list.map((q) => `<label class="ck"><input type="checkbox" data-k="${escapeHtml(q.name)}" ${on(q) ? 'checked' : ''}><span><b>${escapeHtml(q.name)}</b><span class="dim">${projectSummary(q)}${q.archived ? ', archived' : ''}</span></span></label>`).join('')}</div>`,
	tickedProjects = () => [...dialog.querySelectorAll('[data-k]:checked')].map((x) => findProject(x.dataset.k));
const projectNames = (a) => (a.length === 1 ? a[0].name : a.length + ' projects');
function openArchive() {
	openDialog(
		`<h2>Archive projects</h2><p class="dim">Tick the finished ones. They’re hidden, but every sample is kept. Untick one to bring it back.</p>${projectTicks(projectsAZ(), (q) => q.archived)}<p id="ke" role="status" style="font-weight:600"></p><div class="row"><button class="b p" id="kk">Save</button><button class="b" id="kx">Cancel</button></div>`,
	);
	const upd = () => {
		const t = tickedProjects(),
			none = t.length === state.projects.length,
			same = state.projects.every((q) => q.archived === t.includes(q));
		$('ke').textContent = none ? 'Keep at least one project unarchived.' : '';
		$('kk').disabled = none || same;
	};
	upd();
	$('ckl').onchange = upd;
	$('kx').onclick = leaveDialog;
	$('kk').onclick = () => {
		const t = tickedProjects();
		toggleArchived(state.projects.filter((q) => q.archived !== t.includes(q)));
	};
}
// archives each of these, or brings it back if it was archived
function toggleArchived(ch) {
	{
		const sc = state.sc,
			cp = state.cp;
		const flip = () =>
			ch.forEach((q) => {
				q.archived = !q.archived;
				touchProject(q);
			});
		closeDialog();
		flip();
		const keep = sc && sc.filter((n) => !findProject(n).archived);
		state.cp = findProject(cp).archived ? state.projects.find((q) => !q.archived).name : cp;
		showProjects(sc === null ? null : keep.length ? keep : [state.cp]);
		const a = ch.filter((q) => q.archived),
			b = ch.filter((q) => !q.archived);
		toast(
			[a.length && `Archived ${projectNames(a)}.`, b.length && `Brought back ${projectNames(b)}.`].filter(Boolean).join(' '),
			'Undo',
			() => {
				flip();
				state.cp = cp;
				showProjects(sc);
			},
		);
	}
}
function openDeleteProjects(pre) {
	if (!pre)
		openDialog(
			`<h2>Delete projects</h2><p class="dim">Deleting removes a project and its samples from every device${state.sh ? ' and the Google Sheet' : ''}. To hide a finished one instead, archive it.</p>${projectTicks(projectsAZ(), () => false)}<div class="row"><button class="b p" id="kk" disabled>Delete</button><button class="b" id="kx">Cancel</button></div>`,
		);
	const count = (t) => t.reduce((x, q) => x + samplesInProject(q.name).filter(isUsed).length, 0);
	if (!pre) {
		$('kx').onclick = leaveDialog;
		$('ckl').onchange = () => {
			const t = tickedProjects();
			$('kk').disabled = !t.length;
			$('kk').textContent = t.length ? 'Delete ' + (t.length === 1 ? '1 project' : t.length + ' projects') : 'Delete';
		};
	}
	const go2 = (t) => {
		const mine = state.samples.filter((s) => t.includes(findProject(s.project))),
			sc = state.sc,
			cp = state.cp;
		closeDialog();
		state.projects = state.projects.filter((q) => !t.includes(q));
		t.forEach((q) => (state.del['p:' + q.name.toLowerCase()] = Math.max(Date.now(), q.u + 1)));
		if (!state.projects.some((q) => !q.archived))
			state.projects.push(
				newProjectRecord(findProject(DEFAULT_PROJECT) || t.some((q) => q.name === DEFAULT_PROJECT) ? 'New project' : DEFAULT_PROJECT, {
					u: Date.now(),
				}),
			);
		if (!findProject(state.cp) || currentProject().archived) state.cp = state.projects.find((q) => !q.archived).name;
		if (state.sc) state.sc = state.sc.filter(findProject);
		deleteSamples(mine);
		showProjects(state.sc === null ? null : state.sc.length ? state.sc : [state.cp]);
		toast(`Deleted ${projectNames(t)}.`, 'Undo', () => {
			t.forEach((q) => {
				const k = 'p:' + q.name.toLowerCase();
				q.u = Math.max(Date.now(), (state.del[k] || 0) + 1);
				delete state.del[k];
				if (!findProject(q.name)) state.projects.push(q);
			});
			mine.filter(isUsed).forEach((s) => {
				s.u = Math.max(Date.now(), (state.del[s.uid] || 0) + 1);
				delete state.del[s.uid];
				state.samples.push(s);
			});
			state.cp = cp;
			state.ch = Date.now();
			saveState();
			renderStatus();
			queueSave();
			showProjects(sc);
		});
	};
	const sure = (t) => {
		const n = count(t);
		if (!n) return go2(t);
		openDialog(
			`<h2>Delete ${escapeHtml(t.length === 1 ? t[0].name : t.length + ' projects')}?</h2><p>This also deletes ${n === 1 ? 'the 1 sample' : `all ${n} samples`} in ${t.length === 1 ? 'it' : 'them'}.${t.length > 1 ? ' ' + escapeHtml(t.map((q) => q.name).join(', ')) + '.' : ''}</p><div class="row"><button class="b p" id="ky">Delete ${n === 1 ? 'project and sample' : (t.length === 1 ? 'project' : 'projects') + ' and samples'}</button><button class="b" id="kz">Keep ${t.length === 1 ? 'it' : 'them'}</button></div>`,
		);
		$('ky').onclick = () => go2(t);
		$('kz').onclick = leaveDialog;
	};
	if (pre) sure(pre);
	else $('kk').onclick = () => sure(tickedProjects());
}
/* the switcher */
let projectClickTimer;
function openProjects(was) {
	backTo = null;
	const row = (q) => {
		const a = samplesInProject(q.name).filter(isUsed),
			n = a.reduce((x, s) => x + pebbleTotal(s), 0),
			on = isOnlyProject(q);
		return `<div class="pjr ${on ? 'on' : ''}"><input type="checkbox" data-t="${escapeHtml(q.name)}" aria-label="Tick ${escapeHtml(q.name)} to compare" ${(was || (state.sc?.length > 1 ? state.sc : [])).includes(q.name) ? 'checked' : ''}><button data-p="${escapeHtml(q.name)}" ${on ? 'aria-current="true"' : ''}><b>${escapeHtml(q.name)}</b>${activeLabel(q)}<span class="dim">${a.length ? `${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles` : 'No samples yet'}</span></button></div>`;
	};
	const live = projectsAZ().filter((q) => !q.archived),
		old = projectsAZ().filter((q) => q.archived);
	openDialog(
		`<h2>Projects</h2><p class="dim">Choose one to work in${wideScreen.matches ? ', or double-click it to change its settings' : ''}. Tick some to compare, archive or delete them.</p><div id="pjl">${live.map(row).join('')}${live.length > 1 ? `<div class="pjr ${state.sc === null ? 'on' : ''}"><i></i><button data-all="1"><b>All projects</b><span class="dim">Everything that isn’t archived</span></button></div>` : ''}${old.length ? `<details ${state.sc?.some((x) => findProject(x)?.archived) ? 'open' : ''}><summary>Archived (${old.length})</summary>${old.map(row).join('')}</details>` : ''}</div><div class="row"><button class="b p" id="pjs" hidden></button><button class="b" id="pjw">New project</button><button class="b ib" id="pja"></button><button class="b ib" id="pjd"></button></div>`,
	);
	const ticks = () => [...dialog.querySelectorAll('[data-t]:checked')].map((x) => x.dataset.t),
		sub = (f) => {
			const t = ticks();
			backTo = () => openProjects(t);
			f();
		},
		upd = () => {
			const n = ticks().length;
			$('pjs').hidden = n < 2;
			$('pjs').textContent = `Show these ${n} together`;
			const t = ticks().map(findProject);
			const ib = (b, i, w) => {
				b.innerHTML = i + (n ? ` <span class="ct">${n}</span>` : '');
				b.title = w;
				b.setAttribute('aria-label', w + (n ? ' ' + n : ''));
			};
			ib($('pja'), ICON_ARCHIVE, n && t.every((q) => q.archived) ? 'Bring back' : 'Archive');
			ib($('pjd'), ICON_TRASH, 'Delete');
		};
	upd();
	$('pjl').onchange = upd;
	$('pjl').onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		const to = () => {
			closeDialog();
			showProjects(b.dataset.all ? null : [b.dataset.p]);
		};
		clearTimeout(projectClickTimer);
		if (b.dataset.all || !e.detail || !matchMedia('(hover:hover) and (pointer:fine)').matches) return to();
		if (e.detail > 1) return sub(() => openEditProject(findProject(b.dataset.p)));
		projectClickTimer = setTimeout(() => {
			if (b.isConnected && dialog.open) to();
		}, 230);
	}; /* waits a moment in case it is a double-click */
	$('pjs').onclick = () => {
		const t = ticks();
		closeDialog();
		showProjects(t);
	};
	$('pjw').onclick = () => sub(openNewProject);
	$('pja').onclick = () => {
		const t = ticks().map(findProject),
			l = t.filter((q) => !q.archived);
		if (!t.length) return sub(openArchive);
		if (l.length && l.length === live.length) return toast('Keep at least one project unarchived.');
		toggleArchived(l.length ? l : t);
	};
	$('pjd').onclick = () => {
		const t = ticks().map(findProject);
		sub(() => openDeleteProjects(t.length ? t : null));
	};
}
function openEditProject(q) {
	if (currentView === 'setup') {
		openProjectName = null;
		renderProjectList();
	}
	openDialog(
		`<h2>Edit project</h2><div class="pe" style="border:0;margin-top:10px">${projectFields(q)}</div><div class="row"><button class="b p" id="ez">Done</button></div>`,
	);
	dialog.onchange = (e) => {
		projectFieldHandlers[e.target.id]?.(e);
		if (currentView === 'setup') renderProjectList();
	};
	$('ez').onclick = () => {
		const b = backTo;
		closeDialog();
		showView(currentView);
		b?.();
	};
}
function openNewProject() {
	const c = currentProject();
	openDialog(
		`<h2>New project</h2><div class="fg" style="margin-top:12px"><label>Project name<input id="n-n" autocomplete="off"></label><label>Logged by<input id="n-b" autocomplete="off" value="${escapeHtml(c.by)}"></label><label>Sample prefix<input id="n-p" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="For example TS-27-"></label><label>Pebbles per sample<input id="n-t" type="number" min="0" inputmode="numeric" value="${c.target || ''}"></label><label>Pebble size counted<input id="n-s" autocomplete="off" value="${escapeHtml(c.size)}" placeholder="For example 10 to 30 mm"></label></div><p class="dim">Your other projects stay as they are. The lithology list is shared by all of them, so results can be compared.</p><div class="row"><button class="b p" id="n-k">Create project</button><button class="b" id="n-x">Cancel</button></div>`,
	);
	if (matchMedia('(pointer:fine)').matches) $('n-n').focus();
	$('n-x').onclick = leaveDialog;
	const go2 = () => {
		const n = $('n-n').value.trim();
		if (!n) return fieldError($('n-n'), 'Give the project a name.');
		if (findProject(n)) return fieldError($('n-n'), `${findProject(n).name} is already a project. Choose another name.`);
		delete state.del['p:' + n.toLowerCase()];
		const q = newProjectRecord(n, {
			by: $('n-b').value.trim(),
			prefix: $('n-p').value.trim(),
			target: Math.max(0, parseInt($('n-t').value) || 0),
			size: $('n-s').value.trim(),
		});
		state.projects.push(q);
		touchProject(q);
		closeDialog();
		showProjects([n], 'count');
		const s = currentSample();
		if (q.prefix && !isUsed(s)) {
			s.no = nextSampleNumber();
			s.auto = 1;
			touchSample(s);
			renderCount();
		}
		toast(`${n} is ready.`);
	};
	$('n-k').onclick = go2;
	$('n-n').onkeydown = (e) => {
		if (e.key === 'Enter') go2();
	};
}
$('pj').onclick = () => openProjects();

// ─── src/excel.js ─────────────────────────────────────────────────────────────────────────────────────

// Excel and CSV files: making them, and merging one back in. In the workbook, Samples and Counts are the data and the
// other sheets are formulas on top of them. Every sheet but Form is an Excel table.

function openExport() {
	const w = projectsAZ().filter((q) => samplesInProject(q.name).some(isUsed)),
		of = (x) => orderedSamples(x.name).filter(isUsed),
		vs = shownProjects();
	if (!w.length) return toast('There are no samples to export yet.');
	let one = true;
	openDialog(
		`<h2>Export to Excel</h2>${projectTicks(w, (q) => vs.includes(q) || w.length === 1)}${w.length > 1 ? '<button class="mr" id="ea"></button>' : ''}<div id="eo"><label class="rb"><input type="radio" name="em" value="1" checked>One file, with a Project column</label><label class="rb"><input type="radio" name="em" value="">A separate file for each project</label></div><p id="en" role="status" class="dim" style="overflow-wrap:anywhere"></p><div class="row"><button class="b p" id="ek">Export</button><button class="b" id="ex">Cancel</button></div>`,
	);
	const nm = (t) =>
		'Pebble counts - ' +
		(t.length === 1 ? safeFileName(t[0].name) : t.length === w.length ? 'all projects' : t.length + ' projects') +
		'.xlsx';
	const upd = () => {
		const t = tickedProjects();
		$('eo').hidden = t.length < 2;
		$('ek').disabled = !t.length;
		if ($('ea')) $('ea').textContent = t.length === w.length ? 'Untick all' : 'Tick all';
		$('en').textContent = !t.length
			? 'Tick at least one project.'
			: one || t.length < 2
				? 'Saves as ' + nm(t)
				: `Saves ${t.length} files, such as ${nm([t[0]])}. Your browser may ask to allow several downloads.`;
	};
	upd();
	dialog.querySelectorAll('[name=em]').forEach(
		(x) =>
			(x.onchange = () => {
				one = !!x.value;
				upd();
			}),
	);
	$('ckl').onchange = upd;
	if ($('ea'))
		$('ea').onclick = () => {
			const all = tickedProjects().length < w.length;
			dialog.querySelectorAll('[data-k]').forEach((x) => (x.checked = all));
			upd();
		};
	$('ex').onclick = closeDialog;
	$('ek').onclick = async () => {
		const t = tickedProjects(),
			at = state.ch;
		closeDialog();
		if (one || t.length < 2) await downloadWorkbook(t.flatMap(of), nm(t));
		else
			for (const x of t) {
				await downloadWorkbook(of(x), nm([x]));
				await new Promise((r) => setTimeout(r, 500));
			}
		if (t.length === w.length && state.ch === at && window.ExcelJS) {
			state.saved = at;
			saveState();
			renderStatus();
		}
	};
}
$('x-d').onclick = openExport;
/* Each data sheet holds one Excel table, so formulas can use names instead of cell addresses, such as Counts[Total].
   A file has to spell out "this row" in full: Samples[[#This Row],[ID]]. Excel shows that as [@ID]. */
const columnName = (c) => String(c).replace(/['#@[\]]/g, "'$&"); // these mean something in a formula
const inThisRow = (table, c, to) => `${table}[[#This Row],[${columnName(c)}]${to ? `:[${columnName(to)}]` : ''}]`;
const inHeader = (table, c) => `${table}[[#Headers],[${columnName(c)}]]`;
// A table can't have two columns with the same name, whatever their capitals
function uniqueNames(names, taken) {
	const used = new Set(taken.map((x) => x.toLowerCase()));
	return names.map((name) => {
		let n = name;
		for (let i = 2; used.has(n.toLowerCase()); i++) n = `${name} (${i})`;
		used.add(n.toLowerCase());
		return n;
	});
}
function buildWorkbook(ss = state.samples.filter(isUsed)) {
	const wb = new ExcelJS.Workbook(),
		F = { name: 'Calibri', size: 11 },
		li = state.lith.filter((l) => l.name),
		N = Math.max(2, ss.length + 1);
	const fm = wb.addWorksheet('Form', {
		pageSetup: { fitToPage: true, fitToWidth: 1, fitToHeight: 1, orientation: 'portrait', horizontalCentered: true },
	});
	const sm = wb.addWorksheet('Samples'),
		ct = wb.addWorksheet('Counts'),
		lc = wb.addWorksheet('Lithology counts'),
		lp = wb.addWorksheet('Lithology percent'),
		ll = wb.addWorksheet('Lithologies');
	// columns: [heading, width]
	const addTable = (w, name, columns, rows, height = 32) => {
		w.addTable({
			name,
			ref: 'A1',
			headerRow: true,
			style: { theme: 'TableStyleLight1', showRowStripes: true },
			columns: columns.map(([c]) => ({ name: c, filterButton: true })),
			rows: rows.length ? rows : [columns.map(() => null)], // a table needs at least one row
		});
		columns.forEach(([, width], i) => (w.getColumn(i + 1).width = width));
		const r = w.getRow(1);
		r.height = height;
		r.eachCell((c) => {
			c.font = { ...F, bold: true };
			c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFCF1F' } };
			c.alignment = { wrapText: true, vertical: 'middle' };
		});
		w.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];
	};
	const by = (s, k) => Object.entries(s.c).reduce((x, [id, a]) => (findLithology(id)?.name ? x + a[k] : x), 0),
		first = SHAPE_CODES[0],
		last = SHAPE_CODES.at(-1),
		shapes = SHAPE_CODES.map((c) => [c, 9]),
		rows = [];
	ss.forEach((s) =>
		li.forEach((l) => {
			if (sumCounts(s.c[l.id]) || s.n[l.id]) rows.push([s, l]);
		}),
	);
	// numbers can repeat between projects, so everything is matched on the hidden ID
	const multi = new Set(ss.map((s) => s.project)).size > 1,
		// what the Form's list shows. Two samples with the same number still need a line each
		labels = uniqueNames(
			ss.map((s) => (s.no || 'Not numbered') + (multi ? ', ' + s.project : '')),
			[],
		);
	addTable(
		sm,
		'Samples',
		[
			['Sample no.', 16],
			['Project', 28],
			['Date logged', 13],
			['Logged by', 16],
			['Total pebbles', 11],
			...shapes,
			['Remarks', 44],
			['ID', 8],
			['Last edited', 8],
			['Label', 8],
			['Easting', 12],
			['Northing', 12],
			['Zone', 10],
			['Latitude', 12],
			['Longitude', 12],
			['Datum', 10],
			['All counted', 12],
			['Date collected', 13],
		],
		ss.map((s, i) => [
			s.no,
			s.project,
			s.date ? new Date(s.date + 'T00:00:00Z') : null,
			s.by,
			{ formula: `SUM(${inThisRow('Samples', first, last)})`, result: pebbleTotal(s) },
			...SHAPE_CODES.map((c, k) => ({
				formula: `SUMIFS(Counts[${c}],Counts[Sample ID],${inThisRow('Samples', 'ID')})`,
				result: by(s, k),
			})),
			s.remarks,
			s.uid,
			s.u,
			labels[i],
			...(s.geo
				? s.geo.z
					? [+s.geo.x, +s.geo.y, s.geo.z, null, null, s.geo.d]
					: [null, null, null, +s.geo.y, +s.geo.x, s.geo.d]
				: Array(6).fill(null)),
			s.all ? 'yes' : null,
			s.coll ? new Date(s.coll + 'T00:00:00Z') : null,
		]),
	);
	for (let r = 2; r <= N; r++) {
		sm.getCell('C' + r).numFmt = sm.getCell('V' + r).numFmt = 'yyyy-mm-dd';
		sm.getCell('K' + r).alignment = { wrapText: true, vertical: 'top' };
	}
	addTable(
		ct,
		'Counts',
		[
			['Sample no.', 16],
			['Lithology', 30],
			...shapes,
			['Total', 9],
			['Comments', 40],
			['Project', 28],
			['Sample ID', 8],
			['Row key', 8],
			['Lithology ID', 8],
		],
		rows.map(([s, l]) => {
			const a = s.c[l.id] || [0, 0, 0, 0, 0];
			return [
				s.no,
				l.name,
				...a,
				{ formula: `SUM(${inThisRow('Counts', first, last)})`, result: sumCounts(a) },
				s.n[l.id] || null,
				s.project,
				s.uid,
				{ formula: `${inThisRow('Counts', 'Sample ID')}&"|"&${inThisRow('Counts', 'Lithology')}`, result: s.uid + '|' + l.name },
				l.id,
			];
		}),
	);
	for (const c of [12, 13, 14]) sm.getColumn(c).hidden = true;
	for (const c of [11, 12, 13]) ct.getColumn(c).hidden = true;
	// The two wide sheets look everything up by ID, so they stay right when they're sorted
	const names = uniqueNames(
			li.map((l) => l.name),
			['Sample no.', 'Total', 'Project', 'ID'],
		),
		shared = (l) => li.some((x) => x !== l && x.name.toLowerCase() === l.name.toLowerCase()),
		// By name, unless SUMIFS would read the name as something else (such as >25 % mafic) or the heading had to differ
		matchLithology = (l, heading, nameCell) =>
			heading !== l.name || shared(l) || /^[<>=]|[*?~]/.test(l.name) ? `Counts[Lithology ID],"${l.id}"` : `Counts[Lithology],${nameCell}`,
		sampleOf = (table, c) => `INDEX(Samples[${c}],MATCH(${inThisRow(table, 'ID')},Samples[ID],0))`,
		countOf = (table, l, heading) =>
			`SUMIFS(Counts[Total],Counts[Sample ID],${inThisRow(table, 'ID')},${matchLithology(l, heading, inHeader(table, heading))})`,
		wide = [['Sample no.', 16], ['Total', 9], ...names.map((n) => [n, 15]), ['Project', 28], ['ID', 8]];
	for (const [w, table, percent] of [
		[lc, 'LithologyCounts'],
		[lp, 'LithologyPercent', true],
	]) {
		const total = inThisRow(table, 'Total');
		addTable(
			w,
			table,
			wide,
			ss.map((s) => {
				const t = pebbleTotal(s);
				return [
					{ formula: sampleOf(table, 'Sample no.') + '&""', result: s.no },
					{ formula: sampleOf(table, 'Total pebbles'), result: t },
					...li.map((l, j) => {
						const n = sumCounts(s.c[l.id]),
							f = countOf(table, l, names[j]);
						return percent ? { formula: `IF(${total}=0,0,${f}/${total})`, result: t ? n / t : 0 } : { formula: f, result: n };
					}),
					{ formula: sampleOf(table, 'Project'), result: s.project },
					s.uid,
				];
			}),
			48,
		);
		w.getColumn(li.length + 4).hidden = true;
		for (let r = 2; r <= N; r++)
			for (let c = 2; c < li.length + 3; c++) {
				w.getRow(r).getCell(c).alignment = { horizontal: 'right' };
				if (c > 2) w.getRow(r).getCell(c).numFmt = percent ? '0.0%;-0.0%;"–"' : '0;-0;"–"';
			}
	}
	addTable(
		ll,
		'Lithologies',
		[
			['ID', 14],
			['Code', 10],
			['Lithology', 32],
			['Comment reminder', 26],
			['Hidden', 10],
			['Notes', 60],
		],
		li.map((l) => [l.id, l.code, l.name, l.ask, l.off ? 'yes' : '', l.tip || '']),
	);
	// Form: the paper sheet, filled for whichever sample is picked in C3
	const s = ss.find((x) => x.uid === state.cur) || ss.at(-1),
		lk = (c, text = '&""') => `IFERROR(INDEX(Samples[${c}],MATCH($C$3,Samples[Label],0))${text},"")`;
	fm.columns = [32, 8, 8, 8, 8, 8, 9, 40].map((width) => ({ width }));
	fm.getCell('A1').value = 'Pebble counts';
	fm.getCell('A1').font = { ...F, bold: true, size: 16 };
	fm.getCell('A2').value = 'Pick a sample number in the yellow cell to fill this page.';
	fm.getCell('A2').font = { ...F, italic: true, color: { argb: 'FF5B5D61' } };
	const put = (a, v, b) => {
		const c = fm.getCell(a);
		c.value = v;
		if (b) c.font = { ...F, bold: true, italic: true };
	};
	put('A3', 'Sample no.:', 1);
	fm.mergeCells('C3:F3');
	put('C3', s ? labels[ss.indexOf(s)] : '');
	put('J3', { formula: lk('ID'), result: s?.uid || '' });
	fm.getColumn(10).hidden = true;
	fm.getCell('C3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFCF1F' } };
	fm.getCell('C3').font = { ...F, bold: true };
	if (s) fm.getCell('C3').dataValidation = { type: 'list', allowBlank: true, formulae: [`Samples!$N$2:$N$${N}`] };
	put('A4', 'Project:', 1);
	fm.mergeCells('C4:F4');
	put('C4', { formula: lk('Project'), result: s?.project || '' });
	put('G3', 'Date:', 1);
	put('H3', { formula: lk('Date logged', ''), result: s?.date ? new Date(s.date + 'T00:00:00Z') : '' });
	fm.getCell('H3').numFmt = 'yyyy-mm-dd;;'; // nothing when there's no date
	fm.getCell('H3').alignment = { horizontal: 'left' };
	put('G4', 'Logged by:', 1);
	put('H4', { formula: lk('Logged by'), result: s?.by || '' });
	const thin = { style: 'thin' },
		box = { top: thin, left: thin, bottom: thin, right: thin };
	fm.getRow(6).values = ['Lithology', ...SHAPE_CODES, 'Totals', 'Comments'];
	fm.getRow(6).eachCell((c) => {
		c.font = { ...F, bold: true };
		c.border = { ...box, bottom: { style: 'medium' } };
		c.alignment = { horizontal: 'center' };
	});
	li.forEach((l, i) => {
		const r = i + 7,
			a = s?.c[l.id] || [0, 0, 0, 0, 0],
			R = fm.getRow(r);
		R.values = [
			l.name,
			...SHAPE_CODES.map((c, k) => ({
				formula: `SUMIFS(Counts[${c}],Counts[Sample ID],$J$3,${matchLithology(l, l.name, '$A' + r)})`,
				result: a[k],
			})),
			{ formula: `SUM(B${r}:F${r})`, result: sumCounts(a) },
			{ formula: `IFERROR(INDEX(Counts[Comments],MATCH($J$3&"|"&$A${r},Counts[Row key],0))&"","")`, result: s?.n[l.id] || '' },
		];
		for (let c = 1; c < 9; c++) {
			const x = R.getCell(c);
			x.border = box;
			if (c === 1) x.font = { ...F, italic: true };
			else if (c < 8) {
				x.numFmt = '0;-0;;@';
				x.alignment = { horizontal: 'center' };
			} else x.alignment = { wrapText: true };
		}
	});
	const T = li.length + 7;
	fm.getRow(T).values = [
		'Totals',
		...[...'BCDEFG'].map((c, k) => ({ formula: `SUM(${c}7:${c}${T - 1})`, result: s ? (k < 5 ? by(s, k) : pebbleTotal(s)) : 0 })),
	];
	for (let c = 1; c < 9; c++) {
		const x = fm.getRow(T).getCell(c);
		x.font = { ...F, bold: true };
		x.border = { ...box, top: { style: 'double' } };
		x.alignment = { horizontal: c === 1 ? 'right' : 'center' };
	}
	put('A' + (T + 2), 'Remarks:', 1);
	fm.mergeCells(`B${T + 2}:H${T + 2}`);
	put('B' + (T + 2), { formula: lk('Remarks'), result: s?.remarks || '' });
	return wb;
}
const cellValue = (c) => {
	const v = c?.value;
	return v == null
		? ''
		: v.richText
			? v.richText.map((x) => x.text).join('')
			: typeof v === 'object' && !(v instanceof Date)
				? (v.result ?? v.text ?? '')
				: v;
};
function worksheetRows(w) {
	const h = {};
	w.getRow(1).eachCell((c, i) => (h[String(cellValue(c)).trim()] = i));
	const o = [];
	w.eachRow((r, i) => {
		if (i > 1)
			o.push((k) => {
				const c = h[k] || h[OLD_HEADERS[k]];
				return c ? cellValue(r.getCell(c)) : '';
			});
	});
	return o;
}
const importWorkbook = async (buf) => {
	const had = new Set(state.samples.map((s) => s.uid)),
		n = await mergeWorkbook(buf),
		x = state.samples.find((s) => !had.has(s.uid) && isUsed(s));
	if (x && !state.samples.some((s) => !had.has(s.uid) && isUsed(s) && inScope(s))) showProjects([x.project]);
	return n;
};
async function mergeWorkbook(buf) {
	completedIds = undefined; // merge a workbook in: newest edit of each sample wins, ties go to the file
	if (!(await excelReady())) throw new Error('no-excel');
	const wb = new ExcelJS.Workbook();
	await wb.xlsx.load(buf);
	const a = wb.getWorksheet('Samples'),
		b = wb.getWorksheet('Counts'),
		c = wb.getWorksheet('Lithologies');
	if (!a || !b) throw Error('not-ours');
	return mergeSamples(worksheetRows(a), worksheetRows(b), c && worksheetRows(c));
}
let completedIds; // which samples the Sheet says are all counted; null if it doesn't say, undefined for a workbook
function mergeSamples(a, b, c, all) {
	if (c)
		c.forEach((g) => {
			const id = String(g('ID')),
				name = String(g('Lithology')).trim();
			if (!name) return;
			const l = findLithology(id);
			if (l) {
				if (!l.name) Object.assign(l, { name, code: String(g('Code')), ask: String(g('Comment reminder')) });
				if (!l.tip) l.tip = String(g('Notes') || g('Lab notes'));
			} else if (!state.lith.some((x) => x.name.toLowerCase() === name.toLowerCase()))
				state.lith.push({
					id: id || 'X' + newId(),
					code: String(g('Code')),
					name,
					ask: String(g('Comment reminder')),
					off: g('Hidden') === 'yes',
					tip: String(g('Notes') || g('Lab notes')),
				});
		});
	const inn = [];
	a.forEach((g) => {
		const no = String(g('Sample no.')).trim(),
			id = String(g('ID'));
		if (!no && !id) return;
		inn.push(
			newSample({
				uid: id || newId(),
				no,
				project: String(g('Project')),
				coll: toIsoDate(g('Date collected')),
				date: toIsoDate(g('Date logged') || g('Date')),
				by: String(g('Logged by')),
				remarks: String(g('Remarks')),
				u: +g('Last edited') || 1,
			}),
		);
		const q =
			fromCoordinateSystem(g('Easting or longitude'), g('Northing or latitude'), g('Coordinate system')) ||
			makeCoordinates(g('Easting'), g('Northing'), g('Zone') || g('UTM zone') || 'x', g('Datum')) ||
			makeCoordinates(g('Longitude'), g('Latitude'), undefined, g('Datum'));
		if (q) inn.at(-1).geo = q;
		inn.at(-1).all = completedIds === undefined ? g('All counted') === 'yes' : completedIds ? completedIds.has(id) : null;
	});
	const byId = new Map(inn.map((x) => [x.uid, x]));
	b.forEach((g) => {
		const no = String(g('Sample no.')).trim(),
			id = String(g('Sample ID')),
			name = String(g('Lithology')).trim();
		if (!name) return;
		const s = id ? byId.get(id) : inn.find((x) => x.no === no);
		if (!s) return;
		let l = state.lith.find((x) => x.name.toLowerCase() === name.toLowerCase()) || findLithology(String(g('Lithology ID')));
		if (!l) {
			l = { id: 'X' + newId(), code: '', name, ask: '', off: false };
			state.lith.push(l);
		}
		const p = s.c[l.id] || [0, 0, 0, 0, 0];
		s.c[l.id] = SHAPE_CODES.map((h, k) => p[k] + Math.max(0, Math.round(+g(h) || 0)));
		const n = String(g('Comments'));
		if (n) s.n[l.id] = n;
	});
	inn.forEach((s) => (s.project = getProject(s.project).name));
	let n = 0;
	for (const s of inn) {
		if (state.del[s.uid] >= s.u) continue;
		const i = state.samples.findIndex((x) => x.uid === s.uid);
		if (s.all === null && i >= 0 && s.u === state.samples[i].u) s.all = state.samples[i].all;
		if (s.all) s.all = 1;
		else delete s.all;
		if (i < 0) {
			state.samples.push(s);
			n++;
		} else if (s.u >= state.samples[i].u) state.samples[i] = s;
	}
	// nothing here yet: open the project that was worked on last
	if (n && !samplesInScope().some(isUsed)) {
		const m = state.samples.filter((s) => isUsed(s) && !getProject(s.project).archived).sort((x, y) => y.u - x.u)[0];
		if (m) {
			state.cp = m.project;
			state.sc = [m.project];
		}
	}
	if (n && !isUsed(currentSample())) {
		const f = countList().find(isUsed);
		if (f) state.cur = f.uid;
	}
	settleState();
	state.samples = [...state.samples.filter(isUsed), ...state.samples.filter((s) => !isUsed(s))];
	state.ch = Date.now();
	saveState();
	return n;
}
// ExcelJS is big, so it loads after the page. Waits for it, and asks for it again if it didn't arrive. True once it's there.
async function excelReady() {
	if (!window.ExcelJS && document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
	const tag = document.querySelector('script[src*="exceljs"]');
	if (!window.ExcelJS && tag)
		await new Promise((r) => {
			const again = document.createElement('script');
			again.src = tag.src;
			again.onload = again.onerror = r;
			document.head.append(again);
		});
	return !!window.ExcelJS;
}
const workbookName = () => 'Pebble counts.xlsx';
async function saveWorkbookFile(wb, fn) {
	return saveFile(
		new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
		fn,
	);
}
async function saveFile(b, fn) {
	try {
		if (window.claude?.use) {
			const d = await claude.use('downloads');
			if (!d) {
				toast('Downloads are not available in this view. Use the HTML file instead.');
				return false;
			}
			await d.save({ filename: fn, data: b });
		} else {
			const a = document.createElement('a');
			a.href = URL.createObjectURL(b);
			a.download = fn;
			a.click();
			setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
		}
		return true;
	} catch (e) {
		console.warn(e);
		toast('The file was not saved.');
		return false;
	}
}
async function downloadWorkbook(ss, fn) {
	if (!(await excelReady())) return toast('The Excel part did not load. Go online and reopen the tool.');
	return saveWorkbookFile(buildWorkbook(ss), fn);
}
// CSV: a row for each lithology in each sample, so one sample and all of them look the same
const buildCsv = (ss) => {
	const q = (v) => {
			v = String(v ?? '');
			if (/^[=+\-@\t]/.test(v) && isNaN(v)) v = "'" + v; // Excel would run it as a formula
			return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
		},
		o = [
			[
				'Sample number',
				'Project',
				'Date collected',
				'Date logged',
				'Logged by',
				'Lithology code',
				'Lithology',
				...SHAPE_NAMES,
				'Total',
				'Share of sample (%)',
				'Comments',
				'Sample total',
				'Easting',
				'Northing',
				'Zone',
				'Latitude',
				'Longitude',
				'Datum',
				'Remarks',
			],
		];
	ss.forEach((s) => {
		const t = pebbleTotal(s),
			g = s.geo;
		state.lith.forEach((l) => {
			const a = s.c[l.id] || [0, 0, 0, 0, 0],
				n = sumCounts(a);
			if (n || s.n[l.id])
				o.push([
					s.no,
					s.project,
					s.coll,
					s.date,
					s.by,
					l.code,
					l.name,
					...a,
					n,
					t ? +((n / t) * 100).toFixed(1) : '',
					s.n[l.id],
					t,
					...(g ? (g.z ? [g.x, g.y, g.z, '', '', g.d] : ['', '', '', g.y, g.x, g.d]) : Array(6).fill('')),
					s.remarks,
				]);
		});
	});
	return '\uFEFF' + o.map((x) => x.map(q).join(',')).join('\r\n') + '\r\n';
};
$('dlc').onclick = () => {
	const a = visibleSamples().filter(pebbleTotal),
		s = currentSample(),
		k = state.samples.filter((x) => selectedIds.has(x.uid) && pebbleTotal(x)),
		pb = (x) => {
			const n = x.reduce((y, z) => y + pebbleTotal(z), 0);
			return `${n.toLocaleString('en-CA')} pebble${n === 1 ? '' : 's'}`;
		};
	openDialog(
		`<h2>Download CSV</h2><p class="dim">One row for each lithology in a sample. It opens in Excel or Google Sheets.</p><div class="po"><button class="b p" id="p1" ${pebbleTotal(s) ? '' : 'disabled'}>This sample<small>${escapeHtml(s.no || 'No sample number')}, ${pebbleTotal(s) ? pb([s]) : 'no pebbles counted yet'}</small></button>${k.length > 1 ? `<button class="b" id="p4">The ${k.length} samples you picked<small>${pb(k)}</small></button>` : ''}<button class="b" id="p2" ${a.length ? '' : 'disabled'}>${allSamplesLabel()}<small>${a.length ? `${state.f ? escapeHtml(filterLabel()) + ': ' : ''}${a.length} sample${a.length === 1 ? '' : 's'}, ${pb(a)}` : 'No samples have pebbles counted yet'}</small></button></div><div class="row"><button class="b" id="p3">Cancel</button></div>`,
	);
	const to = (x, n) => () => {
		closeDialog();
		saveFile(new Blob([buildCsv(x)], { type: 'text/csv;charset=utf-8' }), 'Pebble counts - ' + safeFileName(n) + '.csv');
	};
	$('p1').onclick = to([s], s.no || 'sample');
	$('p2').onclick = to(a, scopeName() + (state.f ? ', ' + filterLabel() : ''));
	$('p3').onclick = closeDialog;
	if ($('p4')) $('p4').onclick = to(k, k.length + ' samples');
};

// ─── src/file-link.js ─────────────────────────────────────────────────────────────────────────────────

// Saving by itself to an Excel file on the computer (Chrome and Edge only), and the line in Setup that says how saving is going.

let linkedFile = null,
	filePermitted = false,
	fileModified = 0,
	fileBusy = false,
	fileAgain = false,
	fileError = '',
	fileTimer;
const canLinkFile = self === topWindow() && 'showSaveFilePicker' in window;
function topWindow() {
	try {
		return window.top;
	} catch {
		return null;
	}
}
const hasUnsavedChanges = () => state.ch > state.saved && state.samples.some(isUsed);
const saveSettingsKey = () => JSON.stringify([state.sh, sheetError, linkedFile?.name, filePermitted, fileError]);
function renderStatus() {
	let t;
	if (
		currentView === 'setup' &&
		!dialog.open &&
		$('sv').innerHTML &&
		saveSettingsKey() !== lastSaveSettingsKey &&
		!$('sv').contains(document.activeElement?.matches('input') ? document.activeElement : null)
	)
		renderSaveSettings();
	if (state.sh) t = sheetError ? sheetError : sheetBusy ? 'Syncing…' : state.sa >= state.ch ? 'Synced to Google' : 'Syncing soon';
	else
		t =
			linkedFile && !filePermitted
				? 'Reconnect ' + linkedFile.name
				: fileBusy
					? 'Saving…'
					: fileError
						? fileError
						: hasUnsavedChanges()
							? linkedFile
								? 'Saving soon'
								: 'Saved on this device only'
							: state.saved
								? linkedFile
									? 'Saved in ' + linkedFile.name
									: 'Up to date'
								: 'Nothing to save yet';
	$('xls').textContent = t + '.';
	const bad = state.sh ? sheetError : fileError || (linkedFile && !filePermitted);
	document.querySelector('nav [data-v=setup]').classList.toggle('al', !!bad);
}
function queueSave() {
	clearTimeout(sheetTimer);
	if (state.sh) sheetTimer = setTimeout(syncSheet, sheetError ? 30000 : 8000);
	clearTimeout(fileTimer);
	if (linkedFile && filePermitted) fileTimer = setTimeout(saveNow, fileError ? 10000 : 6000);
}
async function saveNow() {
	if (state.sh) syncSheet();
	if (!linkedFile || !filePermitted || (!hasUnsavedChanges() && !fileError)) return;
	if (fileBusy) {
		fileAgain = true;
		return;
	}
	clearTimeout(fileTimer);
	fileBusy = true;
	renderStatus();
	try {
		if (!(await excelReady())) throw new Error('no-excel');
		const f = await linkedFile.getFile();
		if (f.size && f.lastModified !== fileModified) {
			await mergeWorkbook(await f.arrayBuffer());
			if (currentView !== 'count') showView(currentView);
			else if (document.activeElement?.id?.startsWith('f-')) renderCells();
			else renderCount();
		}
		const at = state.ch,
			buf = await buildWorkbook().xlsx.writeBuffer(),
			w = await linkedFile.createWritable();
		await w.write(buf);
		await w.close();
		fileModified = (await linkedFile.getFile()).lastModified;
		state.saved = at;
		fileError = '';
		saveState();
	} catch (e) {
		console.warn(e);
		const why = { 'not-ours': 'That file is not a pebble workbook', 'no-excel': 'The Excel part did not load. Go online to save' };
		fileError = !linkedFile
			? ''
			: why[e.message] ||
				(e.name === 'NotFoundError' ? 'The file was moved or deleted. Connect it again' : 'Close the file in Excel to save');
	}
	fileBusy = false;
	renderStatus();
	if (fileAgain) {
		fileAgain = false;
		saveNow();
	} else if (fileError || hasUnsavedChanges()) queueSave();
}
async function linkFile(h) {
	linkedFile = h;
	filePermitted = true;
	fileModified = 0;
	fileError = '';
	state.ch = Date.now();
	try {
		await databaseRequest('readwrite', (s) => s.put(h, 'x'));
	} catch {}
	await saveNow();
	if (!fileError) toast('Connected. Counts now save to ' + h.name + ' by themselves.');
	else toast(fileError);
}
const unlinkFile = () => {
	linkedFile = null;
	filePermitted = false;
	fileError = '';
	clearTimeout(fileTimer);
	databaseRequest('readwrite', (s) => s.delete('x')).catch(() => {});
};

// ─── src/sheet-sync.js ────────────────────────────────────────────────────────────────────────────────

// The Google Sheet: read it, merge in the newest edit of each sample, and write back only what differs.

const SHEET_TABS = { Samples: 'Q5000', Counts: 'N20000', Lithologies: 'J300', Sync: 'D2000' },
	ARCHIVE_TABS = { 'Archived counts': 'N20000', 'Archived samples': 'Q5000' },
	inClaude = !!window.claude?.use,
	SAMPLE_HEADERS = [
		'ID',
		'Sample no.',
		'Project',
		'Date',
		'Logged by',
		'Total pebbles',
		...SHAPE_CODES,
		'Remarks',
		'Last edited',
		'Easting or longitude',
		'Northing or latitude',
		'Coordinate system',
		'Date collected',
	],
	COUNT_HEADERS = ['Sample ID', 'Sample no.', 'Lithology', ...SHAPE_CODES, 'Total', 'Comments', 'Lithology ID', 'Project'],
	LITH_HEADERS = ['ID', 'Code', 'Lithology', 'Comment reminder', 'Hidden', 'Notes'];
const SYNC_PATIENCE = 90000; // ms. Google's scripts can be slow, but one that never answers mustn't block the next sync
let sheetBusy = false,
	sheetError = '',
	sheetTimer,
	sheetAgain = false;
const OLD_HEADERS = { Notes: 'Lab notes', 'Logged by': 'Done by', 'Comment reminder': 'Note to ask for' }; // earlier column names
const tableRows = (v) => {
	const [h = [], ...o] = v || [];
	return o.filter((x) => x.some((y) => y !== '')).map((x) => (k) => x[h.indexOf(h.includes(k) ? k : OLD_HEADERS[k])] ?? '');
};
// A cell that starts with = becomes a formula in a Sheet, and comes back as its answer or an error. A space in front stops that.
const plain = (v) => (/^=/.test(v || '') ? ' ' + v : v || '');
function buildTables(arch) {
	const all = state.samples.filter(isUsed),
		ss = all.filter((s) => !isArchivedSample(s)),
		old = all.filter(isArchivedSample),
		li = state.lith.filter((l) => l.name),
		by = (s, k) => Object.values(s.c).reduce((x, a) => x + a[k], 0);
	const cts = (ss) => [
			COUNT_HEADERS,
			...ss.flatMap((s) =>
				state.lith
					.filter((l) => sumCounts(s.c[l.id]) || s.n[l.id])
					.map((l) => [
						s.uid,
						plain(s.no),
						l.name,
						...(s.c[l.id] || [0, 0, 0, 0, 0]),
						sumCounts(s.c[l.id]),
						plain(s.n[l.id]),
						l.id,
						s.project,
					]),
			),
		],
		sms = (ss) => [
			SAMPLE_HEADERS,
			...ss.map((s) => [
				s.uid,
				plain(s.no),
				s.project,
				s.date,
				plain(s.by),
				pebbleTotal(s),
				...SHAPE_CODES.map((_, k) => by(s, k)),
				plain(s.remarks),
				String(s.u),
				s.geo?.x || '',
				s.geo?.y || '',
				coordinateSystem(s.geo),
				s.coll || '',
			]),
		];
	return {
		...(arch ? { 'Archived counts': cts(old), 'Archived samples': sms(old) } : {}),
		Counts: cts(ss),
		Percent: [
			['Sample no.', 'Total', ...li.map((l) => l.name), 'Project'],
			...ss.map((s) => {
				const t = pebbleTotal(s);
				return [plain(s.no), t, ...li.map((l) => (t ? Math.round((sumCounts(s.c[l.id]) / t) * 1e4) / 1e4 : 0)), s.project];
			}),
		],
		Lithologies: [
			LITH_HEADERS,
			...state.lith.map((l) => [l.id, l.code || '', l.name || '', plain(l.ask), l.off ? 'yes' : '', plain(l.tip)]),
		],
		Sync: [
			['Kind', 'Key', 'Value'],
			['set', 'lithologies', String(state.lu)],
			...projectsAZ()
				.filter((q) => q.u > 1 || samplesInProject(q.name).some(isUsed))
				.map((q) => [
					'project',
					q.name,
					JSON.stringify([
						q.prefix,
						q.target,
						q.by,
						q.size,
						q.archived ? 1 : 0,
						q.u,
						...(q.sort ? [q.sort, (q.order || []).slice(0, 3000)] : []),
					]),
				]),
			...projectsAZ().flatMap((q) => {
				const u = samplesInProject(q.name)
						.filter((s) => s.all && pebbleTotal(s))
						.map((s) => s.uid)
						.sort(),
					o = [];
				for (let i = 0; i < u.length; i += 2000)
					o.push(['all counted', q.name + (i ? ' ' + (i / 2000 + 1) : ''), JSON.stringify(u.slice(i, i + 2000))]);
				return o;
			}),
			...(archiveFingerprint() ? [['set', 'archive', archiveFingerprint()]] : []),
			...Object.entries(state.del).map(([k, v]) => ['deleted', k, String(v)]),
		],
		Samples: sms(ss),
	};
}
const tableFingerprint = (v) =>
	JSON.stringify(
		(v || [])
			.map((x) => {
				const y = x.map(String);
				while (y.length && y.at(-1) === '') y.pop();
				return JSON.stringify(y);
			})
			.filter((x) => x !== '[]')
			.sort(),
	);
// Put a tab's columns in this tool's order, whatever order (or extra columns) the sheet has
const TAB_HEADERS = {
	Samples: SAMPLE_HEADERS,
	Counts: COUNT_HEADERS,
	'Archived samples': SAMPLE_HEADERS,
	'Archived counts': COUNT_HEADERS,
	Lithologies: LITH_HEADERS,
	Sync: ['Kind', 'Key', 'Value'],
};
const tidyTable = (t, v) => {
	const h = (v?.[0] || []).map(String);
	return h.some(Boolean)
		? [
				TAB_HEADERS[t],
				...v.slice(1).map((x) =>
					TAB_HEADERS[t].map((k) => {
						const i = h.indexOf(h.includes(k) ? k : OLD_HEADERS[k]);
						return i < 0 ? '' : String(x[i] ?? '');
					}),
				),
			]
		: [];
};
/* Archived projects sit in two tabs of their own. "Sync" holds a fingerprint of them, and those tabs are only opened when it
   doesn't match what's on this device, so finished projects cost a sync nothing. */
const isArchivedSample = (s) => !!findProject(s.project)?.archived;
const archiveFingerprint = () => {
	const a = state.samples
		.filter((s) => isUsed(s) && isArchivedSample(s))
		.map((s) => s.uid + ':' + s.u)
		.sort();
	if (!a.length) return '';
	let x = 5381,
		y = 52711;
	for (const c of a.join() + '|' + state.lu) {
		const k = c.charCodeAt(0);
		x = ((x * 33) ^ k) >>> 0;
		y = (y * 31 + k) >>> 0;
	}
	return a.length + '-' + x.toString(36) + y.toString(36);
};
const needsArchive = (R) =>
	(tableRows(R.Sync).find((x) => x('Kind') === 'set' && x('Key') === 'archive')?.('Value') || '') !== archiveFingerprint() ||
	tableRows(R.Samples).some((x) => findProject(x('Project'))?.archived);
function mergeArchive(A) {
	const snap = () => JSON.stringify(state.samples),
		before = snap(),
		ch = state.ch;
	mergeSamples(completeRows(A['Archived samples'], A['Archived counts']), tableRows(A['Archived counts']), null);
	state.samples = state.samples.filter((s) => !(state.del[s.uid] >= s.u));
	settleState();
	const c = before !== snap();
	state.ch = c ? Date.now() : ch;
	return c;
}
// A row that says it has pebbles but has no counts is half of a save or move that was cut short: keep what's here
const completeRows = (a, b) => {
	const has = new Set(tableRows(b).map((x) => x('Sample ID')));
	return tableRows(a).filter(
		(x) => !(+x('Total pebbles') > 0 && !has.has(x('ID')) && state.samples.some((s) => s.uid === x('ID') && pebbleTotal(s))),
	);
};
const sameTables = (a, b) =>
	Object.keys(SHEET_TABS)
		.concat(Object.keys(ARCHIVE_TABS).filter((t) => a[t]))
		.every((t) => tableFingerprint(a[t]) === tableFingerprint(b[t]));
function mergeTables(R) {
	const al = tableRows(R.Sync).filter((x) => x('Kind') === 'all counted');
	completedIds = al.length
		? new Set(
				al.flatMap((x) => {
					try {
						return JSON.parse(x('Value'));
					} catch {
						return [];
					}
				}),
			)
		: null;
	const snap = () => JSON.stringify([state.samples, state.lith, state.projects]),
		before = snap(),
		ch = state.ch,
		g = tableRows(R.Sync),
		get = (k) => g.find((x) => x('Kind') === 'set' && x('Key') === k)?.('Value');
	g.forEach((x) => {
		if (x('Kind') === 'deleted') state.del[x('Key')] = Math.max(state.del[x('Key')] || 0, +x('Value') || 0);
	});
	const lu = +get('lithologies') || 0;
	if (lu > state.lu) {
		const old = state.lith,
			rows = tidyLithologies(
				tableRows(R.Lithologies).map((x) => {
					const id = x('ID') || 'X' + newId();
					return { id, code: x('Code'), name: x('Lithology'), ask: x('Comment reminder'), off: x('Hidden') === 'yes', tip: x('Notes') };
				}),
				state.samples,
			);
		if (rows.length)
			state.lith = [...rows, ...old.filter((l) => !rows.some((x) => x.id === l.id) && state.samples.some((s) => s.c[l.id] || s.n[l.id]))];
		state.lu = lu;
	}
	g.forEach((x) => {
		if (x('Kind') !== 'project') return;
		let v;
		try {
			v = JSON.parse(x('Value'));
		} catch {
			return;
		}
		const n = x('Key'),
			q = findProject(n),
			u = +v[5] || 1;
		if (state.del['p:' + n.toLowerCase()] >= u || (q && q.u >= u)) return;
		const o = {
			prefix: v[0] || '',
			target: +v[1] || 0,
			by: v[2] || '',
			size: v[3] || '',
			archived: !!v[4],
			u,
			sort: SORT_LABELS[v[6]] ? v[6] : '',
			order: Array.isArray(v[7]) ? v[7] : [],
		};
		q ? Object.assign(q, o) : state.projects.push(newProjectRecord(n, o));
	});
	state.projects = state.projects.filter((q) => !(state.del['p:' + q.name.toLowerCase()] >= q.u) || samplesInProject(q.name).some(isUsed));

	mergeSamples(completeRows(R.Samples, R.Counts), tableRows(R.Counts), null);
	state.samples = state.samples.filter((s) => !(state.del[s.uid] >= s.u));
	settleState();
	const changed = before !== snap();
	state.ch = changed ? Date.now() : ch;
	return changed;
}
function redrawView() {
	const a = document.activeElement?.id || '';
	if (dialog.open) return;
	if (currentView !== 'count') {
		if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) showView(currentView);
		return;
	}
	if (a.startsWith('f-') || $('q').value) renderCells();
	else {
		renderCount();
	}
}
/* The script on the Sheet (SHEET_SCRIPT): send only the records that changed, matched by their first column */
const scriptSheet = {
	async call(b) {
		const x = await fetch(state.sh.url, {
			method: 'POST',
			signal: AbortSignal.timeout?.(SYNC_PATIENCE),
			body: JSON.stringify({ key: state.sh.key, now: new Date().toISOString(), ...b }),
		});
		let j;
		try {
			j = await x.json();
		} catch {
			throw Object.assign(Error('not data'), { code: 'page' });
		}
		if (!j.ok) throw Object.assign(Error(j.error), { code: j.error });
		return j;
	},
	arch() {
		return this.read(ARCHIVE_TABS);
	},
	async read(T = SHEET_TABS) {
		const { tables } = await this.call({ pull: Object.keys(T) });
		return Object.fromEntries(
			Object.keys(T).map((t) => [t, tables[t]?.headers.length ? tidyTable(t, [tables[t].headers, ...tables[t].rows]) : []]),
		);
	},
	async write(o, R) {
		const ops = [],
			cuts = [],
			fm = (t) =>
				o[t][0].map((k, i) =>
					k === 'Date' || k === 'Date collected'
						? 'yyyy-mm-dd'
						: t === 'Percent' && i > 1
							? '0.0%'
							: [...SHAPE_CODES, 'Total', 'Total pebbles'].includes(k)
								? '0'
								: '@',
				);
		const by = (v) => {
			const m = new Map();
			(v || []).slice(1).forEach((x) => m.set(String(x[0]), [...(m.get(String(x[0])) || []), x.map(String)]));
			return m;
		};
		for (const t of ['Archived counts', 'Archived samples', 'Counts', 'Samples']) {
			if (!o[t]) continue;
			const a = by(o[t]),
				b = by(R[t]),
				gone = [...b.keys()].filter((k) => !a.has(k)),
				key = (x) => JSON.stringify([...(x || [])].map((y) => JSON.stringify(y)).sort());
			if (gone.length) cuts.unshift({ action: 'delete', table: t, id: o[t][0][0], ids: gone }); // rows leave one tab only after they're in the other
			const rows = o[t].slice(1).filter((x) => key(a.get(String(x[0]))) !== key(b.get(String(x[0]))));
			if (rows.length || (!R[t].length && !ARCHIVE_TABS[t])) ops.push({ action: 'save', table: t, headers: o[t][0], formats: fm(t), rows });
		}
		for (const t of ['Lithologies', 'Sync'])
			if (tableFingerprint(o[t]) !== tableFingerprint(R[t]))
				ops.push({ action: 'replace', table: t, headers: o[t][0], formats: fm(t), rows: o[t].slice(1) });
		const now = new Set(o.Percent[0]),
			old = [
				...new Set(
					(R.Lithologies || [])
						.slice(1)
						.map((x) => x[2])
						.filter((n) => n && !now.has(n)),
				),
			],
			head = [...o.Percent[0], ...old]; // a renamed lithology's old column is emptied
		ops.push({
			action: 'replace',
			table: 'Percent',
			headers: head,
			formats: head.map((k, i) => (k === 'Project' ? '@' : i > 1 ? '0.0%' : i ? '0' : '@')),
			rows: o.Percent.slice(1).map((x) => [...x, ...old.map(() => '')]),
		});
		return this.call({ ops: [...ops, ...cuts] });
	},
};
const syncErrorText = (e) =>
	({
		no_mcp: 'Google is not available here',
		server_not_connected: 'Connect Google Sheets in Claude',
		key: 'The key is wrong',
		page: 'That address is not the script. Check it ends in /exec and access is Anyone',
	})[e.code] ||
	(e.name === 'TimeoutError' ? 'Google took too long, will retry' : '') ||
	(!navigator.onLine || e instanceof TypeError
		? 'Offline, will sync later'
		: /denied|authz|consent|permission/i.test(e.code + e.message)
			? 'Google access was not allowed'
			: 'Sync failed, will retry');
async function syncSheet() {
	if (!state.sh) return;
	if (sheetBusy) {
		sheetAgain = true;
		return;
	}
	clearTimeout(sheetTimer);
	sheetBusy = true;
	renderStatus();
	const T = state.sh.id ? claudeSheet : scriptSheet,
		w = state.sh;
	try {
		const R = await T.read();
		if (state.sh !== w) return;
		let ch = mergeTables(R);
		const more = needsArchive(R);
		if (more) {
			const A = await T.arch();
			if (state.sh !== w) return;
			ch = mergeArchive(A) || ch;
			Object.assign(R, A);
		}
		const at = state.ch,
			o = buildTables(more);
		if (ch) redrawView();
		if (!sameTables(o, R)) await T.write(o, R);
		state.sa = at;
		sheetError = '';
		saveState();
	} catch (e) {
		console.warn('sync', e);
		sheetError = syncErrorText(e);
	} finally {
		sheetBusy = false;
		renderStatus();
		if (sheetAgain) {
			sheetAgain = false;
			syncSheet();
		} else if (sheetError || state.ch > (state.sa || 0)) queueSave();
	}
}
async function connectSheet(sh, mk) {
	const old = state.sh;
	state.sh = sh;
	sheetError = '';
	state.sa = 0;
	if (mk)
		try {
			await mk();
		} catch (e) {
			console.warn(e);
			state.sh = old;
			renderStatus();
			return toast(syncErrorText(e));
		}
	await syncSheet();
	if (sheetError && sh.id && !mk && !/Offline|not allowed|Connect|available/.test(sheetError)) {
		try {
			await claudeSheet.tabs(sh.id);
			sheetError = '';
			await syncSheet();
		} catch (e) {
			console.warn(e);
		}
	}
	if (sheetError) {
		const m = sheetError;
		state.sh = old || null;
		sheetError = '';
		clearTimeout(sheetTimer);
		saveState();
		renderStatus();
		return toast(m + '. The sheet was not connected.');
	}
	if (linkedFile) unlinkFile();
	saveState();
	renderStatus();
	toast('Connected. Every device that uses this sheet now shares the same samples.');
}
const syncIfVisible = () => {
	if (state?.sh && !document.hidden && Date.now() - lastSeenSync > 4000) {
		lastSeenSync = Date.now();
		syncSheet();
	}
};
let lastSeenSync = 0;
document.addEventListener('visibilitychange', syncIfVisible);
addEventListener('online', syncIfVisible);
setInterval(syncIfVisible, 60000);
/* a connection link from the sheet's Connect tab: …/pebble-counter/#connect=<id>.<key> */
// Where to copy the Sheet's script from. On your own computer, that's the test server's copy.
const sheetScriptUrl = () => {
	const u = new URL(SHEET_SCRIPT, location.href);
	return location.hostname === 'localhost' ? u.pathname : u.href;
};
const parseConnectionLink = (t) => {
	const m = String(t).match(/#connect=([\w-]+)\.([\w-]+)\s*$/);
	return m && { url: `https://script.google.com/macros/s/${m[1]}/exec`, key: m[2] };
};
const isScriptUrl = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
function offerConnectionLink() {
	const l = inClaude ? null : parseConnectionLink(location.hash);
	if (!l) return;
	history.replaceState(null, '', location.pathname + location.search);
	if (state.sh?.url === l.url && state.sh.key === l.key) return toast('This device is already connected to that sheet.');
	const n = state.samples.filter(isUsed).length;
	openDialog(
		`<h2>Connect this device?</h2><p>It will share samples with the Google Sheet this link came from.${n ? ` The ${n} sample${n > 1 ? 's' : ''} already on this device will be added to it.` : ''} Only continue if it's your own link.</p><div class="row"><button class="b p" id="ly">Connect</button><button class="b" id="ln">Not now</button></div>`,
	);
	$('ln').onclick = closeDialog;
	$('ly').onclick = () => {
		closeDialog();
		toast('Connecting…');
		connectSheet(l);
	};
}
addEventListener('hashchange', offerConnectionLink);

// ─── src/claude-sheet.js ──────────────────────────────────────────────────────────────────────────────

// The same Sheet, reached through Claude's own Google connection. Only used when the tool runs as an artifact inside
// Claude, never on a website. A copy that will never run there can do without this file: remove it, and every use of inClaude.

const deepFind = (o, k, d = 0) => {
	if (o == null || typeof o !== 'object' || d > 5) return;
	if (o[k] !== undefined) return o[k];
	for (const v of Object.values(o)) {
		const x = deepFind(v, k, d + 1);
		if (x !== undefined) return x;
	}
};
let claudeMcp;
async function callClaudeTool(sv, t, i) {
	claudeMcp ||= await claude.use('mcp');
	if (!claudeMcp) {
		claudeMcp = null;
		throw Object.assign(Error('no-mcp'), { code: 'no_mcp' });
	}
	const late = new Promise((_, failed) =>
		setTimeout(() => failed(Object.assign(new Error('late'), { name: 'TimeoutError' })), SYNC_PATIENCE),
	);
	const x = await Promise.race([claudeMcp.callTool(sv, t, i), late]);
	let p = x?.payload;
	if (p == null || typeof p === 'string') {
		const s = p ?? x?.content?.find((c) => c.text)?.text;
		try {
			p = JSON.parse(s);
		} catch {}
	}
	return p ?? x;
}
const GOOGLE_SHEETS = 'Google Sheets';
const claudeSheet = {
	async read(T = SHEET_TABS) {
		const id = state.sh.id,
			k = Object.keys(T),
			v = await Promise.all(k.map((t) => callClaudeTool(GOOGLE_SHEETS, 'get_values', { spreadsheetId: id, range: `'${t}'!A1:${T[t]}` })));
		return Object.fromEntries(k.map((t, i) => [t, tidyTable(t, deepFind(v[i], 'values'))]));
	},
	async arch() {
		try {
			return await this.read(ARCHIVE_TABS);
		} catch (e) {
			// the tabs are made the first time a project is archived
			await callClaudeTool(GOOGLE_SHEETS, 'update_spreadsheet', {
				spreadsheetId: state.sh.id,
				requests: Object.keys(ARCHIVE_TABS).map((title, i) => ({
					addSheet: {
						properties: {
							title,
							sheetId: 7711 + i,
							gridProperties: { rowCount: i ? 5000 : 20000, columnCount: i ? 17 : 14, frozenRowCount: 1 },
						},
					},
				})),
			});
			return Object.fromEntries(Object.keys(ARCHIVE_TABS).map((t) => [t, []]));
		}
	},
	// whole tabs are written, so whichever side rows are moving to goes first
	async write(o, R) {
		const k = Object.keys(o),
			A = k.filter((t) => ARCHIVE_TABS[t]),
			grow = A.length && o[A[1]].length >= (R[A[1]].length || 1);
		for (const t of grow ? k : [...k.filter((t) => !ARCHIVE_TABS[t]), ...A]) {
			if (ARCHIVE_TABS[t] && tableFingerprint(o[t]) === tableFingerprint(R[t])) continue;
			const w = Math.max(...o[t].map((x) => x.length), R[t] ? Math.max(0, ...R[t].map((x) => x.length)) : o[t][0].length + 3),
				n = Math.max(o[t].length, (R[t] || R.Samples).length);
			const all = Array.from({ length: n }, (_, i) =>
				Array.from({ length: w }, (_, j) => {
					const v = o[t][i]?.[j] ?? '';
					return typeof v === 'string' && v && !(t === 'Samples' && (j === 3 || j === 16) && i) ? "'" + v : v;
				}),
			);
			const put = () =>
				callClaudeTool(GOOGLE_SHEETS, 'update_values', {
					spreadsheetId: state.sh.id,
					range: `'${t}'!A${at + 1}:${columnLetter(w)}${Math.min(n, at + 1500)}`,
					values: all.slice(at, at + 1500),
				});
			let at = 0;
			for (; at < n; at += 1500)
				try {
					await put();
				} catch (e) {
					const sheetId = { Samples: 7701, 'Archived samples': 7712 }[t];
					if (at || !sheetId) throw e; // a sheet this tool made before there was a collected date is a column short
					try {
						await callClaudeTool(GOOGLE_SHEETS, 'update_spreadsheet', {
							spreadsheetId: state.sh.id,
							requests: [{ appendDimension: { sheetId, dimension: 'COLUMNS', length: 1 } }],
						});
					} catch {
						throw e;
					}
					await put();
				}
		}
	},
	tabs(id, fresh) {
		const sz = { Samples: [5000, 17], Counts: [20000, 14], Percent: [5000, 80], Lithologies: [300, 10], Sync: [2000, 4] },
			fmt = (i, f, x, o = {}) => ({
				repeatCell: { range: { sheetId: i, ...o }, cell: { userEnteredFormat: x }, fields: 'userEnteredFormat.' + f },
			});
		return callClaudeTool(GOOGLE_SHEETS, 'update_spreadsheet', {
			spreadsheetId: id,
			requests: [
				...Object.entries(sz).map(([title, [rowCount, columnCount]], i) => ({
					addSheet: {
						properties: {
							title,
							sheetId: 7701 + i,
							hidden: title === 'Sync',
							gridProperties: { rowCount, columnCount, frozenRowCount: 1 },
						},
					},
				})),
				...[0, 1, 2, 3].map((i) => fmt(7701 + i, 'textFormat.bold', { textFormat: { bold: true } }, { startRowIndex: 0, endRowIndex: 1 })),
				fmt(7703, 'numberFormat', { numberFormat: { type: 'PERCENT', pattern: '0.0%' } }, { startRowIndex: 1, startColumnIndex: 2 }),
				...(fresh ? [{ deleteSheet: { sheetId: 0 } }] : []),
			],
		});
	},
};

// ─── src/save-settings.js ─────────────────────────────────────────────────────────────────────────────

// The part of Setup for connecting a Google Sheet or an Excel file.

const sheetIdFrom = (t) => (t.match(/\/d\/([\w-]{25,})/) || t.match(/^\s*([\w-]{25,})\s*$/) || [])[1];
let lastSaveSettingsKey = '',
	connectMethod = 'l';
let savePane = '';
function renderSaveSettings() {
	const def = document.querySelector('meta[name=pebble-sheet]')?.content,
		xl = !!window.ExcelJS || document.readyState !== 'complete';
	const xp = canLinkFile && (savePane || (linkedFile && !state.sh ? 'x' : 'g')) === 'x',
		other = xp
			? state.sh && 'You’re connected to a Google Sheet. Connecting a workbook replaces it. Your samples stay in both.'
			: linkedFile &&
				!state.sh &&
				`You’re saving to ${escapeHtml(linkedFile.name)}. Connecting a Google Sheet replaces it. Your samples stay in both.`;
	const H1 =
		`<div class="sec"><h3>Where samples are saved</h3><p class="dim">Every sample is on this device. Connect ${canLinkFile ? 'a Google Sheet or an Excel file' : 'a Google Sheet'} so all your projects are also kept somewhere safe.${canLinkFile || inClaude ? '' : ' On a computer, Chrome and Edge can save to an Excel file instead.'}</p>
  ${canLinkFile ? `<div class="sg" role="group" aria-label="Where to save"><button data-pn="g" aria-pressed="${!xp}">Google Sheet</button><button data-pn="x" aria-pressed="${xp}">Excel file</button></div>` : ''}${other ? `<p>${other}</p>` : ''}` +
		(xp
			? ''
			: `${
					state.sh
						? `<p>Connected. Samples sync a few seconds after you pause, when you open the tool, and when you pull down to refresh.${sheetError ? ` <b style="color:var(--red)">${escapeHtml(sheetError)}.</b>` : ''}</p>${state.sh.id ? `<p><a style="color:inherit" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/${escapeHtml(state.sh.id)}/edit">Open the sheet</a></p>` : ''}<div class="row"><button class="b p" id="g-s">Sync now</button>${state.sh.url ? '<button class="b" id="g-k">Copy connection link</button>' : ''}<button class="b" id="g-x">Disconnect</button></div>`
						: inClaude
							? `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="row">${def ? '<button class="b p" id="g-d">Connect my Pebble counts sheet</button>' : ''}</div><details><summary>Use a different sheet</summary><label>Google Sheet link<input id="g-l" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/…"></label><div class="row"><button class="b" id="g-j">Connect this sheet</button><button class="b" id="g-n">Create a new sheet</button></div></details>`
							: `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="sg" role="group" aria-label="How to connect"><button data-w2="l" aria-pressed="${connectMethod !== 'k'}">Connection link</button><button data-w2="k" aria-pressed="${connectMethod === 'k'}">Address and key</button></div>
      <div id="wl" ${connectMethod === 'k' ? 'hidden' : ''}><label>Connection link<input id="g-c" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${TOOL_URL}#connect=…"></label><p class="dim">One link with the address and key already in it. It’s in the sheet’s Connect tab.</p><div class="row"><button class="b p" id="g-j">Connect</button></div></div>
      <div id="wk" ${connectMethod === 'k' ? '' : 'hidden'}><label>Script address<input id="g-u" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label><label style="margin-top:8px">Key<input id="g-y" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="dim">The same details as the link, entered separately.</p><div class="row"><button class="b p" id="g-w">Connect</button></div></div>
      <button class="mr" id="g-h">How to set up a sheet</button>`
				}`) +
		(!xp
			? '</div>'
			: `${
					!xl
						? '<p>The Excel part did not load. Check your connection and reopen the tool.</p>'
						: `${linkedFile && filePermitted ? `<p>Connected to <b>${escapeHtml(linkedFile.name)}</b>.${fileError ? ' <b style="color:var(--red)">' + escapeHtml(fileError) + '.</b>' : ''}</p>` : '<p>Every sample saves into one workbook on this computer as you go. It isn’t shared with your phone.</p>'}
  <div class="row">${linkedFile ? `${filePermitted ? '<button class="b p" id="x-s">Save now</button>' : `<button class="b p" id="x-r">Reconnect ${escapeHtml(linkedFile.name)}</button>`}<button class="b" id="x-z">Disconnect</button>` : '<button class="b p" id="x-n">Create new file</button><button class="b" id="x-e">Connect existing file</button>'}</div>`
				}</div>`);
	$('sv').innerHTML = H1;
	lastSaveSettingsKey = saveSettingsKey();
	const on = (i, f) => {
			if ($(i)) $(i).onclick = f;
		},
		copy = async (t, m) => {
			try {
				await navigator.clipboard.writeText(t);
				toast(m);
			} catch {
				toast('Copying was blocked. Select the text and copy it yourself.');
			}
		};
	const pick = async (f) => {
			try {
				const h = await f();
				closeDialog();
				await linkFile(h);
				if (!fileError && state.sh) {
					state.sh = null;
					sheetError = '';
					clearTimeout(sheetTimer);
					saveState();
					renderStatus();
				}
				renderSaveSettings();
			} catch (e) {
				if (e.name !== 'AbortError') {
					console.warn(e);
					toast('Could not connect that file.');
				}
			}
		},
		types = [{ description: 'Excel workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }];
	on('x-r', async () => {
		try {
			filePermitted = (await linkedFile.requestPermission({ mode: 'readwrite' })) === 'granted';
		} catch {}
		renderStatus();
		if (filePermitted) {
			state.ch = Date.now();
			fileError = '';
			saveNow();
		}
	});
	document.querySelectorAll('[data-pn]').forEach(
		(b) =>
			(b.onclick = () => {
				savePane = b.dataset.pn;
				renderSaveSettings();
				document.querySelector(`[data-pn=${savePane}]`).focus();
			}),
	);
	on('x-z', () => {
		unlinkFile();
		renderStatus();
		renderSaveSettings();
		toast('Disconnected. Your samples are still on this device and in the file.');
	});
	on('x-s', () => {
		state.ch = Date.now();
		closeDialog();
		saveNow();
	});
	on('x-n', () => pick(() => showSaveFilePicker({ suggestedName: workbookName(), types })));
	on('x-e', () =>
		pick(async () => {
			const [h] = await showOpenFilePicker({ types });
			if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new DOMException('', 'AbortError');
			return h;
		}),
	);
	on('g-s', () => {
		closeDialog();
		syncSheet();
	});
	on('g-x', () => {
		state.sh = null;
		sheetError = '';
		clearTimeout(sheetTimer);
		saveState();
		renderStatus();
		closeDialog();
		toast('Disconnected. Your samples are still on this device and in the sheet.');
	});
	on('g-k', () =>
		copy(
			TOOL_URL + '#connect=' + state.sh.url.split('/').at(-2) + '.' + state.sh.key,
			'Link copied. Open it on your other device, or paste it into Setup there.',
		),
	);
	on('g-d', () => {
		closeDialog();
		toast('Connecting…');
		connectSheet({ id: def });
	});
	on('g-n', () => {
		closeDialog();
		toast('Creating the sheet…');
		const sh = { id: 'new' };
		connectSheet(sh, async () => {
			const id = deepFind(
				await callClaudeTool('Google Drive', 'create_file', {
					title: 'Pebble counts',
					contentMimeType: 'application/vnd.google-apps.spreadsheet',
				}),
				'id',
			);
			if (!id) throw Error('no id');
			sh.id = id;
			await claudeSheet.tabs(id, true);
		});
	});
	if (inClaude)
		on('g-j', () => {
			const id = sheetIdFrom($('g-l').value);
			if (!id) return toast('That is not a Google Sheet link.');
			closeDialog();
			toast('Connecting…');
			connectSheet({ id });
		});
	document.querySelectorAll('[data-w2]').forEach(
		(b) =>
			(b.onclick = () => {
				connectMethod = b.dataset.w2;
				document.querySelectorAll('[data-w2]').forEach((x) => x.setAttribute('aria-pressed', x === b));
				$('wl').hidden = connectMethod === 'k';
				$('wk').hidden = connectMethod !== 'k';
			}),
	);
	on('g-h', () => openGuide('g-setup'));
	if (!inClaude) {
		const go2 = (l) => {
			closeDialog();
			toast('Connecting…');
			connectSheet(l);
		};
		on('g-j', () => {
			const l = parseConnectionLink($('g-c').value.trim());
			if (!l) return toast('That does not look like a connection link. It has #connect= in it.');
			go2(l);
		});
		on('g-w', () => {
			const url = $('g-u').value.trim(),
				key = $('g-y').value.trim();
			if (!isScriptUrl(url)) return toast('The address should start with https://script.google.com/macros/s/ and end in /exec.');
			if (!key) return toast('Enter the key too. It is in the sheet’s Connect tab.');
			go2({ url, key });
		});
	}
}

// ─── src/print.js ─────────────────────────────────────────────────────────────────────────────────────

// Printing: each tab has a page layout of its own.

const printHeader = (t, sub) =>
	`<div class="ph">${$('ico').outerHTML.replace(' id="ico"', '')}<h1>${t}</h1><div><b>${escapeHtml(sub)}</b>Printed ${today()}</div></div>`;
const percentText = (v, t) => (t ? Math.round((v / t) * 100) + '%' : '');
function printSample(s) {
	const t = pebbleTotal(s),
		ht = heatScale(s),
		by = SHAPE_CODES.map((_, k) => Object.values(s.c).reduce((x, a) => x + a[k], 0)),
		rows = state.lith.filter((l) => l.name && (!l.off || sumCounts(s.c[l.id]))),
		mx = Math.max(1, ...rows.map((l) => sumCounts(s.c[l.id])));
	return `<section class="ps"><table class="pt ${rows.length > 25 ? 'tight' : ''}"><thead><tr class="hh"><td colspan="8">${printHeader('Pebble count', s.project || '')}<div class="pf"><div><span>Sample number</span><b>${escapeHtml(s.no || 'Not numbered')}</b></div><div><span>Date collected</span><b>${escapeHtml(s.coll || '–')}</b></div><div><span>Date logged</span><b>${escapeHtml(s.date || '–')}</b></div><div><span>Logged by</span><b>${escapeHtml(s.by || '–')}</b></div><div><span>Pebbles</span><b>${t}</b></div></div>${s.geo ? `<p style="margin:6pt 0 0">Coordinates: ${escapeHtml(coordinatesLabel(s.geo))}</p>` : ''}</td></tr><tr><th>Lithology</th>${SHAPE_CODES.map((x) => `<th class="n">${x}</th>`).join('')}<th class="t">Total</th><th class="p">Share</th></tr></thead><tbody>${rows
		.map((l) => {
			const a = s.c[l.id] || [],
				n = sumCounts(a);
			return `<tr class="${n ? '' : 'z'}"><th>${escapeHtml(l.name)}</th>${SHAPE_CODES.map((_, k) => `<td class="n ${a[k] ? 'on' : ''}" style="--h:${ht(a[k]) || '0%'}">${a[k] || ''}</td>`).join('')}<td class="t">${n || ''}</td><td class="p">${n ? `<i style="width:${(n / mx) * 130}pt"></i>${percentText(n, t)}` : ''}</td></tr>`;
		})
		.join('')}</tbody>
  <tfoot><tr><th>Total</th>${by.map((v) => `<td class="n">${v || ''}</td>`).join('')}<td class="t">${t}</td><td class="p"></td></tr><tr><td>Share of pebbles</td>${by.map((v) => `<td class="n">${v ? percentText(v, t) : ''}</td>`).join('')}<td class="t"></td><td class="p"></td></tr>${s.remarks ? `<tr class="rm2"><td colspan="8"><div class="pr2"><h3>Remarks</h3><p>${escapeHtml(s.remarks).replace(/\n/g, '<br>')}</p></div></td></tr>` : ''}</tfoot></table></section>`;
}
function printSampleList() {
	const a = visibleSamples(),
		n = a.reduce((x, s) => x + pebbleTotal(s), 0),
		many = shownProjects().length > 1;
	return `<section class="ps"><table class="psl"><thead><tr class="hh"><td colspan="6">${printHeader('Samples', scopeName() + (state.f ? ', ' + filterLabel() : ''))}<p>${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles</p></td></tr><tr><th>Sample number</th><th>Collected</th><th>Logged</th><th>Logged by</th><th class="r">Pebbles</th><th>Most common</th></tr></thead><tbody>${a
		.map((s) => {
			const t = pebbleTotal(s);
			return `<tr><th><b>${escapeHtml(s.no || 'Not numbered')}</b>${many ? `<br><span style="font-weight:400">${escapeHtml(s.project)}</span>` : ''}</th><td>${escapeHtml(s.coll)}</td><td>${escapeHtml(s.date)}</td><td>${escapeHtml(s.by)}</td><td class="r">${t}${targetOf(s) ? ' / ' + targetOf(s) : ''}</td><td>${
				topLithologies(s)
					.slice(0, 3)
					.map(([l, v]) => escapeHtml(l.name) + ' ' + percentText(v, t))
					.join(', ') || 'Not started'
			}</td></tr>`;
		})
		.join('')}</tbody></table></section>`;
}
function printSummary() {
	sampleMap.m?.closePopup();
	const v = $('sumv').cloneNode(true),
		mp = v.querySelector('#mc');
	if (mp && !mp.hidden) {
		const w = inMap('#mc').clientWidth,
			hh = inMap('#mc').clientHeight,
			z = 700 / w;
		mp.style.cssText = `position:relative;overflow:hidden;width:${w}px;height:${hh}px;zoom:${z}`;
	} else v.querySelector('#map')?.remove();
	const c = v.querySelector('#cl');
	if (c) {
		const x = v.querySelector('#cmp'),
			h3 = c.closest('label').previousElementSibling;
		h3.textContent = (findLithology(mapLithId)?.name || 'Lithology') + ' in each sample';
		c.closest('label').remove();
		x.previousElementSibling.classList.add('np');
	}
	v.querySelectorAll('.frw').forEach((x) => x.remove());
	v.querySelectorAll('p.dim').forEach((p) => /to open it\. What needs/.test(p.textContent) && p.remove());
	return `<section class="ps"><table class="pw1"><thead><tr class="hh"><td>${printHeader('Summary', scopeName() + (state.f ? ', ' + filterLabel() : ''))}</td></tr></thead><tbody><tr><td>${v.outerHTML}</td></tr></tbody></table></section>`;
}
let printReady = false;
const fillPrintArea = (h) => {
		$('print').innerHTML = h;
	},
	printPages = (h) => {
		fillPrintArea(h);
		printReady = true;
		window.print();
		setTimeout(() => (printReady = false), 1500);
	};
addEventListener('beforeprint', () => {
	if (!printReady)
		fillPrintArea(
			currentView === 'samples' ? printSampleList() : currentView === 'summary' ? printSummary() : printSample(currentSample()),
		);
}); // the browser's own Print
if (inClaude) document.querySelectorAll('.site').forEach((b) => b.remove());
else {
	$('ps').onclick = () => printPages(printSampleList());
	$('pv').onclick = () => printPages(printSummary());
	$('sdp').onclick = () =>
		printPages(
			state.samples
				.filter((s) => selectedIds.has(s.uid))
				.map(printSample)
				.join(''),
		);
	const ask = () => {
		const a = visibleSamples().filter(pebbleTotal),
			s = currentSample(),
			k = state.samples.filter((x) => selectedIds.has(x.uid)),
			n = (x) => (x === 1 ? '1 page' : x + ' pages');
		openDialog(
			`<h2>Print</h2><div class="po"><button class="b p" id="p1">This sample<small>${escapeHtml(s.no || 'No sample number')}, 1 page</small></button>${k.length > 1 ? `<button class="b" id="p4">The ${k.length} samples you picked<small>${n(k.length)}, one for each</small></button>` : ''}<button class="b" id="p2" ${a.length ? '' : 'disabled'}>${allSamplesLabel()}<small>${a.length ? `${state.f ? escapeHtml(filterLabel()) + ': ' : ''}${n(a.length)}, one for each sample with pebbles counted` : 'No samples have pebbles counted yet'}</small></button></div><div class="row"><button class="b" id="p3">Cancel</button></div>`,
		);
		const go2 = (x) => () => {
			closeDialog();
			printPages(x.map(printSample).join(''));
		};
		$('p1').onclick = go2([s]);
		$('p2').onclick = go2(a);
		$('p3').onclick = closeDialog;
		if ($('p4')) $('p4').onclick = go2(k);
	};
	$('pr').onclick = ask;
	addEventListener('keydown', (e) => {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && currentView === 'count' && !dialog.open) {
			e.preventDefault();
			ask();
		}
	});
}

// ─── src/guide.js ─────────────────────────────────────────────────────────────────────────────────────

// The Guide. Its words are all here.

const guideSections = () => [
	[
		'count',
		'Counting',
		`<ul class="hl"><li>Find the cell where the lithology and the shape meet. <b>On a phone,</b> each tap adds one pebble. <b>With a mouse,</b> a click selects the cell and a double-click adds one.</li><li><b>Fewer pebbles than the target?</b> Count what there is, then choose Mark as completed. The count becomes the full number for that sample, so it isn’t listed as unfinished. If you count more later, it goes up with them. Choose it again to undo it.</li><li><b>Delete a sample</b> with the trash can below Mark as completed. It asks first, and you can undo it.</li><li>Made a mistake? Use Undo, or choose −1 and do the same again. Choose +1 to keep counting.</li><li>Double-click a lithology’s name, or tap it on a phone, for its description and to add a comment. Red text under a name means a note is still needed.</li><li>Tap the word under “Lithology” to sort the rows.</li></ul>`,
	],
	['shape', 'Shapes', `<ul class="hl">${SHAPE_CODES.map((x, i) => `<li><b>${x}</b> ${SHAPE_NAMES[i].toLowerCase()}</li>`).join('')}</ul>`],
	[
		'proj',
		'Projects',
		`<ul class="hl"><li>Tap the project name at the top to switch. The sample list, Summary and printing then cover only that project.</li><li>To compare, tick two or more there and choose Show together, or pick All projects. Summary then puts them side by side.</li><li>Setup lists every project. Double-click one, or tap it on a phone, to change its name, prefix, target, default name and pebble size. The lithology list is shared by all of them.</li><li>Two projects can use the same sample numbers.</li><li>When a project is finished, tick it in the project list and choose Archive, or use Setup. That hides it but keeps every sample. In a Google Sheet, its rows move to the “Archived” tabs, so syncing stays quick.</li></ul>`,
	],
	[
		'move',
		'Moving between samples',
		`<ul class="hl"><li><b>On a computer:</b> pick a sample from the list on the left, or choose New sample at the top of it.</li><li><b>Order:</b> in Samples, sort the list or drag it into an order of your own. The list beside Count, or the sample menu on a phone, follows it.</li><li><b>Filter:</b> in Samples, choose Filter to pick one or more people, and a month, a year or any two dates. Count, Summary, printing and CSV downloads then cover only those samples, until you choose Clear filter.</li><li><b>Hide:</b> the eye in Samples takes a sample out of Count, Summary, printing and CSV downloads without deleting it. It stays in the Samples list, fainter, so you can bring it back the same way. Hiding only applies on this device.</li><li>Export to Excel, the Google Sheet and the workbook always have everything, filtered and hidden samples included.</li><li><b>Open a sample from Samples:</b> double-click it, or tap it on a phone.</li><li><b>On a phone:</b> tap the menu button beside Undo. Pick a sample from the list, use the arrows below it to go up or down one, or tap New sample.</li></ul>`,
	],
	[
		'nos',
		'New samples',
		`<ul class="hl"><li>In Setup, enter who’s logging, and every new sample in the project starts with that name. Leave it blank to copy the previous sample.</li><li>In Setup, set a prefix and new samples continue from it, such as TS-26-001, then TS-26-002.</li><li>Import samples, in Setup, adds many at once from pasted text, a range or a file. On a computer you can drop the file anywhere on the page.</li><li>An imported table can include coordinates, dates and more. Samples you already have keep their counts and only gain coordinates and collected dates.</li><li><b>Two dates:</b> Date collected usually comes from an import, and a column just called Date is read as that. Date logged fills in when you start counting. You can change either one on the Count page. Download sample file, in the same place, shows the columns.</li><li>To enter coordinates for one sample, ${wideScreen.matches ? 'choose the pin beside the sample number on the Count page' : 'open Details on the Count page'}. UTM and latitude and longitude both work. Latitude and longitude are simpler if your samples cross zones.</li></ul>`,
	],
	['sum', 'Summary', `<p>Totals across every sample, one lithology compared between samples, and which samples need attention.</p>`],
	[
		'map',
		'The map',
		`<ul class="hl"><li>Summary has a map of the samples with coordinates. Pick a lithology, and the bigger and darker the dot, the more of it that sample has.</li><li>A dashed dot has fewer than 30 pebbles, so its share is less certain.</li><li>Tap a dot for its numbers, or to open the sample. On a phone, use Full screen to move around the map.</li><li>The background needs the internet. Without it, you get a plain grid with latitude and longitude. The street map comes from OpenStreetMap and the topographic one from Natural Resources Canada, and they can see which area you’re looking at. Choose Plain grid if that matters.</li></ul>`,
	],
	[
		'save',
		'Where samples are saved',
		`<p>Counts are kept on this device as you tap. That copy can be lost if the browser’s data is cleared, so also connect one of these, in Setup:</p><ul class="hl"><li><b>Google Sheet:</b> shares the same samples between your phone and laptop.</li><li><b>Excel file:</b> on a computer in Chrome or Edge, a workbook that saves as you count.</li></ul><p>Either one holds all your projects. Whichever you use, Export to Excel makes a copy of the projects you tick, in one file or a file each.</p><p>Each sheet in the workbook is an Excel table, so your own formulas can use names. This adds up all the granite: <code>=SUMIFS(Counts[Total],Counts[Lithology],"Granite")</code></p><p>The tables are Samples, Counts, LithologyCounts, LithologyPercent and Lithologies. To keep your own formulas, put them in an exported copy: a connected Excel file is written again each time it saves.</p><p>If two devices change the same sample before syncing, the newest version is kept. Pull down from the top to refresh.</p>`,
	],
	...(inClaude
		? []
		: [
				[
					'print',
					'Printing',
					`<ul class="hl"><li><b>Count:</b> asks what to print each time. <b>This sample</b> is one page. <b>All samples</b> is one page for each sample that has pebbles counted, in the order of the list. On a computer, pick several in the list on the left to print only those.</li><li><b>Samples and Summary:</b> print the list or the statistics.</li></ul><p>To save a PDF, choose Save as PDF in the print window.</p>`,
				],
			]),
	...(inClaude
		? [
				[
					'g-setup',
					'Connecting your Google Sheet',
					`<p>Open Setup, then tap <b>Connect my Pebble counts sheet</b>. Do the same on each device. Inside Claude it uses your Google connection, so there’s no script or key.</p>`,
				],
			]
		: [
				[
					'g-what',
					'Link, address and key',
					`<p>To share samples, the tool needs two things from your Google Sheet:</p><ul class="hl"><li>The <b>script address</b> says where your sheet is. It starts with <code>https://script.google.com</code> and ends with <code>/exec</code>.</li><li>The <b>key</b> is the password that lets the tool in.</li></ul><p>A <b>connection link</b> is both of those in one link, so there’s only one thing to open or paste. Either way connects to the same sheet and works the same afterward. The link is easier. Use the address and key if a link won’t open or paste.</p><p>All three are in the sheet’s <b>Connect</b> tab once it’s set up. Keep them private: anyone with the link, or with the address and key, can read and change what’s in the sheet.</p>`,
				],
				[
					'g-setup',
					'Setting up your Google Sheet',
					`<p>Do this once, on a computer. It takes about five minutes. Your other devices then only need the connection link.</p><p>Give this tool a sheet of its own, not one that another tool uses.</p>
<ol class="hl"><li><b>Open the sheet.</b> Use an existing one for pebble counts, or make one at <a style="color:inherit" href="https://sheets.new" target="_blank" rel="noopener">sheets.new</a>. The tool adds its own tabs.</li>
<li><b>Open Apps Script.</b> Choose Extensions, then Apps Script. Name the project something like Pebble Counter sync.</li>
<li><b>Paste in the script.</b> Select everything in the editor, delete it, paste this in and save.<br><button class="b" id="g-cp" style="margin-top:6px" disabled>Copy script</button></li>
<li><b>Run setup.</b> Pick <b>setup</b> in the menu beside Run, then click Run. The first time, Google asks for permission:<ul><li>Click Review permissions and choose your account.</li><li>Google warns that it hasn’t verified the app, which is expected for your own script. Click Advanced, then Go to Pebble Counter sync.</li><li>Click Allow. A Connect tab appears in the sheet, with your key in it.</li></ul></li>
<li><b>Deploy it.</b> Click Deploy, then New deployment. Click the gear and choose Web app.<ul><li>Execute as: <b>Me</b>.</li><li>Who has access: <b>Anyone</b>. Your key keeps everyone else out. Some work accounts don’t offer Anyone, so use a personal Google account.</li><li>Click Deploy and copy the Web app URL, the one ending in <code>/exec</code>.</li></ul></li>
<li><b>Paste that address into the Connect tab,</b> in the yellow box. A connection link appears below it.</li>
<li><b>Open the link on each device,</b> or paste it into Setup here.</li></ol>
<h4>On an iPhone</h4><p>The Home Screen app keeps its own separate samples and settings. Open the app itself, go to Setup, and paste the link there. Opening it in Safari connects only Safari.</p>`,
				],
			]),
	[
		'home',
		'Adding it to your Home Screen',
		`<ul class="hl"><li><b>iPhone:</b> open ${shortUrl} in Safari, tap Share, then Add to Home Screen.</li><li><b>Android:</b> open it in Chrome, tap the menu, then Add to Home screen.</li></ul><p>It then works without a connection. On an iPhone, removing the app can erase the samples saved in it, so sync or download them first.</p>`,
	],
	[
		'keys',
		'Shortcuts',
		`<p>These are for a computer. Press ${keyCaps('?')} on any tab to see the ones for it, or use the keyboard button.</p>${shortcutList()}`,
	],
	[
		'tips',
		'Tips',
		`<ul class="hl"><li><b>Sort the pebbles first.</b> Put each lithology in its own pile, type its code once, then press only the shape number for each pebble.</li><li><b>Use your own codes.</b> Change any lithology’s code in Setup to whatever you’ll remember.</li><li><b>Not sure what it is?</b> Double-click the lithology’s name, or tap it on a phone, to see what it looks like and how to tell it from similar rocks.</li><li><b>Fill in Setup first.</b> Enter who’s logging, a sample prefix and the pebble size, and each new sample starts with them.</li><li><b>Have a list of samples already?</b> Use Import samples in Setup, so you never type a number.</li><li><b>Before you hand it in,</b> check Needs attention in Summary. It lists low counts, missing notes and duplicate numbers.</li><li><b>Looking for a trend?</b> Compare samples in Summary shows one lithology across every sample.</li><li><b>Keep a second copy.</b> Connect a Google Sheet, or download the Excel file at the end of each day.</li><li><b>Only need the numbers?</b> The download button beside Print, on the Count page, saves one sample or all of them as a CSV.</li></ul>`,
	],
];
function openGuide(to) {
	const s = guideSections();
	openDialog(
		`<div class="dh"><button id="gm" aria-label="Contents" aria-expanded="false" aria-controls="gt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><div><h2>Guide</h2></div><button id="hx" aria-label="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="gw"><div id="gt" role="navigation" aria-label="Contents">${s.map((x) => `<button data-g="${x[0]}">${x[1]}</button>`).join('')}</div><div class="db" tabindex="-1">${s.map((x) => `<h3 id="gd-${x[0]}">${x[1]}</h3>${markSigns(x[2])}`).join('')}</div></div>`,
		1,
	);
	dialog.classList.add('gu');
	const B = dialog.querySelector('.db'),
		T = $('gt'),
		tg = (o) => {
			o === undefined ? T.classList.toggle('o') : T.classList.toggle('o', o);
			$('gm').setAttribute('aria-expanded', T.classList.contains('o'));
		};
	let pin = '';
	const mark = (k) => T.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.g === k)),
		at = (k) => {
			pin = k;
			mark(k);
			B.scrollTop = $('gd-' + k).offsetTop - B.offsetTop - 14;
		};
	B.onscroll = () => {
		if (pin) return;
		let k = s[0][0];
		for (const x of s) if ($('gd-' + x[0]).getBoundingClientRect().top <= B.getBoundingClientRect().top + 40) k = x[0];
		mark(k);
	};
	for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown'])
		B.addEventListener(
			e,
			() => {
				pin = '';
				tg(false);
			},
			{ passive: true },
		);
	$('gm').onclick = () => tg();
	T.onclick = (e) => {
		const k = e.target.dataset.g;
		if (k) {
			tg(false);
			at(k);
		}
	};
	$('hx').onclick = closeDialog;
	B.focus();
	to ? at(to) : mark(s[0][0]);
	if ($('g-cp'))
		fetch(sheetScriptUrl())
			.then((x) => {
				if (!x.ok) throw 0;
				return x.text();
			})
			.then((t) => {
				const c = t.replace("const TOOL = '';", "const TOOL = 'pebble-counter';"),
					b = $('g-cp');
				if (b) {
					b.disabled = false;
					b.onclick = async () => {
						try {
							await navigator.clipboard.writeText(c);
							b.textContent = 'Copied';
						} catch {
							b.textContent = 'Copying was blocked';
						}
						setTimeout(() => (b.textContent = 'Copy script'), 3000);
					};
				}
			})
			.catch(() => {
				if ($('g-cp')) $('g-cp').textContent = 'Go online to copy the script';
			});
}
$('help').onclick = (e) => {
	e.stopPropagation();
	openGuide();
};

// ─── src/start.js ─────────────────────────────────────────────────────────────────────────────────────

// Switching tabs, refreshing, remembering where you were, and starting up. This goes last.

function showView(v) {
	$('pjn').textContent = scopeName();
	currentView = v;
	if (v !== 'setup') $('sv').innerHTML = '';
	for (const x of ['count', 'samples', 'summary', 'setup']) $('v-' + x).hidden = x !== v;
	document
		.querySelectorAll('nav button')
		.forEach((b) => (b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
	({ count: renderCount, samples: renderSamples, summary: renderSummary, setup: renderSetup })[v]();
}
$('home').onclick = () => {
	showView('count');
	$('scr').scrollTop = 0;
};
document.querySelector('nav').onclick = (e) => {
	const v = e.target.dataset.v;
	if (!v) return;
	const same = v === currentView;
	showView(v);
	if (!same) $('scr').scrollTop = 0;
};
/* ---------- pull to refresh at the top, no bounce at the bottom ---------- */
{
	const C = $('scr'),
		P = $('ptr');
	let y0 = null,
		x0,
		pd = 0,
		going = false;
	const setP = (v, t) => {
		P.style.height = v + 'px';
		if (t != null) P.textContent = t;
	};
	C.addEventListener(
		'touchstart',
		(e) => {
			y0 = null;
			P.classList.remove('a');
			if (e.touches.length > 1 || going) return;
			y0 = e.touches[0].clientY;
			x0 = e.touches[0].clientX;
			pd = C.scrollTop <= 0 && e.target.tagName !== 'TEXTAREA' && !e.target.closest('.hd') ? 1 : 0;
		},
		{ passive: true },
	);
	C.addEventListener(
		'touchmove',
		(e) => {
			if (y0 == null || e.touches.length > 1) return;
			const dy = e.touches[0].clientY - y0,
				dx = e.touches[0].clientX - x0;
			if (Math.abs(dx) > Math.abs(dy)) return;
			if (dy < 0 && C.scrollTop + C.clientHeight >= C.scrollHeight - 1 && e.cancelable) e.preventDefault();
			if (pd && dy > 0 && C.scrollTop <= 0) {
				if (e.cancelable) e.preventDefault();
				pd = Math.min(80, dy * 0.45) + 1;
				setP(pd - 1, pd > 53 ? 'Release to refresh' : 'Pull to refresh');
			}
		},
		{ passive: false },
	);
	const end = async () => {
		if (y0 == null) return;
		y0 = null;
		P.classList.add('a');
		if (pd <= 53) {
			setP(0);
			return;
		}
		going = true;
		setP(44, 'Refreshing…');
		try {
			await refreshPage();
		} finally {
			setP(0);
			going = false;
		}
	};
	C.addEventListener('touchend', end);
	C.addEventListener('touchcancel', () => {
		y0 = null;
		setP(0);
	});
}
const isSite = !inClaude && /^http/.test(location.protocol);
const PAGE_FILES = ['./', 'assets/js/app.js', 'assets/js/lithologies.js', 'assets/css/style.css'];
let lastCode = null;
const fetchCode = () =>
	Promise.all(PAGE_FILES.map((f) => fetch(f, { cache: 'no-cache' }).then((x) => (x.ok ? x.text() : Promise.reject())))).then((t) =>
		t.join(),
	);
if (isSite)
	addEventListener('load', () =>
		setTimeout(
			() =>
				fetchCode().then(
					(t) => (lastCode = t),
					() => {},
				),
			1500,
		),
	);
async function refreshPage() {
	const t0 = Date.now();
	if (state.sh) await syncSheet();
	if (isSite && navigator.onLine)
		try {
			const t = await fetchCode();
			if (lastCode && t !== lastCode) {
				savePlace();
				return location.reload();
			}
			lastCode = t;
		} catch {}
	await new Promise((r) => setTimeout(r, Math.max(0, 400 - (Date.now() - t0))));
	showView(currentView);
	renderStatus();
	toast(state.sh ? (sheetError ? sheetError + '.' : 'Synced with Google.') : 'Up to date.');
}
// where you were: the tab, how far down, and what was open. This tab's own memory comes first. The device's covers a phone
// closing the app in the background, and is let go after half a day so a new day starts on Count.
const PLACE_KEY = 'pebble-place',
	savePlace = () => {
		if (!state) return;
		const t = JSON.stringify({
			v: currentView,
			y: $('scr').scrollTop,
			l: $('sdl').scrollTop,
			ed: openProjectName,
			pk: mapLithId,
			mo: $('meta').classList.contains('open'),
			t: Date.now(),
		});
		for (const s of [() => sessionStorage, () => localStorage])
			try {
				s().setItem(PLACE_KEY, t);
			} catch {}
	};
function restorePlace() {
	let p;
	for (const s of [() => sessionStorage, () => localStorage])
		try {
			p ||= JSON.parse(s().getItem(PLACE_KEY));
		} catch {}
	if (!p || Date.now() - p.t > 432e5 || !VIEW_NAMES[p.v]) return;
	if (p.ed === null || findProject(p.ed)) openProjectName = p.ed;
	if (findLithology(p.pk)) mapLithId = p.pk;
	$('meta').classList.toggle('open', !!p.mo);
	showView(p.v);
	const C = $('scr'),
		put = () => {
			C.scrollTop = p.y;
			$('sdl').scrollTop = p.l;
		};
	put();
	const at = C.scrollTop;
	if (document.readyState !== 'complete')
		addEventListener(
			'load',
			() =>
				requestAnimationFrame(() => {
					if (currentView === p.v && C.scrollTop === at) put();
				}),
			{ once: true },
		);
} // once fonts and the map are in, unless you've moved
addEventListener('pagehide', savePlace);
document.addEventListener('visibilitychange', () => {
	if (document.hidden) savePlace();
});
async function startTool(fallback) {
	const damaged = await openSaved(fallback);
	settleState();
	placePanels();
	setStep(1);
	showView('count');
	renderStatus();
	syncIfVisible();
	if (canLinkFile)
		databaseRequest('readonly', (s) => s.get('x'))
			.then(async (h) => {
				if (!h) return;
				linkedFile = h;
				filePermitted = (await h.queryPermission({ mode: 'readwrite' })) === 'granted';
				renderStatus();
				if (filePermitted && hasUnsavedChanges()) saveNow();
			})
			.catch(() => {});
	restorePlace();
	const F = document.fonts;
	await Promise.race([
		F
			? Promise.all(
					['400 16px Barlow', '500 16px Barlow', '600 16px Barlow', '700 28px "Barlow Semi Condensed"'].map((f) => F.load(f)),
				).catch(() => {})
			: 0,
		new Promise((r) => setTimeout(r, 700)),
	]);
	document.documentElement.classList.add('ready');
	hasStarted = true;
	if (damaged) sayDamaged(damaged);
	offerConnectionLink();
}
// Inside Claude the page can be swapped for a new version while it's open, and this carries the samples over
window.claude?.hot?.snapshot(() => state);
if (window.claude?.hot?.ready) window.claude.hot.ready(startTool);
else startTool(window.claude?.hot?.data);
}
