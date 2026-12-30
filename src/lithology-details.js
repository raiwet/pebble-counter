// The pop-up for one lithology: its description, and the comment for this sample.

const GRAIN_SIZES = ['Fine grained', 'Medium grained', 'Coarse grained'];
// Clicking outside a pop-up closes it. A comment or a project's details are kept, the same as Save or Done.
{
	const out = (e) => {
		const b = dialog.getBoundingClientRect();
		return e.target === dialog && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom);
	};
	let dn = false;
	dialog.addEventListener('pointerdown', (e) => {
		dn = out(e);
	});
	dialog.addEventListener('click', (e) => {
		if (!dn || !out(e)) return;
		dn = false;
		const b = $('nok') || $('ez');
		b ? b.click() : closeDialog();
		if ($('pjl')) closeDialog();
	});
}
function openLithology(id) {
	const l = findLithology(id),
		s = currentSample(),
		g = LITH_GUIDE[id],
		a = s.c[id] || [],
		t = sumCounts(a),
		seen = [
			...new Set(
				state.samples
					.filter((x) => x !== s)
					.map((x) => x.n[id])
					.filter(Boolean),
			),
		].slice(-6);
	const chips = (n, x) =>
		x.length
			? `<h3>${n}</h3><div class="cs">${x.map((c) => `<button class="chip" data-w="${escapeHtml(c)}" aria-pressed="false">${escapeHtml(c)}</button>`).join('')}</div>`
			: '';
	openDialog(
		`<div class="dh"><div><h2>${escapeHtml(l.name)}</h2><p class="dim">${escapeHtml(l.code)}${l.code ? ', ' : ''}${t} in this sample${
			t
				? ': ' +
					SHAPE_CODES.map((h, k) => (a[k] ? a[k] + ' ' + h : ''))
						.filter(Boolean)
						.join(', ')
				: ''
		}</p></div><button id="nc" aria-label="Close without saving" title="Close without saving"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>
  <div class="db" tabindex="-1"><h3 class="yc">Your comment for this sample</h3><label for="nt" class="dim">${l.ask ? 'Note the ' + escapeHtml(l.ask.toLowerCase()) : 'Optional'}</label><textarea id="nt" rows="2" placeholder="Type, or tap the words below">${escapeHtml(s.n[id])}</textarea>
  ${seen.length ? `<h3>Used on other samples</h3><div class="cs">${seen.map((x, i) => `<button class="chip" data-i="${i}">${escapeHtml(x)}</button>`).join('')}</div>` : ''}
  ${chips('Colour', g ? g.C.split('|') : ['White', 'Grey', 'Black', 'Pink', 'Red', 'Green', 'Brown'])}${g?.n ? '' : chips('Grain size', GRAIN_SIZES)}${g ? chips('Features', g.F.split('|')) : ''}
  <div class="gd" id="ngd"><h3>What it looks like</h3>${g ? `<p style="margin:0">${g.k}</p><dl><dt>Colour</dt><dd>${g.c}</dd><dt>Minerals</dt><dd>${g.m}</dd><dt>Telling it apart</dt><dd>${g.t}</dd></dl>` : '<p class="dim">No description for this one yet. </p>'}
  ${l.tip ? `<dl><dt>Your added tip</dt><dd>${escapeHtml(l.tip)}</dd></dl>` : ''}
  <details><summary>${l.tip ? 'Edit your tip' : 'Add your own tip'}</summary><p class="dim">Adds to this description, so it shows whenever anyone opens ${escapeHtml(l.name)}. Use the comment box above for this sample only.</p><textarea id="tip" rows="3" aria-label="Your own tip">${escapeHtml(l.tip)}</textarea></details></div></div>
  <div class="df"><button class="b p" id="nok">Save</button><button class="b" id="nx">Cancel</button></div>`,
		1,
	);
	const N = $('nt'),
		words = () =>
			N.value
				.split(',')
				.map((x) => x.trim())
				.filter(Boolean),
		same = (x, y) => x.toLowerCase() === y.toLowerCase();
	const known = [...(g ? (g.C + '|' + g.F).split('|') : []), ...GRAIN_SIZES, 'White', 'Grey', 'Black', 'Pink', 'Red', 'Green', 'Brown'],
		low = (x) => (/^[A-Z][^a-z]/.test(x) ? x : x[0].toLowerCase() + x.slice(1));
	const tidy = (w) =>
		w
			.map((x, i) => {
				const k = known.find((y) => same(y, x));
				return !k ? x : i ? low(k) : k;
			})
			.join(', ');
	const mark = () => {
		const w = words();
		dialog.querySelectorAll('[data-w]').forEach((b) =>
			b.setAttribute(
				'aria-pressed',
				w.some((x) => same(x, b.dataset.w)),
			),
		);
	};
	mark();
	N.oninput = mark;
	dialog.querySelector('.db').scrollTop = 0;
	if (matchMedia('(pointer:fine)').matches) N.focus();
	else dialog.querySelector('.db').focus();
	dialog.onclick = (e) => {
		const b = e.target.closest('.chip');
		if (!b) return;
		if (b.dataset.i) N.value = seen[b.dataset.i];
		else {
			const w = words(),
				i = w.findIndex((x) => same(x, b.dataset.w));
			if (i < 0) w.push(b.dataset.w);
			else w.splice(i, 1);
			N.value = tidy(w);
		}
		mark();
	};
	$('nx').onclick = $('nc').onclick = closeDialog;
	$('nok').onclick = () => {
		const v = N.value.trim(),
			tip = $('tip').value.trim();
		if (v !== (s.n[id] || '')) {
			if (v) s.n[id] = v;
			else delete s.n[id];
			touchSample(s);
		}
		if (tip !== (l.tip || '')) {
			l.tip = tip;
			lithologiesChanged();
		}
		renderCells();
		closeDialog();
	};
}
