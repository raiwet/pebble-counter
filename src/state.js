const SHAPE_CODES = ['ANG', 'S-A', 'S-R', 'RND', 'W-R'],
	SHAPE_NAMES = ['Angular', 'Sub-angular', 'Sub-rounded', 'Rounded', 'Well rounded'];
const STORAGE_KEY = 'pebble-counter-v1',
	newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const VERSION = '0.18'; // shown in Setup; CHANGELOG.md says what each one changed
const today = () => {
	const d = new Date();
	return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
};
const DEFAULT_PROJECT = 'Recon Till Sampling Proj.';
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
const readLocal = () => {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY));
	} catch {
		return null;
	}
};
let notKeptWarnings = 0;
const upgradeState = (s) => {
	if (Array.isArray(s.del)) s.del = Object.fromEntries(s.del.map((x) => [x, Date.now()]));
	s.del ||= {};
	s.sort ||= 'form';
	s.lu ??= 0;
	s.at ||= {};
	if (!s.projects) {
		// from before there were projects: the old settings go to the default project, and every name in use becomes one
		const dp = s.dp ?? DEFAULT_PROJECT,
			low = (x) => x.toLowerCase();
		s.projects = [];
		s.samples.forEach((x) => {
			x.project = (x.project || '').trim() || dp || NO_PROJECT;
		});
		for (const n of new Set([dp || NO_PROJECT, ...s.samples.map((x) => x.project)]))
			if (!s.projects.some((q) => low(q.name) === low(n)))
				s.projects.push(
					newProjectRecord(n, { target: s.target ?? 100, u: Date.now(), ...(n === dp ? { prefix: s.prefix || '', by: s.db || '' } : {}) }),
				);
		const c = s.samples.find((x) => x.uid === s.cur) || s.samples[0];
		s.cp = s.projects.find((q) => low(q.name) === low(c.project)).name;
		s.sc = [s.cp];
		s.samples.forEach((x) => (x.project = s.projects.find((q) => low(q.name) === low(x.project)).name));
		for (const k of ['dp', 'db', 'prefix', 'target']) delete s[k];
	}
	s.lith = tidyLithologies(s.lith, s.samples);
	delete s.later;
	return s;
};
let databaseTimer,
	databaseSaves = 0;
const saveState = () => {
	state.t = Date.now();
	let ok = true;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		ok = false;
	}
	clearTimeout(databaseTimer);
	databaseTimer = setTimeout(
		() =>
			databaseRequest('readwrite', (s) => s.put(JSON.stringify(state), 's')).then(
				() => {
					if (!databaseSaves++) navigator.storage?.persist?.().catch(() => {});
				},
				() => {
					if (!ok && !notKeptWarnings++) warnNotKept();
				},
			),
		250,
	);
};
const warnNotKept = () => {
	{
		toast('This browser is not keeping counts between visits. Save before you close the page.');
	}
};
const currentSample = () => state.samples.find((s) => s.uid === state.cur) || state.samples[0];
/* projects: S.cp takes new samples; S.sc is what is showing, a list of names or null for all that aren't archived */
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
