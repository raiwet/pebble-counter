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
