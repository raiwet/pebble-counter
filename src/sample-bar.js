// Getting from sample to sample: the list on the left on a computer, and the sample menu on a phone.

const sampleRow = (s, before, many, on) => {
	const t = pebbleTotal(s),
		T = targetOf(s);
	return `${many && s.project !== before?.project ? `<div class="sph">${escapeHtml(s.project)}</div>` : ''}<button class="sr" data-u="${escapeHtml(s.uid)}" ${s.uid === state.cur ? 'aria-current="true"' : ''} tabindex="-1" aria-selected="${on}" title="${escapeHtml(s.no)}"><span><bdi dir="ltr">${escapeHtml(s.no || 'No sample number')}</bdi></span><span>${t}${T ? ' / ' + T : ''}</span>${T ? `<i style="--p:${Math.min(100, (t / T) * 100)}%"></i>` : ''}</button>`;
};
const sampleCountLabel = () => {
	const n = samplesInScope().filter(isUsed).length;
	return state.f || hiddenCount() ? `${visibleSamples().length} of ${n}` : n || '';
};
// the button says just New when the whole label doesn't fit
const fitNewSampleButton = () => {
	const x = $('sdh'),
		n = $('sdn');
	x.classList.remove('tite');
	x.classList.toggle('tite', x.scrollWidth > x.clientWidth || n.scrollWidth > n.clientWidth);
};
new ResizeObserver(fitNewSampleButton).observe($('side'));
function renderSidebar() {
	if (!wideScreen.matches) return;
	const q = $('sdq').value.trim().toLowerCase(),
		all = countList(),
		many = shownProjects().length > 1,
		a = all.filter((s) => s.no.toLowerCase().includes(q));
	$('sdn').textContent = sampleCountLabel();
	$('sdf').innerHTML = filterNotice();
	selectedIds = new Set(a.filter((s) => selectedIds.has(s.uid)).map((s) => s.uid));
	if (selectedIds.size < 2) selectedIds = new Set([state.cur]);
	$('sdb').classList.toggle('on', selectedIds.size > 1);
	if (selectedIds.size > 1) $('sdb').firstElementChild.textContent = selectedIds.size + ' selected';
	$('sdl').innerHTML =
		a.map((s, i) => sampleRow(s, a[i - 1], many, selectedIds.has(s.uid))).join('') ||
		'<p class="dim" style="padding:0 16px">No sample matches.</p>';
	$('sda').disabled = hasBlankSample();
	fitNewSampleButton();
}
// drag the line beside either side panel; the widths stay on this device
{
	const R = document.documentElement,
		W = (() => {
			try {
				return JSON.parse(localStorage.getItem('pebble-widths')) || {};
			} catch {
				return {};
			}
		})();
	const G = { gL: ['lw', $('side'), 215, () => innerWidth * 0.32, 1], gR: ['rw', $('rp'), 244, () => innerWidth * 0.38, -1] };
	for (const [id, [k, el, lo, hi, dir]] of Object.entries(G)) {
		const g = $(id),
			set = (v) => {
				if (v == null) {
					delete W[k];
					R.style.removeProperty('--' + k);
				} else {
					W[k] = Math.round(Math.max(lo, Math.min(hi(), v)));
					R.style.setProperty('--' + k, W[k] + 'px');
				}
			},
			keep = () => {
				try {
					localStorage.setItem('pebble-widths', JSON.stringify(W));
				} catch {}
				g.setAttribute('aria-valuenow', Math.round(el.getBoundingClientRect().width));
				if (state) renderSampleBar();
			};
		if (W[k] >= lo) R.style.setProperty('--' + k, W[k] + 'px');
		let d = null;
		g.addEventListener('pointerdown', (e) => {
			if (e.button) return;
			e.preventDefault();
			d = { x: e.clientX, w: el.getBoundingClientRect().width };
			g.setPointerCapture(e.pointerId);
			g.classList.add('on');
			document.body.classList.add('rsz');
		});
		g.addEventListener('pointermove', (e) => {
			if (d && e.clientX !== d.x) set(d.w + (e.clientX - d.x) * dir);
		});
		const end = () => {
			if (!d) return;
			d = null;
			g.classList.remove('on');
			document.body.classList.remove('rsz');
			keep();
		};
		g.addEventListener('pointerup', end);
		g.addEventListener('pointercancel', end);
		g.addEventListener('dblclick', () => {
			set(null);
			keep();
		});
		g.addEventListener('keydown', (e) => {
			const n = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
			if (n) {
				e.preventDefault();
				e.stopPropagation();
				set(el.getBoundingClientRect().width + n * dir);
				keep();
			} else if (e.key === 'Home') {
				e.preventDefault();
				set(null);
				keep();
			}
		});
	}
}
$('sdq').oninput = renderSidebar;
$('sda').onclick = () => startSample();
let selectedIds = new Set(),
	selectionAnchor = null;
const listedIds = () => [...document.querySelectorAll('.sr')].map((x) => x.dataset.u);
const idsBetween = (a, b) => {
	const u = listedIds(),
		i = u.indexOf(a),
		j = u.indexOf(b);
	return i < 0 ? [b] : u.slice(Math.min(i, j), Math.max(i, j) + 1);
};
$('sdl').onclick = (e) => {
	const b = e.target.closest('.sr');
	if (!b) return;
	const u = b.dataset.u;
	if (e.shiftKey) selectedIds = new Set(idsBetween(selectionAnchor || state.cur, u));
	else if (e.ctrlKey || e.metaKey) {
		if (!selectedIds.size) selectedIds.add(state.cur);
		selectedIds.has(u) ? selectedIds.delete(u) : selectedIds.add(u);
		selectionAnchor = u;
	} else {
		selectedIds = new Set([u]);
		selectionAnchor = u;
		openSample(u);
	}
	renderSidebar();
	$('sdl').focus({ preventScroll: true });
};
let selectionEnd = null;
$('sdl').onkeydown = (e) => {
	const c = e.ctrlKey || e.metaKey;
	if (e.key === 'Delete' || e.key === 'Backspace') {
		e.preventDefault();
		return askDeleteSamples(state.samples.filter((s) => (selectedIds.size ? selectedIds.has(s.uid) : s.uid === state.cur)));
	}
	if (c && e.key.toLowerCase() === 'a') {
		e.preventDefault();
		selectedIds = new Set(listedIds());
		return renderSidebar();
	}
	if (e.key === 'Escape') {
		selectedIds = new Set([state.cur]);
		selectionAnchor = state.cur;
		return renderSidebar();
	}
	if (/^Arrow(Up|Down)$/.test(e.key)) {
		e.preventDefault();
		e.stopPropagation();
		const u = listedIds(),
			d = e.key === 'ArrowUp' ? -1 : 1,
			from = e.shiftKey && selectionEnd && selectedIds.size > 1 ? selectionEnd : state.cur,
			n = u[u.indexOf(from) + d];
		if (!n) return;
		if (e.shiftKey) {
			selectionEnd = n;
			selectedIds = new Set(idsBetween(selectionAnchor || state.cur, n));
			renderSidebar();
			document.querySelector(`.sr[data-u="${n}"]`).scrollIntoView({ block: 'nearest' });
		} else {
			selectionEnd = null;
			selectedIds = new Set([n]);
			selectionAnchor = n;
			openSample(n);
		}
		$('sdl').focus({ preventScroll: true });
	}
};
$('sdd').onclick = () => askDeleteSamples(state.samples.filter((s) => selectedIds.has(s.uid)));
const placePanels = () => {
	const hd = document.querySelector('header'),
		C = $('scr');
	if (wideScreen.matches) C.before(hd);
	else C.prepend(hd);
	(sidePanelScreen.matches ? $('rpt') : document.querySelector('#lay>section')).append($('end'));
	if (state) renderSampleBar();
};
sidePanelScreen.onchange = placePanels;
wideScreen.onchange = placePanels;
// a long sample number shows its end, not its start, until you tap it
const fitSampleNumber = () => {
	const e = $('f-no');
	$('nov').firstElementChild.textContent = e.value;
	e.parentNode.classList.toggle('long', e.scrollWidth > e.clientWidth + 1);
};
addEventListener('resize', fitSampleNumber);
$('f-no').addEventListener('blur', fitSampleNumber);
$('sdel').onclick = () => askDeleteSamples([currentSample()]);
function renderSampleBar() {
	$('sdel').disabled = !isUsed(currentSample());
	renderSidebar();
	const s = currentSample();
	$('pjn').textContent = scopeName();
	$('mrt').textContent = [s.by, s.date || s.coll].filter(Boolean).join(', ') || 'Add';
	$('geo2').textContent = s.geo ? coordinatesLabel(s.geo) : 'Add coordinates';
	$('geo').classList.toggle('has', !!s.geo);
	$('geo').title = s.geo ? 'Coordinates: ' + coordinatesLabel(s.geo) : 'Add coordinates';
	$('geo').setAttribute('aria-label', $('geo').title);
	$('more').setAttribute('aria-expanded', $('meta').classList.contains('open'));
	fitSampleNumber();
}
function openSample(id) {
	state.cur = id;
	state.at[currentSample().project] = id;
	saveState();
	setStep(1);
	lastLithId = null;
	$('q').value = '';
	renderCount();
	document.querySelector('.sr[aria-current]')?.scrollIntoView({ block: 'nearest' });
	if (state.ch > (state.sa || 0) || (linkedFile && filePermitted && hasUnsavedChanges())) queueSave();
}
// The sample menu. It opens with the current sample at the top, and its arrows go up and down the list
$('pick').onclick = () => {
	const V = countList(),
		many = shownProjects().length > 1;
	openDialog(
		`<div class="dh"><h2>Samples</h2><span class="dim">${sampleCountLabel()}</span><button id="px" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div id="pf">${filterNotice()}<input id="pq" placeholder="Find a sample" aria-label="Find a sample" autocomplete="off" spellcheck="false"></div><div id="pl"></div><div id="pnf"><button class="b ib" id="pu" aria-label="Previous sample" title="Previous sample"><svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4.500M5.500 11L12 4.500 18.500 11" stroke-linecap="round"/></svg></button><button class="b ib" id="pd" aria-label="Next sample" title="Next sample"><svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15.500M5.500 13l6.500 6.500 6.500-6.500" stroke-linecap="round"/></svg></button><button class="b p" id="pn" ${hasBlankSample() ? 'disabled' : ''}>New sample</button></div>`,
		1,
	);
	dialog.classList.add('spk');
	let listed;
	const draw = () => {
		const q = $('pq').value.trim().toLowerCase(),
			i = (listed = V.filter((s) => s.no.toLowerCase().includes(q))).indexOf(currentSample());
		$('pu').disabled = i === 0 || !listed.length;
		$('pd').disabled = i === listed.length - 1;
		$('pl').innerHTML =
			listed.map((s, i, a) => sampleRow(s, a[i - 1], many, s.uid === state.cur)).join('') ||
			'<p class="dim" style="padding:0 16px">No sample matches.</p>';
	};
	draw();
	const showCurrent = (block) => {
		const row = $('pl').querySelector('[aria-current]'),
			heading = row?.previousElementSibling; // its project's name, when it's the first one under it
		row?.scrollIntoView({ block });
		if (heading?.matches('.sph')) heading.scrollIntoView({ block });
	};
	showCurrent('start');
	// if a search has left the current sample out of the list, either arrow goes to the first one in it
	const step = (d) => {
		openSample(listed[Math.max(0, listed.indexOf(currentSample()) + d)].uid);
		const at = $('pl').scrollTop;
		draw();
		$('pl').scrollTop = at;
		showCurrent('nearest');
	};
	$('pu').onclick = () => step(-1);
	$('pd').onclick = () => step(1);
	$('pq').oninput = draw;
	$('px').onclick = closeDialog;
	$('pl').onclick = (e) => {
		const b = e.target.closest('.sr');
		if (b) {
			closeDialog();
			openSample(b.dataset.u);
		}
	};
	$('pn').onclick = () => {
		closeDialog();
		checkThenLeave(startSample);
	};
};
