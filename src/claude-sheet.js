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
