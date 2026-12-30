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
