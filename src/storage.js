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
