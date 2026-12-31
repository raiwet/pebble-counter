// The Count tab: the table of lithologies and shapes, adding and undoing pebbles, searching and the keyboard.

// on screen, the cell flashes; a short message is only for a change you couldn't see, and for Undo
// the fullest cell in the sample sets the top of the scale, but not until it holds 8, so the first few pebbles stay faint
const heatScale = (s) => {
	const m = Math.max(8, ...Object.values(s.c).flat());
	return (v) => (v ? Math.round(14 + (61 * (v - 1)) / (m - 1)) + '%' : '');
};
const isCellVisible = (b) => {
	if (!b || b.closest('.lr').hidden) return false;
	const y = b.getBoundingClientRect(),
		v = $('scr').getBoundingClientRect();
	return (
		y.top >= $('top').getBoundingClientRect().bottom - 2 &&
		y.bottom <= v.bottom + 2 - (wideScreen.matches && !$('trow').hidden ? $('trow').offsetHeight : 0)
	);
};
const briefToast = (m) => {
	const T = $('toast');
	if (!T.hidden && T.querySelector('button')) return;
	toast(m);
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (T.hidden = true), 2000);
};
function addPebble(lid, k, d = stepSize, un) {
	const s = currentSample(),
		a = s.c[lid] || (s.c[lid] = [0, 0, 0, 0, 0]),
		was = a[k];
	a[k] = Math.max(0, was + d);
	const real = a[k] - was;
	if (!real) return toast('That cell is already at zero.');
	if (!s.date) {
		s.date = today();
		$('f-date').value = s.date;
	}
	if (!un) {
		undoHistory.push([s.uid, lid, k, real]);
		if (undoHistory.length > 500) undoHistory.shift();
		lastLithId = lid;
	}
	touchSample(s);
	renderCells();
	const said = (un ? 'Undid ' : real < 0 ? 'Removed ' : 'Added ') + findLithology(lid).name + ', ' + SHAPE_NAMES[k].toLowerCase();
	$('last').textContent = said; // read out by screen readers
	const b = document.querySelector(`[data-c="${lid}.${k}"]`);
	if (b) {
		b.classList.add('fl');
		setTimeout(() => b.classList.remove('fl'), 350);
	}
	setTimeout(() => {
		if (un || !isCellVisible(b)) briefToast(said + '.');
	});
	navigator.vibrate?.(12);
	const T = targetOf(s);
	if (!un && !s.all && T && real > 0 && pebbleTotal(s) >= T && pebbleTotal(s) - real < T) toast(`Target of ${T} reached.`);
}
function undoLast() {
	const h = undoHistory.pop();
	if (!h) return;
	const hs = state.samples.find((s) => s.uid === h[0]);
	if (hs && state.cur !== h[0]) {
		if (!inScope(hs)) showProjects([hs.project]);
		state.cur = h[0];
		renderCount();
	}
	if (currentSample().uid === h[0]) addPebble(h[1], h[2], -h[3], true);
	renderCells();
}
function renderCount() {
	const s = currentSample();
	$('f-project').innerHTML = projectsAZ()
		.filter((q) => !q.archived || q.name === s.project)
		.map((q) => `<option>${escapeHtml(q.name)}</option>`)
		.join('');
	for (const f of ['no', 'project', 'coll', 'date', 'by', 'remarks']) $('f-' + f).value = s[f] || '';
	$('hd').innerHTML =
		`<div><button id="srt" aria-label="Sort lithologies, now ${LITH_SORT_LABELS[state.sort]}">Lithology<small>${LITH_SORT_LABELS[state.sort]}</small></button></div>` +
		SHAPE_CODES.map((h, i) => `<div title="${SHAPE_NAMES[i]}"><kbd>${i + 1}</kbd>${h}</div>`).join('') +
		'<div style="align-self:end"><span class="tl">Total</span><span class="ts">Tot.</span></div>';
	$('grid').innerHTML =
		sortedLithologies()
			.map(
				(l) =>
					`<div class="g lr" data-l="${escapeHtml(l.id)}"><button class="nm" data-n="${escapeHtml(l.id)}"></button>${SHAPE_CODES.map((_, k) => `<button data-c="${escapeHtml(l.id)}.${k}"></button>`).join('')}<div class="rt"></div></div>`,
			)
			.join('') +
		'<div id="none" hidden></div><div id="trow" class="g"><div>Total</div>' +
		SHAPE_CODES.map(() => '<div></div>').join('') +
		'<div></div></div>';
	$('last').textContent = '';
	renderCells();
	filterLithologies();
	renderBanner();
}
function renderCells() {
	const s = currentSample(),
		t = pebbleTotal(s),
		ht = heatScale(s);
	document.querySelectorAll('.lr').forEach((r) => {
		const l = findLithology(r.dataset.l),
			a = s.c[l.id] || [],
			n = s.n[l.id],
			need = l.ask && sumCounts(a) && !n;
		const m = l.name.match(/^(.*?)\s*(\(.*\))?$/);
		r.children[0].innerHTML = `${escapeHtml(m[1])}<small class="${need ? 'need' : ''}">${n ? escapeHtml(n) : need ? 'Add: ' + escapeHtml(l.ask.toLowerCase()) : `<span class="cd">${escapeHtml(l.code)} </span>${escapeHtml(m[2] || '')}`}</small>`;
		r.children[0].setAttribute('aria-label', l.name + ', description and comment');
		for (let k = 0; k < 5; k++) {
			const b = r.children[k + 1],
				v = a[k] || 0;
			b.textContent = v || '';
			b.classList.toggle('on', v > 0);
			b.style.setProperty('--h', ht(v));
			b.setAttribute('aria-label', `${l.name}, ${SHAPE_NAMES[k]}, ${v}`);
		}
		r.children[6].textContent = sumCounts(a) || '';
	});
	[...$('trow').children].forEach((d, i) => {
		if (i) d.textContent = (i < 6 ? Object.values(s.c).reduce((x, a) => x + a[i - 1], 0) : t) || '';
	});
	const T = targetOf(s),
		B = $('next');
	B.disabled = !s.all && !t;
	B.setAttribute('aria-pressed', !!s.all);
	B.textContent = s.all ? '✓ Completed' : 'Mark as completed';
	$('tot').innerHTML = t + (T ? `<small> / ${T}</small>` : '');
	$('prog').firstElementChild.style.width = (T ? Math.min(100, (t / T) * 100) : 0) + '%';
	$('undo').disabled = !undoHistory.length;
	renderSampleBar();
	const bar = (n, v, c) =>
		`<div class="bar"><span title="${escapeHtml(n)}">${c ? `<span class="lc">${escapeHtml(c)}</span>` : ''}<span class="ln">${escapeHtml(n)}</span></span><b>${v} (${Math.round((v / t) * 100)}%)</b><i style="width:${(v / t) * 100}%"></i></div>`;
	$('sum').innerHTML = t
		? '<h2>Lithology</h2><div>' +
			topLithologies(s)
				.map(([l, v]) => bar(l.name, v, l.code))
				.join('') +
			'</div><h2>Shape</h2><div>' +
			SHAPE_CODES.map((_, k) => [SHAPE_NAMES[k], Object.values(s.c).reduce((x, a) => x + a[k], 0)])
				.filter((x) => x[1])
				.map((x) => bar(...x))
				.join('') +
			'</div>'
		: '<h2>Lithology</h2><p class="dim">The breakdown builds here as you count.</p>';
}
function filterLithologies() {
	const q = $('q').value.trim().toLowerCase();
	$('qx').hidden = !$('q').value;
	searchHit = null;
	let best = 9;
	document.querySelectorAll('.lr').forEach((r) => {
		const l = findLithology(r.dataset.l),
			n = l.name.toLowerCase(),
			c = l.code.toLowerCase();
		const k = !q
			? 9
			: c === q
				? 0
				: n.startsWith(q)
					? 1
					: c.startsWith(q)
						? 2
						: n.split(/[\s/(-]+/).some((w) => w.startsWith(q))
							? 3
							: q.length > 1 && n.includes(q)
								? 4
								: 9;
		r.hidden = !!q && k === 9;
		r.classList.toggle('mt', !!q && k < 9);
		r.classList.remove('hit');
		if (k < best) {
			best = k;
			searchHit = l.id;
		}
	});
	if (searchHit) document.querySelector(`.lr[data-l="${searchHit}"]`).classList.add('hit');
	const no = $('none'),
		nf = !!q && !searchHit;
	no.hidden = !nf;
	$('trow').hidden = !!q;
	$('grid').style.minHeight = q && !wideScreen.matches ? '100vh' : '';
	if (nf) {
		no.innerHTML = `<p>No lithology matches “${escapeHtml($('q').value.trim())}”</p><div class="row"><button class="b" data-cl="1">Clear search</button><button class="b" data-ad="1">Add it as a lithology</button></div>`;
	}
}
const scrollToFirstMatch = () => {
	const y = $('lay').offsetTop;
	$('scr').scrollTop = wideScreen.matches ? Math.min($('scr').scrollTop, y) : y;
};
$('q').oninput = () => {
	filterLithologies();
	scrollToFirstMatch();
};
$('q').onfocus = () => {
	if ($('scr').scrollTop > $('lay').offsetTop) scrollToFirstMatch();
};
$('hd').onclick = (e) => {
	if (!e.target.closest('#srt')) return;
	const k = Object.keys(LITH_SORT_LABELS);
	state.sort = k[(k.indexOf(state.sort) + 1) % 3];
	saveState();
	renderCount();
};
$('qx').onclick = () => {
	$('q').value = '';
	filterLithologies();
	$('q').focus();
};
$('q').onkeydown = (e) => {
	const sd = e.shiftKey && !/^[1-5]$/.test(e.key) && /^Digit[1-5]$/.test(e.code);
	if ((sd || /^[1-5]$/.test(e.key)) && !e.ctrlKey && !e.metaKey) {
		e.preventDefault();
		const q = $('q').value.trim(),
			l = q ? searchHit : lastLithId;
		if (!l) return toast(q ? 'No lithology matches “' + q + '”.' : 'Type a lithology first.');
		addPebble(l, (sd ? e.code[5] : e.key) - 1, sd ? -stepSize : stepSize);
		$('q').value = '';
		filterLithologies();
	} else if (e.key === 'Escape') {
		$('q').value = '';
		filterLithologies();
	}
};
let focusedCell = { l: null, k: 0 }; // where the arrow keys are in the table; k is -1 on the name
function landOnCell() {
	const x = document.querySelector(`.lr[data-l="${focusedCell.l}"]`);
	if (!x) return;
	x.children[focusedCell.k + 1].focus({ preventScroll: true });
	const C = $('scr'),
		v = C.getBoundingClientRect(),
		y = x.getBoundingClientRect(),
		t = $('top').getBoundingClientRect().bottom,
		b = v.bottom - (wideScreen.matches && !$('trow').hidden ? $('trow').offsetHeight : 0);
	if (y.top < t) C.scrollTop -= t - y.top;
	else if (y.bottom > b) C.scrollTop += y.bottom - b;
}
$('grid').addEventListener('focusin', (e) => {
	const x = e.target.closest('.lr');
	if (x) focusedCell = { l: x.dataset.l, k: [...x.children].indexOf(e.target) - 1 };
});
document.addEventListener('keydown', (e) => {
	if (currentView !== 'count' || $('dlg').open) return;
	const inp = /INPUT|TEXTAREA/.test(e.target.tagName);
	if ((e.ctrlKey || e.metaKey) && e.key === 'z' && (!inp || (e.target === $('q') && !$('q').value))) {
		e.preventDefault();
		return undoLast();
	}
	if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
		e.preventDefault();
		return $('next').click();
	}
	if (/^Arrow(Up|Down)$/.test(e.key) && (e.ctrlKey || e.metaKey)) {
		e.preventDefault();
		const v = countList(),
			i = v.indexOf(currentSample()) + (e.key === 'ArrowUp' ? -1 : 1);
		if (v[i]) {
			const g = $('grid').contains(e.target);
			openSample(v[i].uid);
			if (g) landOnCell();
		}
		return;
	}
	if (e.target === $('sdl') || e.ctrlKey || e.metaKey || e.altKey) return;
	const inQ = e.target === $('q'),
		cell = $('grid').contains(e.target) && e.target.closest('.lr');
	if (cell && e.key === 'Enter') {
		e.preventDefault();
		return e.target.dataset.n
			? openLithology(e.target.dataset.n)
			: e.target.dataset.c && e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: e.shiftKey }));
	}
	if (cell && e.key === 'Escape') return e.target.blur();
	if (/^Arrow/.test(e.key) && !e.shiftKey && (!inp || (inQ && (!$('q').value || /Up|Down/.test(e.key))))) {
		e.preventDefault();
		const v = [...document.querySelectorAll('.lr')].filter((x) => !x.hidden);
		if (!v.length) return;
		let y = v.findIndex((x) => x.dataset.l === focusedCell.l);
		if (!cell) {
			if (y < 0 || (inQ && $('q').value)) focusedCell = { l: v[0].dataset.l, k: 0 };
		} else {
			if (e.key === 'ArrowUp') y = Math.max(0, y - 1);
			if (e.key === 'ArrowDown') y = Math.min(v.length - 1, y + 1);
			if (e.key === 'ArrowLeft') focusedCell.k = Math.max(-1, focusedCell.k - 1);
			if (e.key === 'ArrowRight') focusedCell.k = Math.min(4, focusedCell.k + 1);
			focusedCell.l = v[Math.max(0, y)].dataset.l;
		}
		return landOnCell();
	}
	if (!inp && !e.ctrlKey && !e.metaKey && !e.altKey && (/^[a-z1-5]$/i.test(e.key) || (e.shiftKey && /^Digit[1-5]$/.test(e.code)))) {
		$('q').focus({ preventScroll: true });
		if (!/[a-z]/i.test(e.key)) {
			e.preventDefault();
			$('q').onkeydown(e);
		}
	}
});
let gridUsedByMouse = false;
$('grid').addEventListener('pointerdown', (e) => (gridUsedByMouse = e.pointerType === 'mouse'), true);
$('grid').onclick = (e) => {
	const b = e.target.closest('button');
	if (!b) return;
	if (b.dataset.cl) {
		$('q').value = '';
		filterLithologies();
		return $('q').focus();
	}
	if (b.dataset.ad) {
		let n = $('q').value.trim();
		n = n[0].toUpperCase() + n.slice(1);
		state.lith.push({ id: 'X' + newId(), code: '', name: n, ask: '', off: false });
		lithologiesChanged();
		$('q').value = '';
		renderCount();
		$('q').value = n;
		filterLithologies();
		return toast(n + ' added to the list.');
	}
	if (b.dataset.n) {
		// with a mouse, one click selects the name and two open it, like the cells
		if (gridUsedByMouse && e.detail) {
			b.focus({ preventScroll: true });
			if (e.detail !== 2) return;
		}
		return openLithology(b.dataset.n);
	}
	const [l, k] = b.dataset.c.split('.');
	if (gridUsedByMouse && e.detail && !e.shiftKey) {
		b.focus({ preventScroll: true });
		if (e.detail % 2) return;
	}
	addPebble(l, +k, e.shiftKey ? -stepSize : stepSize);
	if (!gridUsedByMouse && e.detail) b.blur();
	if ($('q').value) {
		$('q').value = '';
		filterLithologies();
	}
};
let lastRightClick = {};
$('grid').oncontextmenu = (e) => {
	const b = e.target.closest('[data-c]');
	if (!b || !matchMedia('(pointer:fine)').matches) return;
	e.preventDefault();
	b.focus({ preventScroll: true });
	const two = lastRightClick.b === b && e.timeStamp - lastRightClick.t < 500;
	lastRightClick = two ? {} : { b, t: e.timeStamp };
	if (!two) return;
	const [l, k] = b.dataset.c.split('.');
	addPebble(l, +k, -stepSize);
};
const setStep = (n) => {
	stepSize = n;
	document.querySelectorAll('#step button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.s === n));
	$('grid').classList.toggle('rm', n < 0);
};
$('step').onclick = (e) => e.target.dataset.s && setStep(+e.target.dataset.s);
$('undo').onclick = undoLast;
$('f-project').onchange = (e) => {
	const s = currentSample(),
		was = s.project,
		v = e.target.value;
	s.project = v;
	touchSample(s);
	if (!inScope(s)) showProjects([v]);
	else renderSampleBar();
	if (isUsed(s))
		toast(`Moved to ${v}.`, 'Undo', () => {
			s.project = was;
			touchSample(s);
			if (!inScope(s)) showProjects([was]);
			else showView(currentView);
		});
};
for (const f of ['no', 'by', 'remarks'])
	$('f-' + f).oninput = (e) => {
		const s = currentSample();
		if (f === 'no') delete s.auto;
		s[f] = f === 'no' ? e.target.value.trim() : e.target.value;
		touchSample(s);
		renderSampleBar();
	};
$('f-no').onchange = () => {
	if (isDuplicate(currentSample())) toast('Another sample already uses this number.');
};
$('more').onclick = () => {
	$('meta').classList.toggle('open');
	renderSampleBar();
};
