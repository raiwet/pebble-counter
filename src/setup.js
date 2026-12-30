// The Setup tab: projects and the lithology list.

const editedProject = (e) => findProject(e.target.closest('.pe').querySelector('#dp').defaultValue);
const projectFieldHandlers = {
	prefix(e) {
		const q = editedProject(e);
		q.prefix = e.target.value.trim();
		const s = currentSample();
		if (q.prefix && s.project === q.name && (!isUsed(s) || (s.auto && !pebbleTotal(s)))) {
			s.no = '';
			s.no = nextSampleNumber();
			s.auto = 1;
			touchSample(s);
		}
		touchProject(q);
	},
};
let openProjectName; // the project whose fields are open in Setup; undefined until you choose, null for none
const projectFields = (q) =>
	`<div class="fg"><label>Project name<input id="dp" autocomplete="off" value="${escapeHtml(q.name)}"></label><label>Logged by<input id="db" autocomplete="off" value="${escapeHtml(q.by)}"></label><label>Sample prefix<input id="prefix" placeholder="For example TS-26-" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escapeHtml(q.prefix)}"></label><label>Pebbles per sample (target)<input id="target" type="number" min="0" inputmode="numeric" value="${q.target || ''}"></label><label>Pebble size counted<input id="psz" placeholder="For example 10 to 30 mm" autocomplete="off" value="${escapeHtml(q.size)}"></label></div><p class="dim wd">Leave Logged by blank to copy it from the previous sample. Pebble size matters when you compare projects.</p>`;
function renderProjectList() {
	const E = openProjectName === undefined ? (shownProjects().length === 1 ? state.cp : null) : openProjectName,
		on = (q) => shownProjects().includes(q);
	const row = (q) => {
		const x = q.name === E;
		return `<div class="pe ${x ? 'ed' : ''}" data-pe="${escapeHtml(q.name)}"><div class="pr1" title="${matchMedia('(pointer:coarse)').matches ? '' : x ? 'Double-click to close' : 'Double-click to open'}"><div><b class="sno" tabindex="0" role="button" aria-expanded="${x}">${escapeHtml(q.name)}</b>${activeLabel(q)}<span class="dim">${projectSummary(q)}</span></div>${x ? '<button class="wx" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>' : ''}</div>${x ? projectFields(q) : ''}</div>`;
	};
	const live = projectsAZ().filter((q) => !q.archived),
		old = projectsAZ().filter((q) => q.archived);
	$('plist').innerHTML =
		live.map(row).join('') +
		(old.length
			? `<details ${old.some((q) => q.name === E || on(q)) ? 'open' : ''}><summary>Archived (${old.length})</summary>${old.map(row).join('')}</details>`
			: '');
}
// double-click (or a tap, on a phone) opens a project's settings and closes them again
const toggleProjectRow = (e) => {
	const x = e.target.closest('.pe');
	if (!x || e.target.closest('input,select,textarea,label')) return;
	const n = x.dataset.pe;
	openProjectName = x.classList.contains('ed') ? null : n;
	getSelection()?.removeAllRanges();
	renderProjectList();
	[...document.querySelectorAll('#plist .pe')]
		.find((y) => y.dataset.pe === n)
		?.querySelector('.sno')
		.focus({ preventScroll: true });
};
$('plist').ondblclick = (e) => {
	if (!e.target.closest('button')) toggleProjectRow(e);
};
$('plist').onkeydown = (e) => {
	if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('sno')) {
		e.preventDefault();
		toggleProjectRow(e);
	}
};
$('plist').onclick = (e) => {
	if (e.target.closest('.wx') || (matchMedia('(pointer:coarse)').matches && e.target.closest('.pr1'))) toggleProjectRow(e);
};
$('ver').textContent = 'Version ' + VERSION;
$('ver').href = CHANGES_URL;
function renderSetup() {
	renderProjectList();
	renderSaveSettings();
	renderLithologyList();
}
const lithologyRow = (l, i) => {
	const n = l || { id: 'X', code: '', name: '', ask: '' };
	return `<div class="ls ${l ? '' : 'gh'} ${n.off ? 'loff' : ''}" ${l ? `data-i="${i}"` : ''}>${dragHandle(n.name || n.code || 'this lithology')}<input data-f="code" value="${escapeHtml(n.code)}" placeholder="Code" aria-label="Code"><input data-f="name" value="${escapeHtml(n.name)}" aria-label="Lithology name" placeholder="${l ? 'Lithology name' : 'Add a lithology'}"><label class="as"><span>Comment reminder</span><input data-f="ask" value="${escapeHtml(n.ask)}" placeholder="Such as colour" aria-label="Comment reminder"></label><div class="row"><button class="b" data-a="up" aria-label="Move up">↑</button><button class="b" data-a="dn" aria-label="Move down">↓</button>${n.id[0] === 'X' && !state.samples.some((s) => (s.c[n.id] && sumCounts(s.c[n.id])) || s.n[n.id]) ? '<button class="b ib" data-a="rm" aria-label="Remove" title="Remove">' + ICON_TRASH + '</button>' : `<button class="b ib" data-a="off" aria-label="${n.off ? 'Show' : 'Hide'} ${escapeHtml(n.name)}" title="${n.off ? 'Show again' : 'Hide from the grid'}">${n.off ? ICON_SHOW : ICON_HIDE}</button>`}</div></div>`;
};
function renderLithologyList() {
	$('llist').innerHTML =
		'<div class="ls lsh"><span class="hd"></span><span>Code</span><span>Lithology</span><span>Comment reminder</span><span></span></div>' +
		state.lith.map(lithologyRow).join('') +
		lithologyRow();
	flagBlankLithologies();
	markLithologyRows();
}
const markLithologyRows = makeSortable($('llist'), {
	view: 'setup',
	row: '.ls[data-i]',
	id: (x) => state.lith[x.dataset.i].id,
	ids: () => state.lith.map((l) => l.id),
	name: (id) => findLithology(id).name || findLithology(id).code || '1 lithology',
	many: 'lithologies',
	move(at, p, say) {
		const old = [...state.lith],
			now = moveIds(
				old.map((l) => l.id),
				at,
				p,
			).map(findLithology);
		if (now.every((l, i) => l === old[i])) return;
		const n = p.length === 1 ? this.name(p[0]) : p.length + ' lithologies';
		state.lith = now;
		lithologiesChanged();
		renderLithologyList();
		if (say)
			toast(`Moved ${n}.`, 'Undo', () => {
				const now = state.lith;
				state.lith = [...old.filter((l) => now.includes(l)), ...now.filter((l) => !old.includes(l))];
				lithologiesChanged();
				showView(currentView);
			});
	},
});
// samples stay in their own project: with several showing, each project keeps its part of the new order
const markSampleRows = makeSortable($('slist'), {
	view: 'samples',
	row: '.sm[data-u]',
	id: (x) => x.dataset.u,
	ids: () => listedSamples().map((s) => s.uid),
	name: (id) => state.samples.find((s) => s.uid === id)?.no || '1 sample',
	many: 'samples',
	move(at, p, say) {
		const ids = this.ids(),
			pr = Object.fromEntries(state.samples.map((s) => [s.uid, s.project])),
			part = moveIds(ids, at, p),
			all = samplesInScope()
				.filter(isUsed)
				.map((s) => s.uid),
			now = all.map((u) => (ids.includes(u) ? part.shift() : u)),
			was = [];
		for (const q of shownProjects()) {
			const a = all.filter((u) => pr[u] === q.name),
				b = now.filter((u) => pr[u] === q.name);
			if (a.join() === b.join()) continue;
			was.push([q, q.sort, q.order]);
			q.sort = 'mine';
			q.order = b;
			touchProject(q);
		}
		if (!was.length) return;
		renderSamples();
		renderSampleBar();
		const n = p.length === 1 ? this.name(p[0]) : p.length + ' samples';
		if (say)
			toast(`Moved ${n}.`, 'Undo', () => {
				was.forEach(([q, s, o]) => {
					q.sort = s;
					q.order = o;
					touchProject(q);
				});
				showView(currentView);
			});
	},
});
let newLithId = '';
const flagBlankLithologies = () =>
	document.querySelectorAll('#llist .ls[data-i]').forEach((x) => {
		const l = state.lith[x.dataset.i];
		for (const f of ['code', 'name']) x.querySelector(`[data-f=${f}]`).classList.toggle('bl', !l[f] && l.id !== newLithId && !l.off);
	});
$('llist').addEventListener('focusout', (e) => {
	const x = e.target.closest('.ls');
	if (x && newLithId && state.lith[x.dataset.i]?.id === newLithId && !x.contains(e.relatedTarget))
		setTimeout(() => {
			const i = state.lith.findIndex((l) => l.id === newLithId),
				l = state.lith[i];
			newLithId = '';
			if (l && !l.name && !l.code && !l.ask) {
				state.lith.splice(i, 1);
				x.remove();
			}
			flagBlankLithologies();
		});
});
// typing in the empty row makes it a lithology, and another empty one takes its place
$('llist').addEventListener('input', (e) => {
	const x = e.target.closest('.gh');
	if (!x || !e.target.value.trim()) return;
	newLithId = 'X' + newId();
	state.lith.push({ id: newLithId, code: '', name: '', ask: '', off: false });
	x.dataset.i = state.lith.length - 1;
	x.classList.remove('gh');
	x.querySelector('[data-f=name]').placeholder = 'Lithology name';
	x.insertAdjacentHTML('afterend', lithologyRow());
	markLithologyRows();
});
const lithologiesChanged = () => {
	state.lu = state.ch = Date.now();
	saveState();
	renderStatus();
	queueSave();
};
$('llist').onchange = (e) => {
	const l = state.lith[e.target.closest('.ls').dataset.i],
		f = e.target.dataset.f;
	let v = e.target.value.trim();
	if (f === 'code') v = v.toUpperCase().replace(/[^A-Z]/g, '');
	const clash = v && f !== 'ask' && state.lith.some((o) => o !== l && o[f].toLowerCase() === v.toLowerCase());
	if (clash || (f === 'name' && !v && l.name)) {
		toast(clash ? `“${v}” is already in the list.` : 'A lithology needs a name. Use Hide to take it off the grid.');
		e.target.value = l[f];
		return;
	}
	l[f] = v;
	e.target.value = v;
	if (v) e.target.classList.remove('bl');
	lithologiesChanged();
	renderBanner();
};
$('llist').onclick = (e) => {
	const a = e.target.closest('[data-a]')?.dataset.a;
	if (!a || !e.target.closest('[data-i]')) return;
	const i = +e.target.closest('.ls').dataset.i,
		l = state.lith[i];
	if (a === 'rm') {
		state.lith.splice(i, 1);
		lithologiesChanged();
		renderSetup();
		renderBanner();
		if (l.name || l.code)
			toast(`Removed ${l.name || l.code}.`, 'Undo', () => {
				state.lith.splice(i, 0, l);
				lithologiesChanged();
				showView(currentView);
			});
		return;
	}
	if (a === 'off') l.off = !l.off;
	else {
		const j = i + (a === 'up' ? -1 : 1);
		if (!state.lith[j]) return;
		[state.lith[i], state.lith[j]] = [state.lith[j], l];
	}
	lithologiesChanged();
	renderSetup();
	renderBanner();
	if (a === 'off') $('llist').querySelector(`[data-i="${i}"] [data-a=off]`)?.focus();
};
$('laz').onclick = () => {
	const old = [...state.lith];
	state.lith.sort((a, b) => (a.name || '~').localeCompare(b.name || '~'));
	lithologiesChanged();
	renderSetup();
	toast('Sorted A to Z.', 'Undo', () => {
		state.lith = old;
		lithologiesChanged();
		showView(currentView);
	});
};
$('ladd').onclick = () => {
	const n = $('llist').lastElementChild;
	n.scrollIntoView({ block: 'center' });
	n.querySelector('[data-f=name]').focus({ preventScroll: true });
};
projectFieldHandlers.dp = (e) => {
	const q = editedProject(e),
		old = q.name,
		v = e.target.value.trim(),
		o = findProject(v);
	if (!v || (o && o !== q)) {
		e.target.value = old;
		return fieldError(
			e.target,
			v ? `${o.name} is already a project, so the name wasn’t changed.` : 'A project needs a name, so it wasn’t changed.',
		);
	}
	if (v === old) return;
	const mine = samplesInProject(old);
	q.name = v;
	mine.forEach((s) => {
		s.project = v;
		if (isUsed(s)) s.u = Math.max(Date.now(), s.u + 1);
	});
	if (v.toLowerCase() !== old.toLowerCase()) state.del['p:' + old.toLowerCase()] = Date.now();
	delete state.del['p:' + v.toLowerCase()];
	if (state.sc) state.sc = state.sc.map((x) => (x === old ? v : x));
	if (state.back === old) state.back = v;
	if (state.cp === old) state.cp = v;
	state.at[v] = state.at[old];
	if (openProjectName === old) openProjectName = v;
	touchProject(q);
	renderSampleBar();
	e.target.defaultValue = v;
	const w = e.target.closest('.pe');
	if (w.querySelector('b')) w.querySelector('b').textContent = v;
	if (w.dataset.pe) w.dataset.pe = v;
};
projectFieldHandlers.db = (e) => {
	const q = editedProject(e),
		old = q.by,
		v = e.target.value.trim();
	q.by = v;
	if (v)
		samplesInProject(q.name).forEach((s) => {
			if (!pebbleTotal(s) && (!s.by || s.by === old)) {
				s.by = v;
				if (isUsed(s)) s.u = Math.max(Date.now(), s.u + 1);
			}
		});
	touchProject(q);
}; // samples not started yet follow the change
projectFieldHandlers.target = (e) => {
	const q = editedProject(e);
	q.target = Math.max(0, parseInt(e.target.value) || 0);
	touchProject(q);
	renderSampleBar();
};
projectFieldHandlers.psz = (e) => {
	const q = editedProject(e);
	q.size = e.target.value.trim();
	touchProject(q);
};
$('pnew').onclick = () => openNewProject();
$('plist').onchange = (e) => projectFieldHandlers[e.target.id]?.(e);
$('parc').onclick = openArchive;
$('pdel').onclick = () => openDeleteProjects();
