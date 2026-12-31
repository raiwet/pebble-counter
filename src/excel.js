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
