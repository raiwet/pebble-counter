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
