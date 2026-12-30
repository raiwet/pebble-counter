// Excel and CSV files: making them, and merging one back in. In the workbook, Samples and Counts are the data and the
// other sheets are formulas on top of them.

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
	const head = (w, h, wd) => {
		w.addRow(h);
		w.columns.forEach((c, i) => (c.width = wd[i] ?? 13));
		const r = w.getRow(1);
		r.height = 32;
		r.eachCell((c) => {
			c.font = { ...F, bold: true };
			c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFCF1F' } };
			c.alignment = { wrapText: true, vertical: 'middle' };
		});
		w.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];
	};
	const by = (s, k) => Object.entries(s.c).reduce((x, [id, a]) => (findLithology(id)?.name ? x + a[k] : x), 0),
		rows = [];
	ss.forEach((s) =>
		li.forEach((l) => {
			if (sumCounts(s.c[l.id]) || s.n[l.id]) rows.push([s, l]);
		}),
	);
	const M = Math.max(2, rows.length + 1),
		rg = (c) => `Counts!$${c}$2:$${c}$${M}`;
	head(
		sm,
		[
			'Sample no.',
			'Project',
			'Date logged',
			'Logged by',
			'Total pebbles',
			...SHAPE_CODES,
			'Remarks',
			'ID',
			'Last edited',
			'Label',
			'Easting',
			'Northing',
			'Zone',
			'Latitude',
			'Longitude',
			'Datum',
			'All counted',
			'Date collected',
		],
		[16, 28, 12, 16, 10, 8, 8, 8, 8, 8, 44, 8, 8, 8, 12, 12, 10, 12, 12, 10, 12, 12],
	);
	// numbers can repeat between projects, so everything is matched on the hidden ID
	const multi = new Set(ss.map((s) => s.project)).size > 1,
		lab = (s) => (multi ? `${s.no || 'Not numbered'}, ${s.project}` : s.no);
	ss.forEach((s, i) => {
		const r = i + 2;
		sm.addRow([
			s.no,
			s.project,
			s.date ? new Date(s.date + 'T00:00:00Z') : null,
			s.by,
			{ formula: `SUM(F${r}:J${r})`, result: pebbleTotal(s) },
			...SHAPE_CODES.map((_, k) => ({ formula: `SUMIFS(${rg(columnLetter(k + 3))},${rg('K')},L${r})`, result: by(s, k) })),
			s.remarks,
			s.uid,
			s.u,
			lab(s),
			...(s.geo
				? s.geo.z
					? [+s.geo.x, +s.geo.y, s.geo.z, null, null, s.geo.d]
					: [null, null, null, +s.geo.y, +s.geo.x, s.geo.d]
				: [, , , , , ,].fill(null)),
			s.all ? 'yes' : null,
			s.coll ? new Date(s.coll + 'T00:00:00Z') : null,
		]);
		sm.getCell('C' + r).numFmt = sm.getCell('V' + r).numFmt = 'yyyy-mm-dd';
		sm.getCell('K' + r).alignment = { wrapText: true, vertical: 'top' };
	});
	head(
		ct,
		['Sample no.', 'Lithology', ...SHAPE_CODES, 'Total', 'Comments', 'Project', 'Sample ID', 'Row key', 'Lithology ID'],
		[16, 30, 8, 8, 8, 8, 8, 8, 40, 28],
	);
	rows.forEach(([s, l], i) => {
		const r = i + 2,
			a = s.c[l.id] || [0, 0, 0, 0, 0];
		ct.addRow([
			s.no,
			l.name,
			...a,
			{ formula: `SUM(C${r}:G${r})`, result: sumCounts(a) },
			s.n[l.id] || null,
			s.project,
			s.uid,
			{ formula: `K${r}&"|"&B${r}`, result: s.uid + '|' + l.name },
			l.id,
		]);
	});
	for (const c of [12, 13, 14]) sm.getColumn(c).hidden = true;
	for (const c of [11, 12, 13]) ct.getColumn(c).hidden = true;
	sm.autoFilter = `A1:K${N}`;
	ct.autoFilter = `A1:J${M}`;
	const h = ['Sample no.', 'Total', ...li.map((l) => l.name), 'Project'],
		w = [16, 8, ...li.map(() => 14), 28];
	head(lc, h, w);
	head(lp, h, w);
	for (const x of [lc, lp]) x.getRow(1).height = 48;
	const E = columnLetter(li.length + 2);
	ss.forEach((s, i) => {
		const r = i + 2,
			t = pebbleTotal(s);
		lc.addRow([
			{ formula: `Samples!A${r}`, result: s.no },
			{ formula: `SUM(C${r}:${E}${r})`, result: t },
			...li.map((l, j) => ({
				formula: `SUMIFS(${rg('H')},${rg('L')},Samples!$L${r}&"|"&${columnLetter(j + 3)}$1)`,
				result: sumCounts(s.c[l.id]),
			})),
			{ formula: `Samples!B${r}`, result: s.project },
		]);
		lp.addRow([
			{ formula: `Samples!A${r}`, result: s.no },
			{ formula: `'Lithology counts'!B${r}`, result: t },
			...li.map((l, j) => ({
				formula: `IF($B${r}=0,0,'Lithology counts'!${columnLetter(j + 3)}${r}/$B${r})`,
				result: t ? sumCounts(s.c[l.id]) / t : 0,
			})),
			{ formula: `Samples!B${r}`, result: s.project },
		]);
		for (let j = 0; j < li.length; j++) {
			lc.getRow(r).getCell(j + 3).numFmt = '0;-0;"–"';
			lp.getRow(r).getCell(j + 3).numFmt = '0.0%;-0.0%;"–"';
		}
		for (const x of [lc, lp])
			x.getRow(r).eachCell((c, n) => {
				if (n > 1 && n < li.length + 3) c.alignment = { horizontal: 'right' };
			});
	});
	head(ll, ['ID', 'Code', 'Lithology', 'Comment reminder', 'Hidden', 'Notes'], [14, 9, 32, 26, 9, 60]);
	state.lith.filter((l) => l.name).forEach((l) => ll.addRow([l.id, l.code, l.name, l.ask, l.off ? 'yes' : '', l.tip || '']));
	// Form: the paper sheet, filled for whichever sample is picked in C3
	const s = ss.find((x) => x.uid === state.cur) || ss.at(-1),
		lk = (c) => `IFERROR(INDEX(Samples!$${c}$2:$${c}$${N},MATCH($C$3,Samples!$N$2:$N$${N},0)),"")`;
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
	put('C3', s ? lab(s) : '');
	put('J3', { formula: lk('L'), result: s?.uid || '' });
	fm.getColumn(10).hidden = true;
	fm.getCell('C3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFCF1F' } };
	fm.getCell('C3').font = { ...F, bold: true };
	if (s) fm.getCell('C3').dataValidation = { type: 'list', allowBlank: true, formulae: [`Samples!$N$2:$N$${N}`] };
	put('A4', 'Project:', 1);
	fm.mergeCells('C4:F4');
	put('C4', { formula: lk('B'), result: s?.project || '' });
	put('G3', 'Date:', 1);
	put('H3', { formula: lk('C'), result: s?.date ? new Date(s.date + 'T00:00:00Z') : '' });
	fm.getCell('H3').numFmt = 'yyyy-mm-dd';
	fm.getCell('H3').alignment = { horizontal: 'left' };
	put('G4', 'Logged by:', 1);
	put('H4', { formula: lk('D'), result: s?.by || '' });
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
			...SHAPE_CODES.map((_, k) => ({ formula: `SUMIFS(${rg(columnLetter(k + 3))},${rg('L')},$J$3&"|"&$A${r})`, result: a[k] })),
			{ formula: `SUM(B${r}:F${r})`, result: sumCounts(a) },
			{ formula: `IFERROR(INDEX(${rg('I')},MATCH($J$3&"|"&$A${r},${rg('L')},0))&"","")`, result: s?.n[l.id] || '' },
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
	put('B' + (T + 2), { formula: lk('K') + '&""', result: s?.remarks || '' });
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
