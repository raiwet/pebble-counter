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
	if (!s.no || isDuplicate(s)) a.push(...[$('f-no'), $('pick'), document.querySelector('.sr[aria-current]')].filter(Boolean));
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
