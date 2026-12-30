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
