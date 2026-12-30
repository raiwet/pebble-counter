{
	// Counting, samples, saving to Excel and syncing with the Google Sheet
	const $ = (i) => document.getElementById(i),
		esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
	const SH = ['ANG', 'S-A', 'S-R', 'RND', 'W-R'],
		SN = ['Angular', 'Sub-angular', 'Sub-rounded', 'Rounded', 'Well rounded'];
	const KEY = 'pebble-counter-v1',
		uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
	const today = () => {
		const d = new Date();
		return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
	};
	const PROJ = 'Recon Till Sampling Proj.';
	const blank = (o) => ({
		uid: uid(),
		no: '',
		project: S ? S.dp || '' : PROJ,
		date: '',
		by: S?.db || '',
		remarks: '',
		c: {},
		n: {},
		u: 0,
		...o,
	});
	let S,
		step = 1,
		hist = [],
		lastL = null,
		hit = null,
		view = 'count';
	const fresh = () => {
		const s = blank();
		return {
			lith: structuredClone(LITH),
			target: 100,
			samples: [s],
			cur: s.uid,
			del: {},
			saved: 0,
			ch: 0,
			lu: 0,
			prefix: '',
			sort: 'form',
			dp: PROJ,
			db: '',
		};
	};
	const read = () => {
		try {
			return JSON.parse(localStorage.getItem(KEY));
		} catch {
			return null;
		}
	};
	let warned = 0;
	const fix = (s) => {
		if (Array.isArray(s.del)) s.del = Object.fromEntries(s.del.map((x) => [x, Date.now()]));
		s.del ||= {};
		s.sort ||= 'form';
		s.prefix ??= '';
		s.lu ??= 0;
		s.dp ??= PROJ;
		s.db ??= '';
		try {
			if (localStorage.getItem('pebble-later')) s.later = 1;
		} catch {}
		return s;
	};
	let it,
		kept = 0;
	const persist = () => {
		S.t = Date.now();
		let ok = true;
		try {
			localStorage.setItem(KEY, JSON.stringify(S));
		} catch {
			ok = false;
		}
		clearTimeout(it);
		it = setTimeout(
			() =>
				idb('readwrite', (s) => s.put(JSON.stringify(S), 's')).then(
					() => {
						if (!kept++) navigator.storage?.persist?.().catch(() => {});
					},
					() => {
						if (!ok && !warned++) lost();
					},
				),
			250,
		);
	};
	const lost = () => {
		{
			toast('This browser is not keeping counts between visits. Save before you close the page.');
		}
	};
	const DM = matchMedia('(min-width:900px)'),
		RM = matchMedia('(min-width:1120px)'); // desktop: sample list on the left; then the breakdown on the right
	const cur = () => S.samples.find((s) => s.uid === S.cur) || S.samples[0];
	const sum = (a) => (a || []).reduce((x, y) => x + y, 0),
		total = (s) => Object.values(s.c).reduce((x, a) => x + sum(a), 0);
	const used = (s) => total(s) || s.no || s.remarks || Object.values(s.n).some(Boolean);
	const act = () => S.lith.filter((l) => l.name && !l.off),
		L = (id) => S.lith.find((l) => l.id === id);
	const SRT = { form: 'Form order', az: 'A to Z', most: 'Most counted' };
	const sorted = () => {
		const a = act(),
			s = cur();
		return S.sort === 'az'
			? a.sort((x, y) => x.name.localeCompare(y.name))
			: S.sort === 'most'
				? a.sort((x, y) => sum(s.c[y.id]) - sum(s.c[x.id]))
				: a;
	};
	const top = (s) =>
		S.lith
			.map((l) => [l, sum(s.c[l.id])])
			.filter((x) => x[1])
			.sort((a, b) => b[1] - a[1]);
	const touch = (s) => {
		s.u = Math.max(Date.now(), s.u + 1);
		S.ch = Date.now();
		persist();
		status();
		queue();
	};
	let tt;
	const toast = (m, lab, fn) => {
		const T = $('toast');
		T.textContent = m;
		if (lab) {
			const b = document.createElement('button');
			b.textContent = lab;
			b.onclick = () => {
				T.hidden = true;
				fn();
			};
			T.append(b);
		}
		T.hidden = false;
		clearTimeout(tt);
		tt = setTimeout(() => (T.hidden = true), lab ? 12000 : 5000);
	};

	/* ---------- counting ---------- */
	// on screen, the cell flashes; a short message is only for a change you couldn't see, and for Undo
	// the fullest cell in the sample sets the top of the scale, but not until it holds 8, so the first few pebbles stay faint
	const heat = (s) => {
		const m = Math.max(8, ...Object.values(s.c).flat());
		return (v) => (v ? Math.round(14 + (61 * (v - 1)) / (m - 1)) + '%' : '');
	};
	const inView = (b) => {
		if (!b || b.closest('.lr').hidden) return false;
		const y = b.getBoundingClientRect(),
			v = $('scr').getBoundingClientRect();
		return (
			y.top >= $('top').getBoundingClientRect().bottom - 2 &&
			y.bottom <= v.bottom + 2 - (DM.matches && !$('trow').hidden ? $('trow').offsetHeight : 0)
		);
	};
	const note2 = (m) => {
		const T = $('toast');
		if (!T.hidden && T.querySelector('button')) return;
		toast(m);
		clearTimeout(tt);
		tt = setTimeout(() => (T.hidden = true), 2000);
	};
	function log(lid, k, d = step, un) {
		const s = cur(),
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
			hist.push([s.uid, lid, k, real]);
			if (hist.length > 500) hist.shift();
			lastL = lid;
		}
		touch(s);
		cells();
		const said = (un ? 'Undid ' : real < 0 ? 'Removed ' : 'Added ') + L(lid).name + ', ' + SN[k].toLowerCase();
		$('last').textContent = said; // read out by screen readers
		const b = document.querySelector(`[data-c="${lid}.${k}"]`);
		if (b) {
			b.classList.add('fl');
			setTimeout(() => b.classList.remove('fl'), 350);
		}
		setTimeout(() => {
			if (un || !inView(b)) note2(said + '.');
		});
		navigator.vibrate?.(12);
		if (!un && S.target && real > 0 && total(s) >= S.target && total(s) - real < S.target) toast(`Target of ${S.target} reached.`);
	}
	function undo() {
		const h = hist.pop();
		if (!h) return;
		if (S.cur !== h[0] && S.samples.some((s) => s.uid === h[0])) {
			S.cur = h[0];
			count();
		}
		if (cur().uid === h[0]) log(h[1], h[2], -h[3], true);
		cells();
	}
	const missing = (s) => S.lith.filter((l) => l.ask && sum(s.c[l.id]) && !s.n[l.id]);
	function count() {
		const s = cur();
		for (const f of ['no', 'project', 'date', 'by', 'remarks']) $('f-' + f).value = s[f] || '';
		$('hd').innerHTML =
			`<div><button id="srt" aria-label="Sort lithologies, now ${SRT[S.sort]}">Lithology<small>${SRT[S.sort]}</small></button></div>` +
			SH.map((h, i) => `<div title="${SN[i]}"><kbd>${i + 1}</kbd>${h}</div>`).join('') +
			'<div style="align-self:end"><span class="tl">Total</span><span class="ts">Tot.</span></div>';
		$('grid').innerHTML =
			sorted()
				.map(
					(l) =>
						`<div class="g lr" data-l="${esc(l.id)}"><button class="nm" data-n="${esc(l.id)}"></button>${SH.map((_, k) => `<button data-c="${esc(l.id)}.${k}"></button>`).join('')}<div class="rt"></div></div>`,
				)
				.join('') +
			'<div id="none" hidden></div><div id="trow" class="g"><div>Total</div>' +
			SH.map(() => '<div></div>').join('') +
			'<div></div></div>';
		$('last').textContent = '';
		cells();
		filter();
		banner();
	}
	function cells() {
		const s = cur(),
			t = total(s),
			ht = heat(s);
		document.querySelectorAll('.lr').forEach((r) => {
			const l = L(r.dataset.l),
				a = s.c[l.id] || [],
				n = s.n[l.id],
				need = l.ask && sum(a) && !n;
			const m = l.name.match(/^(.*?)\s*(\(.*\))?$/);
			r.children[0].innerHTML = `${esc(m[1])}<small class="${need ? 'need' : ''}">${n ? esc(n) : need ? 'Add: ' + esc(l.ask.toLowerCase()) : `<span class="cd">${esc(l.code)} </span>${esc(m[2] || '')}`}</small>`;
			r.children[0].setAttribute('aria-label', l.name + ', description and comment');
			for (let k = 0; k < 5; k++) {
				const b = r.children[k + 1],
					v = a[k] || 0;
				b.textContent = v || '';
				b.classList.toggle('on', v > 0);
				b.style.setProperty('--h', ht(v));
				b.setAttribute('aria-label', `${l.name}, ${SN[k]}, ${v}`);
			}
			r.children[6].textContent = sum(a) || '';
		});
		[...$('trow').children].forEach((d, i) => {
			if (i) d.textContent = (i < 6 ? Object.values(s.c).reduce((x, a) => x + a[i - 1], 0) : t) || '';
		});
		$('tot').innerHTML = t + (S.target ? `<small> / ${S.target}</small>` : '');
		$('prog').firstElementChild.style.width = (S.target ? Math.min(100, (t / S.target) * 100) : 0) + '%';
		$('undo').disabled = !hist.length;
		bar2();
		const bar = (n, v, c) =>
			`<div class="bar"><span title="${esc(n)}">${c ? `<span class="lc">${esc(c)}</span>` : ''}<span class="ln">${esc(n)}</span></span><b>${v} (${Math.round((v / t) * 100)}%)</b><i style="width:${(v / t) * 100}%"></i></div>`;
		$('sum').innerHTML = t
			? '<h2>Lithology</h2><div>' +
				top(s)
					.map(([l, v]) => bar(l.name, v, l.code))
					.join('') +
				'</div><h2>Shape</h2><div>' +
				SH.map((_, k) => [SN[k], Object.values(s.c).reduce((x, a) => x + a[k], 0)])
					.filter((x) => x[1])
					.map((x) => bar(...x))
					.join('') +
				'</div>'
			: '<h2>Lithology</h2><p class="dim">The breakdown builds here as you count.</p>';
	}
	function filter() {
		const q = $('q').value.trim().toLowerCase();
		$('qx').hidden = !$('q').value;
		hit = null;
		let best = 9;
		document.querySelectorAll('.lr').forEach((r) => {
			const l = L(r.dataset.l),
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
				hit = l.id;
			}
		});
		if (hit) document.querySelector(`.lr[data-l="${hit}"]`).classList.add('hit');
		const no = $('none'),
			nf = !!q && !hit;
		no.hidden = !nf;
		$('trow').hidden = !!q;
		$('grid').style.minHeight = q && !DM.matches ? '100vh' : '';
		if (nf) {
			no.innerHTML = `<p>No lithology matches “${esc($('q').value.trim())}”</p><div class="row"><button class="b" data-cl="1">Clear search</button><button class="b" data-ad="1">Add it as a lithology</button></div>`;
		}
	}
	const pull = () => {
		const y = $('lay').offsetTop;
		$('scr').scrollTop = DM.matches ? Math.min($('scr').scrollTop, y) : y;
	};
	$('q').oninput = () => {
		filter();
		pull();
	};
	$('q').onfocus = () => {
		if ($('scr').scrollTop > $('lay').offsetTop) pull();
	};
	$('hd').onclick = (e) => {
		if (!e.target.closest('#srt')) return;
		const k = Object.keys(SRT);
		S.sort = k[(k.indexOf(S.sort) + 1) % 3];
		persist();
		count();
	};
	$('qx').onclick = () => {
		$('q').value = '';
		filter();
		$('q').focus();
	};
	$('q').onkeydown = (e) => {
		const sd = e.shiftKey && !/^[1-5]$/.test(e.key) && /^Digit[1-5]$/.test(e.code);
		if ((sd || /^[1-5]$/.test(e.key)) && !e.ctrlKey && !e.metaKey) {
			e.preventDefault();
			const q = $('q').value.trim(),
				l = q ? hit : lastL;
			if (!l) return toast(q ? 'No lithology matches “' + q + '”.' : 'Type a lithology first.');
			log(l, (sd ? e.code[5] : e.key) - 1, sd ? -step : step);
			$('q').value = '';
			filter();
		} else if (e.key === 'Escape') {
			$('q').value = '';
			filter();
		}
	};
	let at = { l: null, k: 0 }; // where the arrow keys are in the table; k is -1 on the name
	function land() {
		const x = document.querySelector(`.lr[data-l="${at.l}"]`);
		if (!x) return;
		x.children[at.k + 1].focus({ preventScroll: true });
		const C = $('scr'),
			v = C.getBoundingClientRect(),
			y = x.getBoundingClientRect(),
			t = $('top').getBoundingClientRect().bottom,
			b = v.bottom - (DM.matches && !$('trow').hidden ? $('trow').offsetHeight : 0);
		if (y.top < t) C.scrollTop -= t - y.top;
		else if (y.bottom > b) C.scrollTop += y.bottom - b;
	}
	$('grid').addEventListener('focusin', (e) => {
		const x = e.target.closest('.lr');
		if (x) at = { l: x.dataset.l, k: [...x.children].indexOf(e.target) - 1 };
	});
	document.addEventListener('keydown', (e) => {
		if (view !== 'count' || $('dlg').open) return;
		const inp = /INPUT|TEXTAREA/.test(e.target.tagName);
		if ((e.ctrlKey || e.metaKey) && e.key === 'z' && (!inp || (e.target === $('q') && !$('q').value))) {
			e.preventDefault();
			return undo();
		}
		if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			return $('next').click();
		}
		if (/^Arrow(Up|Down)$/.test(e.key) && (e.ctrlKey || e.metaKey)) {
			e.preventDefault();
			const i = S.samples.indexOf(cur()) + (e.key === 'ArrowUp' ? -1 : 1);
			if (S.samples[i]) {
				const g = $('grid').contains(e.target);
				show(S.samples[i].uid);
				if (g) land();
			}
			return;
		}
		if (e.target === $('sdl') || e.ctrlKey || e.metaKey || e.altKey) return;
		const inQ = e.target === $('q'),
			cell = $('grid').contains(e.target) && e.target.closest('.lr');
		if (cell && e.key === 'Enter') {
			e.preventDefault();
			return e.target.dataset.n
				? note(e.target.dataset.n)
				: e.target.dataset.c && e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: e.shiftKey }));
		}
		if (cell && e.key === 'Escape') return e.target.blur();
		if (/^Arrow/.test(e.key) && !e.shiftKey && (!inp || (inQ && (!$('q').value || /Up|Down/.test(e.key))))) {
			e.preventDefault();
			const v = [...document.querySelectorAll('.lr')].filter((x) => !x.hidden);
			if (!v.length) return;
			let y = v.findIndex((x) => x.dataset.l === at.l);
			if (!cell) {
				if (y < 0 || (inQ && $('q').value)) at = { l: v[0].dataset.l, k: 0 };
			} else {
				if (e.key === 'ArrowUp') y = Math.max(0, y - 1);
				if (e.key === 'ArrowDown') y = Math.min(v.length - 1, y + 1);
				if (e.key === 'ArrowLeft') at.k = Math.max(-1, at.k - 1);
				if (e.key === 'ArrowRight') at.k = Math.min(4, at.k + 1);
				at.l = v[Math.max(0, y)].dataset.l;
			}
			return land();
		}
		if (!inp && !e.ctrlKey && !e.metaKey && !e.altKey && (/^[a-z1-5]$/i.test(e.key) || (e.shiftKey && /^Digit[1-5]$/.test(e.code)))) {
			$('q').focus({ preventScroll: true });
			if (!/[a-z]/i.test(e.key)) {
				e.preventDefault();
				$('q').onkeydown(e);
			}
		}
	});
	let byMouse = false;
	$('grid').addEventListener('pointerdown', (e) => (byMouse = e.pointerType === 'mouse'), true);
	$('grid').onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.cl) {
			$('q').value = '';
			filter();
			return $('q').focus();
		}
		if (b.dataset.ad) {
			let n = $('q').value.trim();
			n = n[0].toUpperCase() + n.slice(1);
			S.lith.push({ id: 'X' + uid(), code: '', name: n, ask: '', off: false });
			lch();
			$('q').value = '';
			count();
			$('q').value = n;
			filter();
			return toast(n + ' added to the list.');
		}
		if (b.dataset.n) return note(b.dataset.n);
		const [l, k] = b.dataset.c.split('.');
		if (byMouse && e.detail && !e.shiftKey) {
			b.focus({ preventScroll: true });
			if (e.detail % 2) return;
		}
		log(l, +k, e.shiftKey ? -step : step);
		if (!byMouse && e.detail) b.blur();
		if ($('q').value) {
			$('q').value = '';
			filter();
		}
	};
	let rc = {};
	$('grid').oncontextmenu = (e) => {
		const b = e.target.closest('[data-c]');
		if (!b || !matchMedia('(pointer:fine)').matches) return;
		e.preventDefault();
		b.focus({ preventScroll: true });
		const two = rc.b === b && e.timeStamp - rc.t < 500;
		rc = two ? {} : { b, t: e.timeStamp };
		if (!two) return;
		const [l, k] = b.dataset.c.split('.');
		log(l, +k, -step);
	};
	const pm = (n) => `<span class="pm">${n < 0 ? '−' : '+'}1</span>`,
		PM = (t) => t.replace(/[−+]1(?!\d)/g, (x) => pm(x === '+1' ? 1 : -1));
	const MAC = /Mac/.test(navigator.platform),
		MOD = MAC ? 'Cmd' : 'Ctrl',
		kb = (...k) => k.map((x) => (x === ' ' ? ' ' : `<kbd class="k">${x}</kbd>`)).join('');
	// says what each shortcut does right now, with −1 or +1 chosen
	const keys = () => {
		const a = pm(step),
			b = pm(-step);
		return [
			[
				'Counting',
				[
					[kb('g', 'r', 'a', ' ', '3'), a + ' by name or code, then shape'],
					[kb('3'), a + ' to the same lithology again'],
					[kb('Shift', '3'), b + ' instead'],
					[kb('Enter'), a + ' to the selected cell'],
					[kb('Shift', 'Enter'), b + ' to the selected cell'],
					[kb(MOD, 'Z'), 'Undo'],
				],
			],
			[
				'Mouse',
				[
					['Double-click', a + ' to a cell'],
					['Double right-click', b + ' to a cell'],
					[kb('Shift') + ' click', b + ' to a cell'],
				],
			],
			[
				'Moving around',
				[
					[kb('←', '↑', '↓', '→'), 'Move around the table'],
					[kb(MOD, '↑', ' ', MOD, '↓').replace('</kbd> <', '</kbd> or <'), 'Change sample'],
					[kb(MOD, 'Enter'), 'Finish and go to next sample'],
					[kb('Esc'), 'Leave the table, or clear the search'],
				],
			],
			[
				'Sample list',
				[
					[kb('Shift') + ' or ' + kb(MOD) + ' click', 'Pick several samples'],
					[kb(MOD, 'A'), 'Pick them all'],
					[kb('Delete'), 'Delete the ones picked'],
					...(art ? [] : [[kb(MOD, 'P'), 'Print']]),
				],
			],
		]
			.map(
				([t, x]) => `<div class="ks1"><h4>${t}</h4><dl class="kb">${x.map((y) => `<dt>${y[0]}</dt><dd>${y[1]}</dd>`).join('')}</dl></div>`,
			)
			.join('');
	};
	const shortcuts = () => {
		open(
			`<div class="dh"><div><h2>Shortcuts</h2></div><button id="kx" aria-label="Close">×</button></div><div class="db kbs" tabindex="-1">${keys()}</div><div class="df"><button class="b" id="kg">Open the Guide</button><button class="b p" id="kc">Done</button></div>`,
			1,
		);
		D.classList.add('wd');
		D.querySelector('.db').focus();
		$('kx').onclick = $('kc').onclick = shut;
		$('kg').onclick = () => guide('keys');
	};
	document.addEventListener(
		'keydown',
		(e) => {
			if (e.key !== '?' || D.open || (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !(e.target === $('q') && !$('q').value))) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			shortcuts();
		},
		true,
	);
	const setStep = (n) => {
		step = n;
		document.querySelectorAll('#step button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.s === n));
		$('grid').classList.toggle('rm', n < 0);
	};
	$('ks').onclick = shortcuts;
	$('step').onclick = (e) => e.target.dataset.s && setStep(+e.target.dataset.s);
	$('undo').onclick = undo;
	/* date: typed as yyyy-mm-dd, or picked from the calendar */
	const okDate = (v) =>
		/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
	const setDate = (v) => {
		const s = cur();
		if (s.date !== v) {
			s.date = v;
			touch(s);
			bar2();
		}
	};
	$('f-date').oninput = (e) => {
		const x = e.target;
		if (x.selectionStart === x.value.length && !/^delete/.test(e.inputType || '')) {
			const d = x.value.replace(/\D/g, '').slice(0, 8);
			x.value = d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
		}
		if (!x.value || okDate(x.value)) setDate(x.value);
	};
	$('f-date').onblur = (e) => {
		if (e.target.value && !okDate(e.target.value)) {
			toast('The date should look like 2026-07-12.');
			e.target.value = cur().date;
		}
	};
	$('f-dp').onclick = () => {
		$('f-dp').value = cur().date;
		try {
			$('f-dp').showPicker();
		} catch {}
	};
	$('f-dp').onchange = (e) => {
		if (e.target.value) {
			$('f-date').value = e.target.value;
			setDate(e.target.value);
		}
	};
	for (const f of ['no', 'project', 'by', 'remarks'])
		$('f-' + f).oninput = (e) => {
			const s = cur();
			if (f === 'no') delete s.auto;
			s[f] = f === 'no' ? e.target.value.trim() : e.target.value;
			touch(s);
			bar2();
		};
	$('f-no').onchange = () => {
		if (dup(cur())) toast('Another sample already uses this number.');
	};
	const dup = (s) => s.no && S.samples.some((o) => o !== s && o.no.toLowerCase() === s.no.toLowerCase());

	/* calendar for a mouse and keyboard; phones use their own */
	{
		const C = $('cal'),
			Z = (v) => new Date(v + 'T00:00:00Z'),
			I = (d) => d.toISOString().slice(0, 10),
			add = (v, n) => {
				const d = Z(v);
				d.setUTCDate(d.getUTCDate() + n);
				return I(d);
			},
			mon = (v, n) => {
				const d = Z(v),
					k = d.getUTCDate();
				d.setUTCDate(1);
				d.setUTCMonth(d.getUTCMonth() + n);
				d.setUTCDate(Math.min(k, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
				return I(d);
			};
		let at;
		const close = (f) => {
				if (C.hidden) return;
				C.hidden = true;
				$('f-cal').setAttribute('aria-expanded', false);
				if (f) $('f-cal').focus();
			},
			choose = (v) => {
				$('f-date').value = v;
				setDate(v);
				close(1);
			};
		const draw = () => {
			const m = at.slice(0, 7),
				f = Z(m + '-01'),
				s = add(m + '-01', -f.getUTCDay()),
				sel = cur().date,
				t = today();
			C.innerHTML = `<header><button data-m="-1" aria-label="Previous month">‹</button><b>${f.toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button data-m="1" aria-label="Next month">›</button></header><div class="cg">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((x) => `<span>${x}</span>`).join('')}${Array.from(
				{ length: 42 },
				(_, i) => add(s, i),
			)
				.map(
					(v) =>
						`<button data-v="${v}" class="${v.slice(0, 7) === m ? '' : 'o'}" tabindex="${v === at ? 0 : -1}" aria-selected="${v === sel}" ${v === t ? 'aria-current="date"' : ''}>${+v.slice(8)}</button>`,
				)
				.join('')}</div><footer><button data-v="${t}">Today</button><button data-v="">Clear</button></footer>`;
			C.querySelector(`.cg [data-v="${at}"]`).focus();
		};
		$('f-cal').onclick = () => {
			if (!C.hidden) return close(1);
			at = cur().date || today();
			C.hidden = false;
			$('f-cal').setAttribute('aria-expanded', true);
			draw();
		};
		C.onclick = (e) => {
			const b = e.target.closest('button');
			if (!b) return;
			if (b.dataset.m) {
				at = mon(at, +b.dataset.m);
				draw();
			} else choose(b.dataset.v);
		};
		C.onkeydown = (e) => {
			const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
			e.stopPropagation();
			if (n) at = add(at, n);
			else if (e.key === 'PageUp' || e.key === 'PageDown') at = mon(at, e.key === 'PageUp' ? -1 : 1);
			else {
				if (e.key === 'Escape') close(1);
				return;
			}
			e.preventDefault();
			draw();
		};
		document.addEventListener('pointerdown', (e) => {
			if (!e.target.closest('#cal,#f-cal')) close();
		});
	}
	/* ---------- moving between samples ---------- */
	function side() {
		if (!DM.matches) return;
		const q = $('sdq').value.trim().toLowerCase(),
			a = S.samples.filter((s) => s.no.toLowerCase().includes(q));
		$('sdn').textContent = S.samples.filter(used).length || '';
		sel = new Set(a.filter((s) => sel.has(s.uid)).map((s) => s.uid));
		if (sel.size < 2) sel = new Set([S.cur]);
		$('sdb').classList.toggle('on', sel.size > 1);
		if (sel.size > 1) $('sdb').firstElementChild.textContent = sel.size + ' selected';
		$('sdl').innerHTML =
			a
				.map((s) => {
					const t = total(s);
					return `<button class="sr" data-u="${esc(s.uid)}" ${s.uid === S.cur ? 'aria-current="true"' : ''} tabindex="-1" aria-selected="${sel.has(s.uid)}" title="${esc(s.no)}"><span><bdi dir="ltr">${esc(s.no || 'No sample number')}</bdi></span><span>${t}${S.target ? ' / ' + S.target : ''}</span>${S.target ? `<i style="--p:${Math.min(100, (t / S.target) * 100)}%"></i>` : ''}</button>`;
				})
				.join('') || '<p class="dim" style="padding:0 16px">No sample matches.</p>';
		$('sda').disabled = !used(S.samples.at(-1));
	}
	$('sdq').oninput = side;
	$('sda').onclick = () => start();
	let sel = new Set(),
		anc = null;
	const listed = () => [...document.querySelectorAll('.sr')].map((x) => x.dataset.u);
	const span = (a, b) => {
		const u = listed(),
			i = u.indexOf(a),
			j = u.indexOf(b);
		return i < 0 ? [b] : u.slice(Math.min(i, j), Math.max(i, j) + 1);
	};
	$('sdl').onclick = (e) => {
		const b = e.target.closest('.sr');
		if (!b) return;
		const u = b.dataset.u;
		if (e.shiftKey) sel = new Set(span(anc || S.cur, u));
		else if (e.ctrlKey || e.metaKey) {
			if (!sel.size) sel.add(S.cur);
			sel.has(u) ? sel.delete(u) : sel.add(u);
			anc = u;
		} else {
			sel = new Set([u]);
			anc = u;
			show(u);
		}
		side();
		$('sdl').focus({ preventScroll: true });
	};
	let far = null;
	$('sdl').onkeydown = (e) => {
		const c = e.ctrlKey || e.metaKey;
		if (e.key === 'Delete' || e.key === 'Backspace') {
			e.preventDefault();
			return remove(S.samples.filter((s) => (sel.size ? sel.has(s.uid) : s.uid === S.cur)));
		}
		if (c && e.key.toLowerCase() === 'a') {
			e.preventDefault();
			sel = new Set(listed());
			return side();
		}
		if (e.key === 'Escape') {
			sel = new Set([S.cur]);
			anc = S.cur;
			return side();
		}
		if (/^Arrow(Up|Down)$/.test(e.key)) {
			e.preventDefault();
			e.stopPropagation();
			const u = listed(),
				d = e.key === 'ArrowUp' ? -1 : 1,
				from = e.shiftKey && far && sel.size > 1 ? far : S.cur,
				n = u[u.indexOf(from) + d];
			if (!n) return;
			if (e.shiftKey) {
				far = n;
				sel = new Set(span(anc || S.cur, n));
				side();
				document.querySelector(`.sr[data-u="${n}"]`).scrollIntoView({ block: 'nearest' });
			} else {
				far = null;
				sel = new Set([n]);
				anc = n;
				show(n);
			}
			$('sdl').focus({ preventScroll: true });
		}
	};
	$('sdd').onclick = () => remove(S.samples.filter((s) => sel.has(s.uid)));
	const place = () => {
		const hd = document.querySelector('header'),
			C = $('scr');
		if (DM.matches) C.before(hd);
		else C.prepend(hd);
		(RM.matches ? $('rpt') : document.querySelector('#lay>section')).append($('end'));
		if (S) bar2();
	};
	RM.onchange = place;
	DM.onchange = place;
	const ic = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
	// a long sample number shows its end, not its start, until you tap it
	const fit = () => {
		const e = $('f-no');
		$('nov').firstElementChild.textContent = e.value;
		e.parentNode.classList.toggle('long', e.scrollWidth > e.clientWidth + 1);
	};
	addEventListener('resize', fit);
	$('f-no').addEventListener('blur', fit);
	function bar2() {
		side();
		const s = cur(),
			i = S.samples.indexOf(s),
			n = S.samples.length,
			end = i === n - 1;
		$('pick').innerHTML =
			`<b><bdi dir="ltr">${esc(s.no || 'No sample number')}</bdi></b><span>${total(s)}${S.target ? ' / ' + S.target : ''} pebbles, sample ${i + 1} of ${n}</span>`;
		$('prev').disabled = !i;
		const f = $('fwd');
		f.disabled = end && !used(s);
		f.innerHTML = ic(end ? 'M12 4v16M4 12h16' : 'M9 4l8 8-8 8');
		f.setAttribute('aria-label', end ? 'Start next sample' : 'Next sample');
		f.title = end ? 'Start next sample' : 'Next sample';
		$('mrt').textContent = [s.by, s.date].filter(Boolean).join(', ') || 'Add';
		$('more').setAttribute('aria-expanded', $('meta').classList.contains('open'));
		fit();
	}
	function show(id) {
		S.cur = id;
		persist();
		setStep(1);
		lastL = null;
		$('q').value = '';
		count();
		document.querySelector('.sr[aria-current]')?.scrollIntoView({ block: 'nearest' });
		if (S.ch > (S.sa || 0) || (H && perm && dirty())) queue();
	}
	function move(d) {
		const i = S.samples.indexOf(cur()) + d;
		if (i < 0) return;
		if (i < S.samples.length) show(S.samples[i].uid);
		else if (used(cur())) {
			check(start);
		}
	}
	$('prev').onclick = () => move(-1);
	$('fwd').onclick = () => move(1);
	$('more').onclick = () => {
		$('meta').classList.toggle('open');
		bar2();
	};
	$('pick').onclick = () => {
		open(
			`<h2>Go to sample</h2>${S.samples.length > 8 ? '<input id="pq" placeholder="Find a sample number" aria-label="Find a sample number" autocomplete="off" style="margin-top:12px">' : ''}<div id="pl"></div><div class="row"><button class="b p" id="pn" ${used(S.samples.at(-1)) ? '' : 'disabled'}>New sample</button><button class="b" id="pc">Close</button></div>`,
		);
		const draw = () => {
			const q = ($('pq')?.value || '').toLowerCase();
			$('pl').innerHTML =
				S.samples
					.filter((s) => s.no.toLowerCase().includes(q))
					.map(
						(s) =>
							`<button class="pk" data-u="${esc(s.uid)}" ${s.uid === S.cur ? 'aria-current="true"' : ''}><span>${esc(s.no || 'No sample number')}</span><span>${total(s)}${S.target ? ' / ' + S.target : ''}</span></button>`,
					)
					.join('') || '<p class="dim">No sample matches.</p>';
		};
		draw();
		$('pl').querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
		if ($('pq')) $('pq').oninput = draw;
		$('pl').onclick = (e) => {
			const b = e.target.closest('.pk');
			if (b) {
				shut();
				show(b.dataset.u);
			}
		};
		$('pc').onclick = shut;
		$('pn').onclick = () => {
			shut();
			start();
		};
	};

	/* ---------- dialogs ---------- */
	const D = $('dlg'),
		open = (h, lg) => {
			D.innerHTML = h;
			D.onclick = null;
			D.className = lg ? 'lg' : '';
			const f = [...D.querySelectorAll('input,textarea,select')].filter((x) => !x.disabled);
			f.forEach((x) => (x.disabled = true));
			if (!D.open) D.showModal();
			f.forEach((x) => (x.disabled = false));
		},
		shut = () => D.close();
	const GR = ['Fine grained', 'Medium grained', 'Coarse grained'];
	function note(id) {
		const l = L(id),
			s = cur(),
			g = GUIDE[id],
			a = s.c[id] || [],
			t = sum(a),
			seen = [
				...new Set(
					S.samples
						.filter((x) => x !== s)
						.map((x) => x.n[id])
						.filter(Boolean),
				),
			].slice(-6);
		const chips = (n, x) =>
			x.length
				? `<h3>${n}</h3><div class="cs">${x.map((c) => `<button class="chip" data-w="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>`
				: '';
		open(
			`<div class="dh"><div><h2>${esc(l.name)}</h2><p class="dim">${esc(l.code)}${l.code ? ', ' : ''}${t} in this sample${
				t
					? ': ' +
						SH.map((h, k) => (a[k] ? a[k] + ' ' + h : ''))
							.filter(Boolean)
							.join(', ')
					: ''
			}</p></div><button id="nc" aria-label="Close without saving">×</button></div>
  <div class="db" tabindex="-1"><h3 class="yc">Your comment for this sample</h3><label for="nt" class="dim">${l.ask ? 'Note the ' + esc(l.ask.toLowerCase()) : 'Optional'}</label><textarea id="nt" rows="2" placeholder="Type, or tap the words below">${esc(s.n[id])}</textarea>
  ${seen.length ? `<h3>Used on other samples</h3><div class="cs">${seen.map((x, i) => `<button class="chip" data-i="${i}">${esc(x)}</button>`).join('')}</div>` : ''}
  ${chips('Colour', g ? g.C.split('|') : ['White', 'Grey', 'Black', 'Pink', 'Red', 'Green', 'Brown'])}${g?.n ? '' : chips('Grain size', GR)}${g ? chips('Features', g.F.split('|')) : ''}
  <div class="gd" id="ngd"><h3>What it looks like</h3>${g ? `<p style="margin:0">${g.k}</p><dl><dt>Colour</dt><dd>${g.c}</dd><dt>Minerals</dt><dd>${g.m}</dd><dt>Telling it apart</dt><dd>${g.t}</dd></dl>` : '<p class="dim">No description for this one yet. </p>'}
  ${l.tip ? `<dl><dt>Your added tip</dt><dd>${esc(l.tip)}</dd></dl>` : ''}
  <details><summary>${l.tip ? 'Edit your tip' : 'Add your own tip'}</summary><p class="dim">Adds to this description, so it shows whenever anyone opens ${esc(l.name)}. Use the comment box above for this sample only.</p><textarea id="tip" rows="3" aria-label="Your own tip">${esc(l.tip)}</textarea></details></div></div>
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
		const known = [...(g ? (g.C + '|' + g.F).split('|') : []), ...GR, 'White', 'Grey', 'Black', 'Pink', 'Red', 'Green', 'Brown'],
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
			D.querySelectorAll('[data-w]').forEach((b) =>
				b.setAttribute(
					'aria-pressed',
					w.some((x) => same(x, b.dataset.w)),
				),
			);
		};
		mark();
		N.oninput = mark;
		D.querySelector('.db').scrollTop = 0;
		if (matchMedia('(pointer:fine)').matches) N.focus();
		else D.querySelector('.db').focus();
		D.onclick = (e) => {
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
		$('nx').onclick = $('nc').onclick = shut;
		$('nok').onclick = () => {
			const v = N.value.trim(),
				tip = $('tip').value.trim();
			if (v !== (s.n[id] || '')) {
				if (v) s.n[id] = v;
				else delete s.n[id];
				touch(s);
			}
			if (tip !== (l.tip || '')) {
				l.tip = tip;
				lch();
			}
			cells();
			shut();
		};
	}
	const inc = (n) => {
		const m = n.match(/^(.*?)(\d+)(\D*)$/);
		return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') + m[3] : '';
	};
	const RX = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	function nextNo() {
		const pre = S.prefix || '';
		let no;
		if (pre) {
			const m = S.samples
				.map((s) => s.no.match(new RegExp('^' + RX(pre) + '(\\d+)$', 'i')))
				.filter(Boolean)
				.sort((a, b) => b[1] - a[1])[0];
			no = m ? inc(m[0]) : pre + '001';
		} else no = inc(cur().no);
		while (no && S.samples.some((s) => s.no.toLowerCase() === no.toLowerCase())) no = inc(no);
		return no;
	}
	function advance() {
		const a = S.samples,
			i = a.indexOf(cur()),
			n = [...a.slice(i + 1), ...a.slice(0, i)].find((s) => s.no && !total(s));
		if (!n) return start();
		const p = cur();
		if (!n.by) n.by = S.db || p.by;
		if (!n.project) n.project = S.dp || p.project;
		show(n.uid);
		$('scr').scrollTop = 0;
		saveNow();
	}
	function start() {
		const p = cur(),
			no = nextNo();
		const e = S.samples.find((s) => !used(s)),
			s = e || blank();
		Object.assign(s, { no, project: S.dp || p.project, by: S.db || p.by, auto: 1 });
		S.samples = S.samples.filter((x) => x !== s);
		S.samples.push(s);
		S.cur = s.uid;
		touch(s);
		setStep(1);
		lastL = null;
		go('count');
		$('scr').scrollTop = 0;
		saveNow();
	}
	const check = (done) => {
		const s = cur(),
			t = total(s),
			w = [];
		if (!s.no) w.push('No sample number');
		if (dup(s)) w.push('Another sample has the same number');
		if (!t) w.push('No pebbles counted');
		else if (S.target && t < S.target) w.push(`${t} of ${S.target} pebbles counted`);
		missing(s).forEach((l) => w.push(`${l.name}: ${l.ask.toLowerCase()} not noted`));
		if (!w.length) return done();
		open(
			`<h2>Before you move on</h2><ul>${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Continue anyway</button></div>`,
		);
		$('gb').onclick = shut;
		$('ga').onclick = () => {
			shut();
			done();
		};
	};
	$('next').onclick = () => check(advance);

	/* ---------- samples and setup ---------- */
	function samples() {
		const a = S.samples.filter(used);
		$('slist').innerHTML = a.length
			? a
					.map((s) => {
						const t = total(s);
						return `<div class="sm"><div><b>${esc(s.no || 'No number')}</b><div class="dim">${esc([s.date, s.by].filter(Boolean).join(', '))}${dup(s) ? ' <b style="color:var(--red)">Duplicate number</b>' : ''}</div></div><div class="big n">${t}</div><div class="tp">${
							top(s)
								.slice(0, 3)
								.map(([l, v]) => esc(l.name) + ' ' + Math.round((v / t) * 100) + '%')
								.join(', ') || '<span class="dim">Not started</span>'
						}</div><div class="row ac"><button class="b" data-o="${esc(s.uid)}">Open</button><button class="b" data-d="${esc(s.uid)}">Delete</button></div></div>`;
					})
					.join('')
			: `<p>Samples you count are listed here. To see a finished workbook first, load three made-up samples.</p><button class="b" data-ex="1">Load example samples</button>`;
	}
	$('slist').onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.ex) return example();
		if (b.dataset.o) {
			S.cur = b.dataset.o;
			persist();
			return go('count');
		}
		remove([S.samples.find((x) => x.uid === b.dataset.d)]);
	};
	// asks, deletes one or many, then offers Undo
	function remove(a) {
		if (!a.length) return;
		const n = a.reduce((x, s) => x + total(s), 0),
			many = a.length > 1,
			c = S.cur,
			was = [...S.samples],
			who = many ? a.length + ' samples' : a[0].no || 'this sample';
		open(
			`<h2>Delete ${esc(who)}?</h2><p>${n ? `${many ? 'Their' : 'Its'} ${n} pebble${n > 1 ? 's' : ''} will be removed` : `${many ? 'They have' : 'It has'} no pebbles yet. ${many ? 'They' : 'It'} will be removed`}${S.sh ? ' from every device that shares the sheet' : ''}.</p><div class="row"><button class="b r" id="dy">Delete</button><button class="b" id="dn">Keep ${many ? 'them' : 'it'}</button></div>`,
		);
		$('dn').onclick = shut;
		$('dy').focus();
		$('dy').onclick = () => {
			shut();
			drop(a);
			sel = new Set([S.cur]);
			anc = S.cur;
			go(view);
			toast(`Deleted ${many ? who : a[0].no || 'sample'}${n ? ` (${n} pebbles)` : ''}.`, 'Undo', () => {
				a.forEach((s) => {
					s.u = Math.max(Date.now(), (S.del[s.uid] || 0) + 1);
					delete S.del[s.uid];
				});
				const now = S.samples.filter((s) => !was.includes(s) && used(s));
				S.samples = [...was.filter((s) => a.includes(s) || S.samples.includes(s)), ...now];
				S.samples = [...S.samples.filter(used), ...S.samples.filter((s) => !used(s)).slice(0, 1)];
				S.cur = S.samples.some((s) => s.uid === c) ? c : S.samples[0].uid;
				S.ch = Date.now();
				persist();
				status();
				queue();
				go(view);
			});
		};
	}
	function drop(a) {
		S.samples = S.samples.filter((s) => !a.includes(s));
		a.forEach((s) => (S.del[s.uid] = Math.max(Date.now(), s.u + 1)));
		if (!S.samples.length) S.samples.push(blank());
		if (!S.samples.some((s) => s.uid === S.cur)) S.cur = S.samples.at(-1).uid;
		hist = hist.filter((h) => S.samples.some((s) => s.uid === h[0]));
		S.ch = Date.now();
		persist();
		status();
		queue();
		banner();
	}
	$('add').onclick = start;
	$('prefix').onchange = (e) => {
		S.prefix = e.target.value.trim();
		const s = cur();
		if (S.prefix && (!used(s) || (s.auto && !total(s)))) {
			s.no = '';
			s.no = nextNo();
			s.auto = 1;
			touch(s);
		}
		lch();
	};
	/* list import: paste, type a range, pick or drop a file */
	const expand = (t) =>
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
	const csv = (t) => {
		const d = ['\t', ';', ','].map((c) => [t.split('\n')[0].split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1],
			o = [[]];
		let c = '',
			q = false;
		for (let i = 0; i < t.length; i++) {
			const x = t[i];
			if (q) {
				if (x === '"') {
					if (t[i + 1] === '"') {
						c += '"';
						i++;
					} else q = false;
				} else c += x;
			} else if (x === '"' && !c) q = true;
			else if (x === d) {
				o.at(-1).push(c);
				c = '';
			} else if (x === '\n') {
				o.at(-1).push(c.replace(/\r$/, ''));
				c = '';
				o.push([]);
			} else c += x;
		}
		if (c || o.at(-1).length) o.at(-1).push(c);
		return o;
	};
	function importList(text = '', rows) {
		let col = 0,
			cols = [],
			hd = false;
		if (rows) {
			const n = Math.max(0, ...rows.map((x) => x.length));
			cols = [...Array(n).keys()].filter((i) => rows.some((x) => String(x[i] ?? '').trim()));
			const hi = cols.find((i) => /sample/i.test(rows[0][i] ?? ''));
			hd = hi != null || cols.some((i) => /^(no\.?|number|id|name|station|site)$/i.test(String(rows[0][i] ?? '').trim()));
			col = hi ?? cols[0] ?? 0;
		}
		const pre = S.prefix;
		open(`<h2>Import sample numbers</h2><p class="dim">Paste one per line, or type a range such as TS-001 to TS-050. You can also choose or drop an Excel, CSV or text file.</p>
  ${cols.length > 1 ? `<label>Column with the sample numbers<select id="ic" style="width:100%;min-height:44px">${cols.map((i) => `<option value="${i}" ${i === col ? 'selected' : ''}>${esc(hd ? rows[0][i] || 'Column ' + (i + 1) : 'Column ' + (i + 1) + ': ' + rows[0][i])}</option>`).join('')}</select></label>` : ''}
  <label style="margin-top:10px">Sample numbers<textarea id="it" rows="7" spellcheck="false" autocapitalize="off"></textarea></label>
  ${pre ? `<label class="row" style="margin-top:8px"><input id="ip" type="checkbox" style="width:22px;min-height:22px;height:22px">Add ${esc(pre)} to numbers that don't have it</label>` : ''}
  <p id="in" role="status" style="font-weight:600"></p><div class="row"><button class="b p" id="ia">Add</button><button class="b" id="if">Choose file</button><button class="b" id="ix">Cancel</button></div>`);
		const fill = () => {
			if (rows)
				$('it').value = rows
					.slice(hd ? 1 : 0)
					.map((x) => String(x[+($('ic')?.value ?? col)] ?? '').trim())
					.filter(Boolean)
					.join('\n');
		};
		$('it').value = text;
		fill();
		const spare = !used(cur()) || (cur().auto && !total(cur()) && !cur().remarks && !Object.keys(cur().n).length) ? cur() : null;
		let hand = false;
		const list = () => {
			const raw = rows
				? $('it')
						.value.split('\n')
						.map((x) => x.trim())
						.filter(Boolean)
				: expand($('it').value);
			if ($('ip') && !hand) {
				const w = raw.filter((x) => !x.toLowerCase().startsWith(pre.toLowerCase()));
				$('ip').checked = w.length > 0 && w.every((x) => /^\d+[a-z]?$/i.test(x));
			}
			const have = new Set(S.samples.filter((s) => s !== spare).map((s) => s.no.toLowerCase())),
				o = [];
			let dupe = 0;
			for (let x of raw) {
				if ($('ip')?.checked && !x.toLowerCase().startsWith(pre.toLowerCase())) x = pre + x;
				const k = x.toLowerCase();
				if (have.has(k)) dupe++;
				else {
					have.add(k);
					o.push(x);
				}
			}
			return [o, dupe];
		};
		const upd = () => {
			const [o, d] = list();
			$('in').textContent =
				o.length || d
					? `${o.length} new${d ? `, ${d} already in the list` : ''}${o.length ? ': ' + o[0] + (o.length > 1 ? ' to ' + o.at(-1) : '') : ''}`
					: '';
			$('ia').disabled = !o.length;
			$('ia').textContent = o.length ? `Add ${o.length} sample${o.length > 1 ? 's' : ''}` : 'Add';
		};
		upd();
		$('it').oninput = () => {
			upd();
		};
		if ($('ip'))
			$('ip').onchange = () => {
				hand = true;
				upd();
			};
		if ($('ic'))
			$('ic').onchange = () => {
				fill();
				upd();
			};
		$('ix').onclick = shut;
		$('if').onclick = () => $('lf').click();
		$('ia').onclick = () => {
			const [o] = list(),
				p = cur(),
				t = Date.now(),
				add = o.map((no) => blank({ no, project: S.dp || p.project, by: S.db || p.by, u: t }));
			if (spare) {
				if (used(spare)) S.del[spare.uid] = Math.max(t, spare.u + 1);
				S.cur = add[0].uid;
			}
			S.samples = [...S.samples.filter((s) => used(s) && s !== spare), ...add];
			S.ch = t;
			persist();
			status();
			queue();
			shut();
			go('samples');
			toast(`${o.length} sample${o.length > 1 ? 's' : ''} added.`, 'Undo', () => {
				drop(add.filter((s) => S.samples.includes(s) && !total(s)));
				go(view);
			});
		};
	}
	async function listFile(f) {
		try {
			if (/\.xlsx$/i.test(f.name)) {
				await excel();
				const buf = await f.arrayBuffer(),
					wb = new ExcelJS.Workbook();
				await wb.xlsx.load(buf);
				if (wb.getWorksheet('Samples') && wb.getWorksheet('Counts')) {
					const n = await load(buf);
					shut();
					go('samples');
					status();
					queue();
					return toast(n + ' samples added from ' + f.name + '.');
				}
				const w = wb.worksheets.find((w) => w.rowCount),
					o = [];
				w?.eachRow((x) => {
					const a = [];
					x.eachCell({ includeEmpty: true }, (c, i) => {
						const v = val(c);
						a[i - 1] = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
					});
					o.push(a);
				});
				return importList('', o);
			}
			if (/\.xls$/i.test(f.name)) return toast('Save that older .xls file as .xlsx or CSV first.');
			const t = (await f.text()).replace(/^\uFEFF/, ''),
				o = csv(t).filter((x) => x.some((y) => y.trim()));
			if (o.length)
				importList(
					o.some((x) => x.length > 1) || /sample/i.test(o[0][0]) ? '' : t,
					o.some((x) => x.length > 1) || /sample/i.test(o[0][0]) ? o : null,
				);
			else toast('That file is empty.');
		} catch (e) {
			console.warn(e);
			toast('That file could not be read.');
		}
	}
	$('imp').onclick = () => importList();
	$('lf').onchange = (e) => {
		const f = e.target.files[0];
		e.target.value = '';
		if (f) listFile(f);
	};
	let dg = 0;
	const dz = document.body;
	for (const [n, fn] of Object.entries({
		dragenter: () => dg++,
		dragleave: () => dg--,
		dragover() {},
		drop(e) {
			dg = 0;
			const f = e.dataTransfer.files[0],
				t = e.dataTransfer.getData('text');
			if (f) listFile(f);
			else if (t) importList(t);
		},
	}))
		dz.addEventListener(n, (e) => {
			if (
				![...(e.dataTransfer?.types || [])].some((t) => t === 'Files' || t === 'text/plain') ||
				(/INPUT|TEXTAREA/.test(e.target.tagName) && !e.dataTransfer.types.includes('Files'))
			)
				return;
			e.preventDefault();
			fn(e);
			dz.classList.toggle('drop', dg > 0);
		});
	function example() {
		let r = 7;
		const R = () => (r = (r * 16807) % 2147483647) / 2147483647,
			mix = [
				['L8', 30],
				['L9', 14],
				['L18', 12],
				['L17', 9],
				['L16', 8],
				['L12', 8],
				['L21', 9],
				['L1', 5],
				['L20', 3],
				['L3', 2],
			];
		for (let i = 3; i > 0; i--) {
			const s = blank({ no: 'EXAMPLE-0' + i, by: 'Example', date: today(), u: Date.now() });
			for (let p = 0; p < 100; p++) {
				let x = R() * 100,
					l;
				for (const [a, w] of mix) {
					l = a;
					if ((x -= w) < 0) break;
				}
				(s.c[l] ||= [0, 0, 0, 0, 0])[Math.min(4, Math.floor(R() * 2.4 + R() * 2.6))]++;
			}
			if (s.c.L21) s.n.L21 = ['Pink, medium grained', 'Purple, fine grained', 'White, coarse grained'][i - 1];
			if (s.c.L3) s.n.L3 = 'Limestone';
			S.samples.unshift(s);
		}
		S.ch = Date.now();
		persist();
		status();
		banner();
		samples();
	}
	const exs = () => S.samples.filter((s) => /^EXAMPLE-0/.test(s.no));
	function banner() {
		const cut = S.lith.filter((l) => l.cut && !l.name && !l.off),
			ex = exs(),
			b = $('ban');
		b.hidden = !(ex.length || (cut.length && !S.later));
		b.innerHTML =
			'<div class="w row">' +
			(ex.length
				? '<p>Example samples are made up.</p><button class="b" id="bx">Remove examples</button>'
				: `<p>${cut.length} row name${cut.length > 1 ? 's were' : ' was'} cut off on the paper form.</p><button class="b" id="bc">Fill in</button><button class="b" id="bl">Later</button>`) +
			'</div>';
		if (ex.length)
			$('bx').onclick = () => {
				drop(exs());
				go(view);
			};
		else if (cut.length) {
			$('bc').onclick = () => go('setup');
			$('bl').onclick = () => {
				S.later = 1;
				try {
					localStorage.setItem('pebble-later', '1');
				} catch {}
				S.ch = Date.now();
				persist();
				status();
				queue();
				banner();
			};
		}
	}
	function setup() {
		$('dp').value = S.dp;
		$('db').value = S.db;
		$('prefix').value = S.prefix || '';
		saveUI();
		$('target').value = S.target || '';
		$('llist').innerHTML =
			'<div class="ls lsh"><span>Code</span><span>Lithology</span><span>Comment reminder</span><span></span></div>' +
			S.lith
				.map(
					(l, i) =>
						`<div class="ls " data-i="${i}"><input data-f="code" value="${esc(l.code)}" placeholder="Code" aria-label="Code"><input data-f="name" value="${esc(l.name)}" aria-label="Lithology name" placeholder="${l.cut === 5 ? 'Form row 5, reads “…etc.)”' : l.cut ? 'Form row 15, reads “g…et, etc.)”' : 'Lithology name'}"><label class="as"><span>Comment reminder</span><input data-f="ask" value="${esc(l.ask)}" placeholder="Such as colour" aria-label="Comment reminder"></label><div class="row"><button class="b" data-a="up" aria-label="Move up">↑</button><button class="b" data-a="dn" aria-label="Move down">↓</button>${l.id[0] === 'X' && !S.samples.some((s) => (s.c[l.id] && sum(s.c[l.id])) || s.n[l.id]) ? '<button class="b" data-a="rm">Remove</button>' : `<button class="b" data-a="off">${l.off ? 'Show' : 'Hide'}</button>`}</div></div>`,
				)
				.join('');
		flag();
	}
	let pickL = '';
	function summary() {
		const all = S.samples.filter(used),
			ss = all.filter(total),
			N = ss.reduce((x, s) => x + total(s), 0),
			V = $('sumv'),
			pc = (v, t) => (v / t) * 100,
			f = (x) => (x < 10 && x % 1 ? x.toFixed(1) : Math.round(x)) + '%';
		if (!N) {
			V.innerHTML = '<p>Totals for all your samples appear here once you have counted some pebbles.</p>';
			return;
		}
		const li = S.lith
			.map((l) => {
				const w = ss.map((s) => [s, pc(sum(s.c[l.id]), total(s))]).filter((x) => x[1]),
					hi = [...w].sort((a, b) => b[1] - a[1])[0];
				return {
					l,
					n: ss.reduce((x, s) => x + sum(s.c[l.id]), 0),
					in: w.length,
					hi,
					sh: SH.map((_, k) => ss.reduce((x, s) => x + (s.c[l.id]?.[k] || 0), 0)),
				};
			})
			.filter((x) => x.n)
			.sort((a, b) => b.n - a.n);
		if (!li.some((x) => x.l.id === pickL)) pickL = li[0].l.id;
		const sh = SH.map((_, k) => li.reduce((x, y) => x + y.sh[k], 0)),
			bar = (n, v, t, sub) =>
				`<div class="bar"><span>${esc(n)}</span><b>${v} (${f(pc(v, t))})</b><i style="width:${pc(v, t)}%"></i>${sub ? `<small>${sub}</small>` : ''}</div>`;
		const todo = [];
		all.forEach((s) => {
			const t = total(s),
				w = [];
			if (!s.no) w.push('no sample number');
			if (dup(s)) w.push('duplicate number');
			if (!t) w.push('not started');
			else if (S.target && t < S.target) w.push(`${t} of ${S.target} pebbles`);
			missing(s).forEach((l) => w.push(l.name.toLowerCase() + ' note missing'));
			if (w.length) todo.push([s, w]);
		});
		V.innerHTML = `<div id="kf"><div><b>${ss.length}${all.length > ss.length ? `<small style="font-size:20px"> of ${all.length}</small>` : ''}</b>samples counted</div><div><b>${N.toLocaleString('en-CA')}</b>pebbles</div><div><b>${Math.round(N / ss.length)}</b>pebbles per sample, on average</div><div><b>${li.length}</b>lithologies found</div></div>
  <div class="two"><div><h3>Lithology, all samples together</h3>${li.map((x) => bar(x.l.name, x.n, N, ss.length > 1 ? `In ${x.in} of ${ss.length} samples. Highest in ${esc(x.hi[0].no || 'unnumbered')}, ${f(x.hi[1])}` : '')).join('')}</div>
  <div><h3>Shape, all samples together</h3>${sh.map((v, k) => (v ? bar(SN[k], v, N) : '')).join('')}
  <h3>Compare samples</h3><label>Lithology<select id="cl" style="width:100%;min-height:44px;border:1px solid var(--dim);border-radius:4px;background:var(--bg);padding:0 8px">${li.map((x) => `<option value="${esc(x.l.id)}" ${x.l.id === pickL ? 'selected' : ''}>${esc(x.l.name)}</option>`).join('')}</select></label><p class="dim" style="margin:8px 0 4px">The longest bar is the highest share. Tap a sample to open it.</p><div id="cmp"></div></div></div>
  <h3>Shape by lithology</h3><p class="dim" style="margin-top:0">Share of each lithology’s pebbles. Small totals can swing a lot.</p><table id="shp"><thead><tr><th>Lithology</th>${SH.map((x, k) => `<th title="${SN[k]}">${x}</th>`).join('')}<th>Total</th></tr></thead><tbody>${li.map((x) => `<tr><th scope="row">${esc(x.l.name)}</th>${x.sh.map((v) => `<td style="${v ? `background:color-mix(in srgb,var(--book) ${Math.round(14 + (v / x.n) * 61)}%,var(--bg))` : ''}">${v ? Math.round(pc(v, x.n)) + '%' : ''}</td>`).join('')}<td>${x.n}</td></tr>`).join('')}</tbody></table>
  ${todo.length ? `<h3>Needs attention</h3><p class="dim" style="margin-top:0">Open a sample and what needs fixing is highlighted for a few seconds.</p>${todo.map(([s, w]) => `<div class="fx"><span><b>${esc(s.no || 'No number')}</b><br><span class="dim">${esc(w.join(', '))}</span></span><button class="b" data-o="${esc(s.uid)}" data-fix="1">Open</button></div>`).join('')}` : ''}`;
		const cmp = () => {
			const v = ss.map((s) => [s, sum(s.c[pickL]), total(s)]),
				mx = Math.max(...v.map((x) => pc(x[1], x[2]))) || 1;
			$('cmp').innerHTML = v
				.map(
					([s, n, t]) =>
						`<button class="cmp" data-o="${esc(s.uid)}"><span class="bar"><span>${esc(s.no || 'No number')}</span><b>${f(pc(n, t))} (${n} of ${t})</b>${n ? `<i style="width:${(pc(n, t) / mx) * 100}%"></i>` : ''}</span></button>`,
				)
				.join('');
		};
		cmp();
		$('cl').onchange = (e) => {
			pickL = e.target.value;
			cmp();
		};
	}
	let at0;
	function attend() {
		const s = cur(),
			t = total(s),
			a = []; // colour whatever is wrong with this sample
		if (!s.no || dup(s)) a.push(...[$('f-no'), $('pick'), document.querySelector('.sr[aria-current]')].filter(Boolean));
		if (!t || (S.target && t < S.target)) a.push($('tot'));
		const rows = missing(s)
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
		clearTimeout(at0);
		at0 = setTimeout(() => document.querySelectorAll('.att').forEach((x) => x.classList.remove('att')), 2000);
	}
	$('sumv').onclick = (e) => {
		const b = e.target.closest('[data-o]');
		if (b) {
			S.cur = b.dataset.o;
			persist();
			go('count');
			$('scr').scrollTop = 0;
			if (b.dataset.fix) attend();
		}
	};
	let newL = '';
	const flag = () =>
		document.querySelectorAll('#llist .ls[data-i]').forEach((x) => {
			const l = S.lith[x.dataset.i];
			for (const f of ['code', 'name']) x.querySelector(`[data-f=${f}]`).classList.toggle('bl', !l[f] && l.id !== newL && !l.off);
		});
	$('llist').addEventListener('focusout', (e) => {
		const x = e.target.closest('.ls');
		if (x && newL && S.lith[x.dataset.i]?.id === newL && !x.contains(e.relatedTarget))
			setTimeout(() => {
				newL = '';
				flag();
			});
	});
	const lch = () => {
		S.lu = S.ch = Date.now();
		persist();
		status();
		queue();
	};
	$('llist').onchange = (e) => {
		const l = S.lith[e.target.closest('.ls').dataset.i],
			f = e.target.dataset.f;
		let v = e.target.value.trim();
		if (f === 'code') v = v.toUpperCase().replace(/[^A-Z]/g, '');
		const clash = v && f !== 'ask' && S.lith.some((o) => o !== l && o[f].toLowerCase() === v.toLowerCase());
		if (clash || (f === 'name' && !v && l.name)) {
			toast(clash ? `“${v}” is already in the list.` : 'A lithology needs a name. Use Hide to take it off the grid.');
			e.target.value = l[f];
			return;
		}
		l[f] = v;
		e.target.value = v;
		if (v) e.target.classList.remove('bl');
		lch();
		banner();
	};
	$('llist').onclick = (e) => {
		const a = e.target.dataset.a;
		if (!a) return;
		const i = +e.target.closest('.ls').dataset.i,
			l = S.lith[i];
		if (a === 'rm') {
			S.lith.splice(i, 1);
			lch();
			setup();
			banner();
			if (l.name || l.code)
				toast(`Removed ${l.name || l.code}.`, 'Undo', () => {
					S.lith.splice(i, 0, l);
					lch();
					go(view);
				});
			return;
		}
		if (a === 'off') l.off = !l.off;
		else {
			const j = i + (a === 'up' ? -1 : 1);
			if (!S.lith[j]) return;
			[S.lith[i], S.lith[j]] = [S.lith[j], l];
		}
		lch();
		setup();
		banner();
	};
	$('laz').onclick = () => {
		const old = [...S.lith];
		S.lith.sort((a, b) => (a.name || '~').localeCompare(b.name || '~'));
		lch();
		setup();
		toast('Sorted A to Z.', 'Undo', () => {
			S.lith = old;
			lch();
			go(view);
		});
	};
	$('ladd').onclick = () => {
		newL = 'X' + uid();
		S.lith.push({ id: newL, code: '', name: '', ask: '', off: false });
		lch();
		setup();
		{
			const n = $('llist').lastChild;
			n.scrollIntoView({ block: 'center' });
			n.children[1].focus();
		}
	};
	for (const [id, f] of [
		['dp', 'project'],
		['db', 'by'],
	])
		$(id).onchange = (e) => {
			const old = S[id],
				v = e.target.value.trim();
			S[id] = v;
			if (v)
				S.samples.forEach((s) => {
					if (!total(s) && (!s[f] || s[f] === old)) {
						s[f] = v;
						if (used(s)) s.u = Math.max(Date.now(), s.u + 1);
					}
				});
			lch();
		}; // samples not started yet follow the change
	$('target').onchange = (e) => {
		S.target = Math.max(0, parseInt(e.target.value) || 0);
		lch();
	};
	function go(v) {
		view = v;
		if (v !== 'setup') $('sv').innerHTML = '';
		for (const x of ['count', 'samples', 'summary', 'setup']) $('v-' + x).hidden = x !== v;
		$('nav').hidden = v !== 'count';
		document
			.querySelectorAll('nav button')
			.forEach((b) => (b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
		({ count, samples, summary, setup })[v]();
	}
	$('home').onclick = () => {
		go('count');
		$('scr').scrollTop = 0;
	};
	document.querySelector('nav').onclick = (e) => e.target.dataset.v && go(e.target.dataset.v);

	/* ---------- Excel: Samples + Counts are the data; the other sheets are formulas on top ---------- */
	const col = (n) => {
		let s = '';
		for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
		return s;
	};
	function book() {
		const wb = new ExcelJS.Workbook(),
			F = { name: 'Calibri', size: 11 },
			ss = S.samples.filter(used),
			li = S.lith.filter((l) => l.name),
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
		const by = (s, k) => Object.entries(s.c).reduce((x, [id, a]) => (L(id)?.name ? x + a[k] : x), 0),
			rows = [];
		ss.forEach((s) =>
			li.forEach((l) => {
				if (sum(s.c[l.id]) || s.n[l.id]) rows.push([s, l]);
			}),
		);
		const M = Math.max(2, rows.length + 1),
			rg = (c) => `Counts!$${c}$2:$${c}$${M}`;
		head(
			sm,
			['Sample no.', 'Project', 'Date', 'Logged by', 'Total pebbles', ...SH, 'Remarks', 'ID', 'Last edited'],
			[16, 28, 12, 16, 10, 8, 8, 8, 8, 8, 44],
		);
		ss.forEach((s, i) => {
			const r = i + 2;
			sm.addRow([
				s.no,
				s.project,
				s.date ? new Date(s.date + 'T00:00:00Z') : null,
				s.by,
				{ formula: `SUM(F${r}:J${r})`, result: total(s) },
				...SH.map((_, k) => ({ formula: `SUMIFS(${rg(col(k + 3))},${rg('K')},"s|"&A${r})`, result: by(s, k) })),
				s.remarks,
				s.uid,
				s.u,
			]);
			sm.getCell('C' + r).numFmt = 'yyyy-mm-dd';
			sm.getCell('K' + r).alignment = { wrapText: true, vertical: 'top' };
		});
		head(
			ct,
			['Sample no.', 'Lithology', ...SH, 'Total', 'Comments', 'Sample ID', 'Sample key', 'Row key', 'Lithology ID'],
			[16, 30, 8, 8, 8, 8, 8, 8, 40],
		);
		rows.forEach(([s, l], i) => {
			const r = i + 2,
				a = s.c[l.id] || [0, 0, 0, 0, 0];
			ct.addRow([
				s.no,
				l.name,
				...a,
				{ formula: `SUM(C${r}:G${r})`, result: sum(a) },
				s.n[l.id] || null,
				s.uid,
				{ formula: `"s|"&A${r}`, result: 's|' + s.no },
				{ formula: `A${r}&"|"&B${r}`, result: s.no + '|' + l.name },
				l.id,
			]);
		});
		for (const c of [12, 13]) sm.getColumn(c).hidden = true;
		for (const c of [10, 11, 12, 13]) ct.getColumn(c).hidden = true;
		sm.autoFilter = `A1:K${N}`;
		ct.autoFilter = `A1:I${M}`;
		const h = ['Sample no.', 'Total', ...li.map((l) => l.name)],
			w = [16, 8, ...li.map(() => 14)];
		head(lc, h, w);
		head(lp, h, w);
		for (const x of [lc, lp]) x.getRow(1).height = 48;
		const E = col(li.length + 2);
		ss.forEach((s, i) => {
			const r = i + 2,
				t = total(s);
			lc.addRow([
				{ formula: `Samples!A${r}`, result: s.no },
				{ formula: `SUM(C${r}:${E}${r})`, result: t },
				...li.map((l, j) => ({ formula: `SUMIFS(${rg('H')},${rg('L')},$A${r}&"|"&${col(j + 3)}$1)`, result: sum(s.c[l.id]) })),
			]);
			lp.addRow([
				{ formula: `Samples!A${r}`, result: s.no },
				{ formula: `'Lithology counts'!B${r}`, result: t },
				...li.map((l, j) => ({
					formula: `IF($B${r}=0,0,'Lithology counts'!${col(j + 3)}${r}/$B${r})`,
					result: t ? sum(s.c[l.id]) / t : 0,
				})),
			]);
			for (let j = 0; j < li.length; j++) {
				lc.getRow(r).getCell(j + 3).numFmt = '0;-0;"–"';
				lp.getRow(r).getCell(j + 3).numFmt = '0.0%;-0.0%;"–"';
			}
			for (const x of [lc, lp])
				x.getRow(r).eachCell((c, n) => {
					if (n > 1) c.alignment = { horizontal: 'right' };
				});
		});
		head(ll, ['ID', 'Code', 'Lithology', 'Comment reminder', 'Hidden', 'Lab notes'], [14, 9, 32, 26, 9, 60]);
		S.lith.filter((l) => l.name).forEach((l) => ll.addRow([l.id, l.code, l.name, l.ask, l.off ? 'yes' : '', l.tip || '']));
		// Form: the paper sheet, filled for whichever sample is picked in C3
		const s = ss.find((x) => x.uid === S.cur) || ss.at(-1),
			lk = (c) => `IFERROR(INDEX(Samples!$${c}$2:$${c}$${N},MATCH($C$3,Samples!$A$2:$A$${N},0)),"")`;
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
		put('C3', s ? s.no : '');
		fm.getCell('C3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFCF1F' } };
		fm.getCell('C3').font = { ...F, bold: true };
		if (s) fm.getCell('C3').dataValidation = { type: 'list', allowBlank: true, formulae: [`Samples!$A$2:$A$${N}`] };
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
		fm.getRow(6).values = ['Lithology', ...SH, 'Totals', 'Comments'];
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
				...SH.map((_, k) => ({ formula: `SUMIFS(${rg(col(k + 3))},${rg('L')},$C$3&"|"&$A${r})`, result: a[k] })),
				{ formula: `SUM(B${r}:F${r})`, result: sum(a) },
				{ formula: `IFERROR(INDEX(${rg('I')},MATCH($C$3&"|"&$A${r},${rg('L')},0))&"","")`, result: s?.n[l.id] || '' },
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
			...[...'BCDEFG'].map((c, k) => ({ formula: `SUM(${c}7:${c}${T - 1})`, result: s ? (k < 5 ? by(s, k) : total(s)) : 0 })),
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
	const val = (c) => {
		const v = c?.value;
		return v == null
			? ''
			: v.richText
				? v.richText.map((x) => x.text).join('')
				: typeof v === 'object' && !(v instanceof Date)
					? (v.result ?? v.text ?? '')
					: v;
	};
	function table(w) {
		const h = {};
		w.getRow(1).eachCell((c, i) => (h[String(val(c)).trim()] = i));
		const o = [];
		w.eachRow((r, i) => {
			if (i > 1)
				o.push((k) => {
					const c = h[k] || h[OLD[k]];
					return c ? val(r.getCell(c)) : '';
				});
		});
		return o;
	}
	async function load(buf) {
		// merge a workbook in: newest edit of each sample wins, ties go to the file
		await excel();
		const wb = new ExcelJS.Workbook();
		await wb.xlsx.load(buf);
		const a = wb.getWorksheet('Samples'),
			b = wb.getWorksheet('Counts'),
			c = wb.getWorksheet('Lithologies');
		if (!a || !b) throw Error('not-ours');
		return ingest(table(a), table(b), c && table(c));
	}
	function ingest(a, b, c, all) {
		if (c)
			c.forEach((g) => {
				const id = String(g('ID')),
					name = String(g('Lithology')).trim();
				if (!name) return;
				const l = L(id);
				if (l) {
					if (!l.name) Object.assign(l, { name, code: String(g('Code')), ask: String(g('Comment reminder')) });
					if (!l.tip) l.tip = String(g('Lab notes'));
				} else if (!S.lith.some((x) => x.name.toLowerCase() === name.toLowerCase()))
					S.lith.push({
						id: id || 'X' + uid(),
						code: String(g('Code')),
						name,
						ask: String(g('Comment reminder')),
						off: g('Hidden') === 'yes',
						tip: String(g('Lab notes')),
					});
			});
		const inn = [];
		a.forEach((g) => {
			const no = String(g('Sample no.')).trim(),
				id = String(g('ID'));
			if (!no && !id) return;
			const d = g('Date');
			inn.push(
				blank({
					uid: id || uid(),
					no,
					project: String(g('Project')),
					date:
						d instanceof Date
							? d.toISOString().slice(0, 10)
							: /^\d{4}-\d\d-\d\d/.test(d)
								? d.slice(0, 10)
								: d && !isNaN(new Date(d))
									? new Date(new Date(d) + ' UTC').toISOString().slice(0, 10)
									: '',
					by: String(g('Logged by')),
					remarks: String(g('Remarks')),
					u: +g('Last edited') || 1,
				}),
			);
		});
		b.forEach((g) => {
			const no = String(g('Sample no.')).trim(),
				id = String(g('Sample ID')),
				name = String(g('Lithology')).trim();
			if (!name) return;
			const s = inn.find((x) => (id ? x.uid === id : x.no === no));
			if (!s) return;
			let l = S.lith.find((x) => x.name.toLowerCase() === name.toLowerCase()) || L(String(g('Lithology ID')));
			if (!l) {
				l = { id: 'X' + uid(), code: '', name, ask: '', off: false };
				S.lith.push(l);
			}
			const p = s.c[l.id] || [0, 0, 0, 0, 0];
			s.c[l.id] = SH.map((h, k) => p[k] + Math.max(0, Math.round(+g(h) || 0)));
			const n = String(g('Comments'));
			if (n) s.n[l.id] = n;
		});
		let n = 0;
		for (const s of inn) {
			if (S.del[s.uid] >= s.u) continue;
			const i = S.samples.findIndex((x) => x.uid === s.uid);
			if (i < 0) {
				S.samples.push(s);
				n++;
			} else if (s.u >= S.samples[i].u) S.samples[i] = s;
		}
		if (S.samples.length > 1) {
			const keep = S.samples.filter((s) => used(s) || s.uid === S.cur);
			S.samples = keep.length ? keep : S.samples;
			if (!used(cur()) && n) {
				S.cur = S.samples.find(used).uid;
				S.samples = S.samples.filter(used);
			}
		}
		S.samples = [...S.samples.filter(used), ...S.samples.filter((s) => !used(s))];
		S.ch = Date.now();
		persist();
		return n;
	}

	/* ---------- file link (Chrome and Edge, when opened as a file or site of its own) ---------- */
	let H = null,
		perm = false,
		mod = 0,
		busy = false,
		again = false,
		err = '',
		qt;
	const can = self === top_() && 'showSaveFilePicker' in window;
	function top_() {
		try {
			return window.top;
		} catch {
			return null;
		}
	}
	const idb = (m, f) =>
		new Promise((y, n) => {
			const r = indexedDB.open('pebble-counter', 1);
			r.onupgradeneeded = () => r.result.createObjectStore('h');
			r.onerror = () => n(r.error);
			r.onsuccess = () => {
				try {
					const q = f(r.result.transaction('h', m).objectStore('h'));
					q.onsuccess = () => y(q.result);
					q.onerror = () => n(q.error);
				} catch (e) {
					n(e);
				}
			};
		});
	const dirty = () => S.ch > S.saved && S.samples.some(used);
	const svKey = () => JSON.stringify([S.sh, gerr, H?.name, perm, err]);
	function status() {
		let t;
		if (
			view === 'setup' &&
			!D.open &&
			$('sv').innerHTML &&
			svKey() !== svk &&
			!$('sv').contains(document.activeElement?.matches('input') ? document.activeElement : null)
		)
			saveUI();
		if (S.sh) t = gerr ? gerr : gbusy ? 'Syncing…' : S.sa >= S.ch ? 'Synced to Google' : 'Syncing soon';
		else
			t =
				H && !perm
					? 'Reconnect ' + H.name
					: busy
						? 'Saving…'
						: err
							? err
							: dirty()
								? H
									? 'Saving soon'
									: 'Saved on this device only'
								: S.saved
									? H
										? 'Saved in ' + H.name
										: 'Up to date'
									: 'Nothing to save yet';
		$('xls').textContent = t + '.';
		const bad = S.sh ? gerr : err || (H && !perm);
		document.querySelector('nav [data-v=setup]').classList.toggle('al', !!bad);
	}
	function queue() {
		clearTimeout(gt);
		if (S.sh) gt = setTimeout(sync, gerr ? 30000 : 8000);
		clearTimeout(qt);
		if (H && perm) qt = setTimeout(saveNow, err ? 10000 : 6000);
	}
	async function saveNow() {
		if (S.sh) sync();
		if (!H || !perm || (!dirty() && !err)) return;
		if (busy) {
			again = true;
			return;
		}
		clearTimeout(qt);
		busy = true;
		status();
		try {
			await excel();
			const f = await H.getFile();
			if (f.size && f.lastModified !== mod) {
				await load(await f.arrayBuffer());
				if (view !== 'count') go(view);
				else if (document.activeElement?.id?.startsWith('f-')) cells();
				else count();
			}
			const at = S.ch,
				buf = await book().xlsx.writeBuffer(),
				w = await H.createWritable();
			await w.write(buf);
			await w.close();
			mod = (await H.getFile()).lastModified;
			S.saved = at;
			err = '';
			persist();
		} catch (e) {
			console.warn(e);
			err = e.message === 'not-ours' ? 'That file is not a pebble workbook' : 'Close the file in Excel to save';
		}
		busy = false;
		status();
		if (again) {
			again = false;
			saveNow();
		} else if (err || dirty()) queue();
	}
	async function link(h) {
		H = h;
		perm = true;
		mod = 0;
		err = '';
		S.ch = Date.now();
		try {
			await idb('readwrite', (s) => s.put(h, 'x'));
		} catch {}
		await saveNow();
		if (!err) toast('Connected. Counts now save to ' + h.name + ' by themselves.');
		else toast(err);
	}
	/* ---------- Google Sheet: read, merge newest edit of each sample, write back only if something differs ---------- */
	const TABS = { Samples: 'P5000', Counts: 'N20000', Lithologies: 'J300', Sync: 'D2000' },
		art = !!window.claude?.use,
		HS = ['ID', 'Sample no.', 'Project', 'Date', 'Logged by', 'Total pebbles', ...SH, 'Remarks', 'Last edited'],
		HC = ['Sample ID', 'Sample no.', 'Lithology', ...SH, 'Total', 'Comments', 'Lithology ID'],
		HL = ['ID', 'Code', 'Lithology', 'Comment reminder', 'Hidden', 'Lab notes'];
	let gbusy = false,
		gerr = '',
		gt,
		gagain = false;
	const OLD = { 'Logged by': 'Done by', 'Comment reminder': 'Note to ask for' }; // earlier column names
	const grid = (v) => {
		const [h = [], ...o] = v || [];
		return o.filter((x) => x.some((y) => y !== '')).map((x) => (k) => x[h.indexOf(h.includes(k) ? k : OLD[k])] ?? '');
	};
	function sheets() {
		const ss = S.samples.filter(used),
			li = S.lith.filter((l) => l.name),
			by = (s, k) => Object.values(s.c).reduce((x, a) => x + a[k], 0);
		return {
			Counts: [
				HC,
				...ss.flatMap((s) =>
					S.lith
						.filter((l) => sum(s.c[l.id]) || s.n[l.id])
						.map((l) => [s.uid, s.no, l.name, ...(s.c[l.id] || [0, 0, 0, 0, 0]), sum(s.c[l.id]), s.n[l.id] || '', l.id]),
				),
			],
			Percent: [
				['Sample no.', 'Total', ...li.map((l) => l.name)],
				...ss.map((s) => {
					const t = total(s);
					return [s.no, t, ...li.map((l) => (t ? Math.round((sum(s.c[l.id]) / t) * 1e4) / 1e4 : 0))];
				}),
			],
			Lithologies: [HL, ...S.lith.map((l) => [l.id, l.code || '', l.name || '', l.ask || '', l.off ? 'yes' : '', l.tip || ''])],
			Sync: [
				['Kind', 'Key', 'Value'],
				['set', 'lithologies', String(S.lu)],
				['set', 'target', String(S.target)],
				['set', 'prefix', S.prefix || ''],
				['set', 'project', S.dp],
				['set', 'logged by', S.db],
				['set', 'notice', S.later ? 'later' : ''],
				...Object.entries(S.del).map(([k, v]) => ['deleted', k, String(v)]),
			],
			Samples: [
				HS,
				...ss.map((s) => [s.uid, s.no, s.project, s.date, s.by, total(s), ...SH.map((_, k) => by(s, k)), s.remarks, String(s.u)]),
			],
		};
	}
	const norm = (v) =>
		JSON.stringify(
			(v || [])
				.map((x) => {
					const y = x.map(String);
					while (y.length && y.at(-1) === '') y.pop();
					return JSON.stringify(y);
				})
				.filter((x) => x !== '[]')
				.sort(),
		);
	// Put a tab's columns in this tool's order, whatever order (or extra columns) the sheet has
	const HEAD = { Samples: HS, Counts: HC, Lithologies: HL, Sync: ['Kind', 'Key', 'Value'] };
	const tidyTab = (t, v) => {
		const h = (v?.[0] || []).map(String);
		return h.some(Boolean)
			? [
					HEAD[t],
					...v.slice(1).map((x) =>
						HEAD[t].map((k) => {
							const i = h.indexOf(h.includes(k) ? k : OLD[k]);
							return i < 0 ? '' : String(x[i] ?? '');
						}),
					),
				]
			: [];
	};
	const same2 = (a, b) => Object.keys(TABS).every((t) => norm(a[t]) === norm(b[t]));
	function absorb(R) {
		const before = JSON.stringify([S.samples, S.lith, S.target, S.prefix]),
			ch = S.ch,
			g = grid(R.Sync),
			get = (k) => g.find((x) => x('Kind') === 'set' && x('Key') === k)?.('Value');
		g.forEach((x) => {
			if (x('Kind') === 'deleted') S.del[x('Key')] = Math.max(S.del[x('Key')] || 0, +x('Value') || 0);
		});
		const lu = +get('lithologies') || 0;
		if (lu > S.lu) {
			const old = S.lith,
				rows = grid(R.Lithologies).map((x) => {
					const id = x('ID') || 'X' + uid();
					return {
						id,
						code: x('Code'),
						name: x('Lithology'),
						ask: x('Comment reminder'),
						off: x('Hidden') === 'yes',
						tip: x('Lab notes'),
						cut: LITH.find((l) => l.id === id)?.cut,
					};
				});
			if (rows.length)
				S.lith = [...rows, ...old.filter((l) => !rows.some((x) => x.id === l.id) && S.samples.some((s) => s.c[l.id] || s.n[l.id]))];
			S.lu = lu;
			S.target = +get('target') || 0;
			S.prefix = get('prefix') || '';
			S.dp = get('project') ?? S.dp;
			S.db = get('logged by') ?? S.db;
		}
		if (get('notice')) S.later = 1;
		ingest(grid(R.Samples), grid(R.Counts), null);
		S.samples = S.samples.filter((s) => !(S.del[s.uid] >= s.u));
		if (!S.samples.length) S.samples.push(blank());
		if (!S.samples.some((s) => s.uid === S.cur)) S.cur = S.samples[0].uid;
		const changed = before !== JSON.stringify([S.samples, S.lith, S.target, S.prefix]);
		S.ch = changed ? Date.now() : ch;
		return changed;
	}
	function redraw() {
		const a = document.activeElement?.id || '';
		if (D.open) return;
		if (view !== 'count') {
			if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) go(view);
			return;
		}
		if (a.startsWith('f-') || $('q').value) cells();
		else {
			count();
		}
	}
	/* two ways in: the claude.ai connector (inside Claude) or a small script on the sheet (own site or file) */
	const dig = (o, k, d = 0) => {
		if (o == null || typeof o !== 'object' || d > 5) return;
		if (o[k] !== undefined) return o[k];
		for (const v of Object.values(o)) {
			const x = dig(v, k, d + 1);
			if (x !== undefined) return x;
		}
	};
	let mc;
	async function tool(sv, t, i) {
		mc ||= await claude.use('mcp');
		if (!mc) {
			mc = null;
			throw Object.assign(Error('no-mcp'), { code: 'no_mcp' });
		}
		const x = await mc.callTool(sv, t, i);
		let p = x?.payload;
		if (p == null || typeof p === 'string') {
			const s = p ?? x?.content?.find((c) => c.text)?.text;
			try {
				p = JSON.parse(s);
			} catch {}
		}
		return p ?? x;
	}
	const GS = 'Google Sheets';
	const viaTool = {
		async read() {
			const id = S.sh.id,
				k = Object.keys(TABS),
				v = await Promise.all(k.map((t) => tool(GS, 'get_values', { spreadsheetId: id, range: `${t}!A1:${TABS[t]}` })));
			return Object.fromEntries(k.map((t, i) => [t, tidyTab(t, dig(v[i], 'values'))]));
		},
		async write(o, R) {
			for (const t of Object.keys(o)) {
				const w = Math.max(...o[t].map((x) => x.length), R[t] ? Math.max(0, ...R[t].map((x) => x.length)) : o[t][0].length + 3),
					n = Math.max(o[t].length, (R[t] || R.Samples).length);
				const all = Array.from({ length: n }, (_, i) =>
					Array.from({ length: w }, (_, j) => {
						const v = o[t][i]?.[j] ?? '';
						return typeof v === 'string' && v && !(t === 'Samples' && j === 3 && i) ? "'" + v : v;
					}),
				);
				for (let i = 0; i < n; i += 1500)
					await tool(GS, 'update_values', {
						spreadsheetId: S.sh.id,
						range: `${t}!A${i + 1}:${col(w)}${Math.min(n, i + 1500)}`,
						values: all.slice(i, i + 1500),
					});
			}
		},
		tabs(id, fresh) {
			const sz = { Samples: [5000, 16], Counts: [20000, 14], Percent: [5000, 80], Lithologies: [300, 10], Sync: [2000, 4] },
				fmt = (i, f, x, o = {}) => ({
					repeatCell: { range: { sheetId: i, ...o }, cell: { userEnteredFormat: x }, fields: 'userEnteredFormat.' + f },
				});
			return tool(GS, 'update_spreadsheet', {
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
					...[0, 1, 2, 3].map((i) =>
						fmt(7701 + i, 'textFormat.bold', { textFormat: { bold: true } }, { startRowIndex: 0, endRowIndex: 1 }),
					),
					fmt(7703, 'numberFormat', { numberFormat: { type: 'PERCENT', pattern: '0.0%' } }, { startRowIndex: 1, startColumnIndex: 2 }),
					...(fresh ? [{ deleteSheet: { sheetId: 0 } }] : []),
				],
			});
		},
	};
	/* The shared sheet script (raiwet.ca/projects): send only the records that changed, matched by their first column */
	const viaWeb = {
		async call(b) {
			const x = await fetch(S.sh.url, { method: 'POST', body: JSON.stringify({ key: S.sh.key, now: new Date().toISOString(), ...b }) });
			let j;
			try {
				j = await x.json();
			} catch {
				throw Object.assign(Error('not data'), { code: 'page' });
			}
			if (!j.ok) throw Object.assign(Error(j.error), { code: j.error });
			return j;
		},
		async read() {
			const { tables } = await this.call({ pull: Object.keys(TABS) });
			return Object.fromEntries(
				Object.keys(TABS).map((t) => [t, tables[t]?.headers.length ? tidyTab(t, [tables[t].headers, ...tables[t].rows]) : []]),
			);
		},
		async write(o, R) {
			const ops = [],
				fm = (t) =>
					o[t][0].map((k, i) =>
						k === 'Date' ? 'yyyy-mm-dd' : t === 'Percent' && i > 1 ? '0.0%' : [...SH, 'Total', 'Total pebbles'].includes(k) ? '0' : '@',
					);
			const by = (v) => {
				const m = new Map();
				(v || []).slice(1).forEach((x) => m.set(String(x[0]), [...(m.get(String(x[0])) || []), x.map(String)]));
				return m;
			};
			for (const t of ['Counts', 'Samples']) {
				const a = by(o[t]),
					b = by(R[t]),
					gone = [...b.keys()].filter((k) => !a.has(k)),
					key = (x) => JSON.stringify([...(x || [])].map((y) => JSON.stringify(y)).sort());
				if (gone.length) ops.push({ action: 'delete', table: t, id: o[t][0][0], ids: gone });
				const rows = o[t].slice(1).filter((x) => key(a.get(String(x[0]))) !== key(b.get(String(x[0]))));
				if (rows.length || !R[t].length) ops.push({ action: 'save', table: t, headers: o[t][0], formats: fm(t), rows });
			}
			for (const t of ['Lithologies', 'Sync'])
				if (norm(o[t]) !== norm(R[t])) ops.push({ action: 'replace', table: t, headers: o[t][0], formats: fm(t), rows: o[t].slice(1) });
			const now = new Set(o.Percent[0]),
				old = [
					...new Set(
						(R.Lithologies || [])
							.slice(1)
							.map((x) => x[2])
							.filter((n) => n && !now.has(n)),
					),
				],
				head = [...o.Percent[0], ...old]; // a renamed lithology's old column is emptied
			ops.push({
				action: 'replace',
				table: 'Percent',
				headers: head,
				formats: head.map((_, i) => (i > 1 ? '0.0%' : i ? '0' : '@')),
				rows: o.Percent.slice(1).map((x) => [...x, ...old.map(() => '')]),
			});
			return this.call({ ops });
		},
	};
	const why = (e) =>
		({
			no_mcp: 'Google is not available here',
			server_not_connected: 'Connect Google Sheets in Claude',
			key: 'The key is wrong',
			page: 'That address is not the script. Check it ends in /exec and access is Anyone',
		})[e.code] ||
		(!navigator.onLine || e instanceof TypeError
			? 'Offline, will sync later'
			: /denied|authz|consent|permission/i.test(e.code + e.message)
				? 'Google access was not allowed'
				: 'Sync failed, will retry');
	async function sync() {
		if (!S.sh) return;
		if (gbusy) {
			gagain = true;
			return;
		}
		clearTimeout(gt);
		gbusy = true;
		status();
		const T = S.sh.id ? viaTool : viaWeb,
			w = S.sh;
		try {
			const R = await T.read();
			if (S.sh !== w) return;
			const ch = absorb(R),
				at = S.ch,
				o = sheets();
			if (ch) redraw();
			if (!same2(o, R)) await T.write(o, R);
			S.sa = at;
			gerr = '';
			persist();
		} catch (e) {
			console.warn('sync', e);
			gerr = why(e);
		} finally {
			gbusy = false;
			status();
			if (gagain) {
				gagain = false;
				sync();
			} else if (gerr || S.ch > (S.sa || 0)) queue();
		}
	}
	async function joinSheet(sh, mk) {
		const old = S.sh;
		S.sh = sh;
		gerr = '';
		S.sa = 0;
		if (mk)
			try {
				await mk();
			} catch (e) {
				console.warn(e);
				S.sh = old;
				status();
				return toast(why(e));
			}
		await sync();
		if (gerr && sh.id && !mk && !/Offline|not allowed|Connect|available/.test(gerr)) {
			try {
				await viaTool.tabs(sh.id);
				gerr = '';
				await sync();
			} catch (e) {
				console.warn(e);
			}
		}
		if (gerr) {
			const m = gerr;
			S.sh = old || null;
			gerr = '';
			clearTimeout(gt);
			persist();
			status();
			return toast(m + '. The sheet was not connected.');
		}
		persist();
		status();
		toast('Connected. Every device that uses this sheet now shares the same samples.');
	}
	const seen = () => {
		if (S?.sh && !document.hidden && Date.now() - lastS > 4000) {
			lastS = Date.now();
			sync();
		}
	};
	let lastS = 0;
	document.addEventListener('visibilitychange', seen);
	addEventListener('online', seen);
	setInterval(seen, 60000);
	/* a connection link from the sheet's Connect tab: …/pebble-counter/#connect=<id>.<key> */
	const REL = '/projects/assets/js/2026-12-25-2/sheet-script.gs',
		GSURL = /^(localhost|raiwet\.ca)$/.test(location.hostname) ? REL : 'https://raiwet.ca' + REL;
	const linkOf = (t) => {
		const m = String(t).match(/#connect=([\w-]+)\.([\w-]+)\s*$/);
		return m && { url: `https://script.google.com/macros/s/${m[1]}/exec`, key: m[2] };
	};
	const isExec = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
	function fromLink() {
		const l = art ? null : linkOf(location.hash);
		if (!l) return;
		history.replaceState(null, '', location.pathname + location.search);
		if (S.sh?.url === l.url && S.sh.key === l.key) return toast('This device is already connected to that sheet.');
		const n = S.samples.filter(used).length;
		open(
			`<h2>Connect this device?</h2><p>It will share samples with the Google Sheet this link came from.${n ? ` The ${n} sample${n > 1 ? 's' : ''} already on this device will be added to it.` : ''} Only continue if it's your own link.</p><div class="row"><button class="b p" id="ly">Connect</button><button class="b" id="ln">Not now</button></div>`,
		);
		$('ln').onclick = shut;
		$('ly').onclick = () => {
			shut();
			toast('Connecting…');
			joinSheet(l);
		};
	}
	addEventListener('hashchange', fromLink);
	// ExcelJS is big, so it loads after the page: wait for it when it's needed
	const excel = () =>
		window.ExcelJS || document.readyState === 'complete'
			? Promise.resolve()
			: new Promise((r) => addEventListener('load', r, { once: true }));
	const fname = () => 'Pebble counts.xlsx';
	async function download() {
		await excel();
		if (!window.ExcelJS) return toast('The Excel part did not load. Go online and reopen the tool.');
		const at = S.ch,
			b = new Blob([await book().xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
		try {
			if (window.claude?.use) {
				const d = await claude.use('downloads');
				if (!d) return toast('Downloads are not available in this view. Use the HTML file instead.');
				await d.save({ filename: fname(), data: b });
			} else {
				const a = document.createElement('a');
				a.href = URL.createObjectURL(b);
				a.download = fname();
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
			}
			S.saved = at;
			persist();
			status();
			shut();
		} catch (e) {
			console.warn(e);
			toast('The Excel file was not saved.');
		}
	}
	$('file').onchange = async (e) => {
		const f = e.target.files[0];
		e.target.value = '';
		if (!f) return;
		try {
			const n = await load(await f.arrayBuffer());
			shut();
			go(view);
			status();
			toast(n + (n === 1 ? ' sample' : ' samples') + ' added from ' + f.name + '.');
		} catch (x) {
			console.warn(x);
			toast('That file is not a workbook made by this tool.');
		}
	};
	const sid = (t) => (t.match(/\/d\/([\w-]{25,})/) || t.match(/^\s*([\w-]{25,})\s*$/) || [])[1];
	let svk = '',
		way = 'l';
	function saveUI() {
		const def = document.querySelector('meta[name=pebble-sheet]')?.content,
			xl = !!window.ExcelJS || document.readyState !== 'complete';
		const H1 = `<div class="sec"><h3>Google Sheet</h3>${
			S.sh
				? `<p>Connected. Samples sync a few seconds after you pause, when you open the tool, and when you pull down to refresh.${gerr ? ` <b style="color:var(--red)">${esc(gerr)}.</b>` : ''}</p>${S.sh.id ? `<p><a style="color:inherit" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/${esc(S.sh.id)}/edit">Open the sheet</a></p>` : ''}<div class="row"><button class="b p" id="g-s">Sync now</button>${S.sh.url ? '<button class="b" id="g-k">Copy connection link</button>' : ''}<button class="b" id="g-x">Disconnect</button></div>`
				: art
					? `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="row">${def ? '<button class="b p" id="g-d">Connect my Pebble counts sheet</button>' : ''}</div><details><summary>Use a different sheet</summary><label>Google Sheet link<input id="g-l" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/…"></label><div class="row"><button class="b" id="g-j">Connect this sheet</button><button class="b" id="g-n">Create a new sheet</button></div></details>`
					: `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="sg" role="group" aria-label="How to connect"><button data-w2="l" aria-pressed="${way !== 'k'}">Connection link</button><button data-w2="k" aria-pressed="${way === 'k'}">Address and key</button></div>
      <div id="wl" ${way === 'k' ? 'hidden' : ''}><label>Connection link<input id="g-c" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://raiwet.ca/pebble-counter/#connect=…"></label><p class="dim">One link with the address and key already in it. It’s in the sheet’s Connect tab.</p><div class="row"><button class="b p" id="g-j">Connect</button></div></div>
      <div id="wk" ${way === 'k' ? '' : 'hidden'}><label>Script address<input id="g-u" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label><label style="margin-top:8px">Key<input id="g-y" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="dim">The same details as the link, entered separately.</p><div class="row"><button class="b p" id="g-w">Connect</button></div></div>
      <button class="mr" id="g-h">How to set up a sheet</button>`
		}</div>
  <div class="sec"><h3>Excel workbook</h3>${
		!xl
			? '<p>The Excel part did not load. Check your connection and reopen the tool.</p>'
			: `${H && perm ? `<p>Connected to <b>${esc(H.name)}</b>.${err ? ' <b style="color:var(--red)">' + esc(err) + '.</b>' : ''}</p>` : can ? '<p>Connect a workbook on this computer and every sample saves into it as you go.</p>' : '<p>Download every sample in one workbook, or add samples from an earlier one.</p>'}
  <div class="row">${can ? `${H && !perm ? `<button class="b p" id="x-r">Reconnect ${esc(H.name)}</button>` : ''}${H && perm ? '<button class="b" id="x-s">Save now</button>' : ''}<button class="b" id="x-n">Create new file</button><button class="b" id="x-e">Connect existing file</button>` : ''}<button class="b" id="x-d">Download Excel file</button><button class="b" id="x-o">Add samples from a file</button></div>`
	}</div>`;
		$('sv').innerHTML = H1;
		svk = svKey();
		const on = (i, f) => {
				if ($(i)) $(i).onclick = f;
			},
			copy = async (t, m) => {
				try {
					await navigator.clipboard.writeText(t);
					toast(m);
				} catch {
					toast('Copying was blocked. Select the text and copy it yourself.');
				}
			};
		const pick = async (f) => {
				try {
					const h = await f();
					shut();
					await link(h);
				} catch (e) {
					if (e.name !== 'AbortError') {
						console.warn(e);
						toast('Could not connect that file.');
					}
				}
			},
			types = [
				{ description: 'Excel workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } },
			];
		on('x-r', async () => {
			try {
				perm = (await H.requestPermission({ mode: 'readwrite' })) === 'granted';
			} catch {}
			status();
			if (perm) {
				S.ch = Date.now();
				err = '';
				saveNow();
			}
		});
		on('x-d', download);
		on('x-o', () => $('file').click());
		on('x-s', () => {
			S.ch = Date.now();
			shut();
			saveNow();
		});
		on('x-n', () => pick(() => showSaveFilePicker({ suggestedName: fname(), types })));
		on('x-e', () =>
			pick(async () => {
				const [h] = await showOpenFilePicker({ types });
				if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new DOMException('', 'AbortError');
				return h;
			}),
		);
		on('g-s', () => {
			shut();
			sync();
		});
		on('g-x', () => {
			S.sh = null;
			gerr = '';
			clearTimeout(gt);
			persist();
			status();
			shut();
			toast('Disconnected. Your samples are still on this device and in the sheet.');
		});
		on('g-k', () =>
			copy(
				'https://raiwet.ca/pebble-counter/#connect=' + S.sh.url.split('/').at(-2) + '.' + S.sh.key,
				'Link copied. Open it on your other device, or paste it into Setup there.',
			),
		);
		on('g-d', () => {
			shut();
			toast('Connecting…');
			joinSheet({ id: def });
		});
		on('g-n', () => {
			shut();
			toast('Creating the sheet…');
			const sh = { id: 'new' };
			joinSheet(sh, async () => {
				const id = dig(
					await tool('Google Drive', 'create_file', { title: 'Pebble counts', contentMimeType: 'application/vnd.google-apps.spreadsheet' }),
					'id',
				);
				if (!id) throw Error('no id');
				sh.id = id;
				await viaTool.tabs(id, true);
			});
		});
		if (art)
			on('g-j', () => {
				const id = sid($('g-l').value);
				if (!id) return toast('That is not a Google Sheet link.');
				shut();
				toast('Connecting…');
				joinSheet({ id });
			});
		document.querySelectorAll('[data-w2]').forEach(
			(b) =>
				(b.onclick = () => {
					way = b.dataset.w2;
					document.querySelectorAll('[data-w2]').forEach((x) => x.setAttribute('aria-pressed', x === b));
					$('wl').hidden = way === 'k';
					$('wk').hidden = way !== 'k';
				}),
		);
		on('g-h', () => guide('g-setup'));
		if (!art) {
			const go2 = (l) => {
				shut();
				toast('Connecting…');
				joinSheet(l);
			};
			on('g-j', () => {
				const l = linkOf($('g-c').value.trim());
				if (!l) return toast('That does not look like a connection link. It has #connect= in it.');
				go2(l);
			});
			on('g-w', () => {
				const url = $('g-u').value.trim(),
					key = $('g-y').value.trim();
				if (!isExec(url)) return toast('The address should start with https://script.google.com/macros/s/ and end in /exec.');
				if (!key) return toast('Enter the key too. It is in the sheet’s Connect tab.');
				go2({ url, key });
			});
		}
	}
	/* ---------- print: a page of its own for each view ---------- */
	const PH = (t, sub) =>
		`<div class="ph">${$('ico').outerHTML.replace(' id="ico"', '')}<h1>${t}</h1><div><b>${esc(sub)}</b>Printed ${today()}</div></div>`;
	const pct = (v, t) => (t ? Math.round((v / t) * 100) + '%' : '');
	function sheetOf(s) {
		const t = total(s),
			ht = heat(s),
			by = SH.map((_, k) => Object.values(s.c).reduce((x, a) => x + a[k], 0)),
			rows = S.lith.filter((l) => l.name && (!l.off || sum(s.c[l.id]))),
			mx = Math.max(1, ...rows.map((l) => sum(s.c[l.id])));
		return `<section class="ps"><table class="pt"><thead><tr class="hh"><td colspan="8">${PH('Pebble count', s.project || '')}<div class="pf"><div><span>Sample number</span><b>${esc(s.no || 'Not numbered')}</b></div><div><span>Date</span><b>${esc(s.date || '–')}</b></div><div><span>Logged by</span><b>${esc(s.by || '–')}</b></div><div><span>Pebbles</span><b>${t}</b></div></div></td></tr><tr><th>Lithology</th>${SH.map((x) => `<th class="n">${x}</th>`).join('')}<th class="t">Total</th><th class="p">Share</th></tr></thead><tbody>${rows
			.map((l) => {
				const a = s.c[l.id] || [],
					n = sum(a);
				return `<tr class="${n ? '' : 'z'}"><th>${esc(l.name)}</th>${SH.map((_, k) => `<td class="n ${a[k] ? 'on' : ''}" style="--h:${ht(a[k]) || '0%'}">${a[k] || ''}</td>`).join('')}<td class="t">${n || ''}</td><td class="p">${n ? `<i style="width:${(n / mx) * 130}pt"></i>${pct(n, t)}` : ''}</td></tr>`;
			})
			.join('')}</tbody>
  <tfoot><tr><th>Total</th>${by.map((v) => `<td class="n">${v || ''}</td>`).join('')}<td class="t">${t}</td><td class="p"></td></tr><tr><td>Share of pebbles</td>${by.map((v) => `<td class="n">${v ? pct(v, t) : ''}</td>`).join('')}<td class="t"></td><td class="p"></td></tr>${s.remarks ? `<tr class="rm2"><td colspan="8"><div class="pr2"><h3>Remarks</h3><p>${esc(s.remarks).replace(/\n/g, '<br>')}</p></div></td></tr>` : ''}</tfoot></table></section>`;
	}
	function listOf() {
		const a = S.samples.filter(used),
			n = a.reduce((x, s) => x + total(s), 0),
			pj = [...new Set(a.map((s) => s.project).filter(Boolean))];
		return `<section class="ps"><table class="psl"><thead><tr class="hh"><td colspan="5">${PH('Samples', pj.length === 1 ? pj[0] : '')}<p>${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles</p></td></tr><tr><th>Sample number</th><th>Date</th><th>Logged by</th><th class="r">Pebbles</th><th>Most common</th></tr></thead><tbody>${a
			.map((s) => {
				const t = total(s);
				return `<tr><th><b>${esc(s.no || 'Not numbered')}</b></th><td>${esc(s.date)}</td><td>${esc(s.by)}</td><td class="r">${t}${S.target ? ' / ' + S.target : ''}</td><td>${
					top(s)
						.slice(0, 3)
						.map(([l, v]) => esc(l.name) + ' ' + pct(v, t))
						.join(', ') || 'Not started'
				}</td></tr>`;
			})
			.join('')}</tbody></table></section>`;
	}
	function sumOf() {
		const v = $('sumv').cloneNode(true),
			c = v.querySelector('#cl');
		if (c) {
			const x = v.querySelector('#cmp'),
				h3 = c.closest('label').previousElementSibling;
			h3.textContent = (L(pickL)?.name || 'Lithology') + ' in each sample';
			c.closest('label').remove();
			x.previousElementSibling.classList.add('np');
		}
		v.querySelectorAll('p.dim').forEach((p) => /^Open a sample/.test(p.textContent) && p.remove());
		const pj = [
			...new Set(
				S.samples
					.filter(used)
					.map((s) => s.project)
					.filter(Boolean),
			),
		];
		return `<section class="ps"><table class="pw1"><thead><tr class="hh"><td>${PH('Summary', pj.length === 1 ? pj[0] : '')}</td></tr></thead><tbody><tr><td>${v.outerHTML}</td></tr></tbody></table></section>`;
	}
	let set = false;
	const fillPrint = (h) => {
			$('print').innerHTML = h;
		},
		doPrint = (h) => {
			fillPrint(h);
			set = true;
			window.print();
			setTimeout(() => (set = false), 1500);
		};
	addEventListener('beforeprint', () => {
		if (!set) fillPrint(view === 'samples' ? listOf() : view === 'summary' ? sumOf() : sheetOf(cur()));
	}); // the browser's own Print
	if (art) document.querySelectorAll('.site').forEach((b) => b.remove());
	else {
		$('ps').onclick = () => doPrint(listOf());
		$('pv').onclick = () => doPrint(sumOf());
		$('sdp').onclick = () =>
			doPrint(
				S.samples
					.filter((s) => sel.has(s.uid))
					.map(sheetOf)
					.join(''),
			);
		const ask = () => {
			const a = S.samples.filter((s) => total(s)),
				s = cur(),
				k = S.samples.filter((x) => sel.has(x.uid)),
				n = (x) => (x === 1 ? '1 page' : x + ' pages');
			open(
				`<h2>Print</h2><div class="po"><button class="b p" id="p1">This sample<small>${esc(s.no || 'No sample number')}, 1 page</small></button>${k.length > 1 ? `<button class="b" id="p4">The ${k.length} samples you picked<small>${n(k.length)}, one for each</small></button>` : ''}<button class="b" id="p2" ${a.length ? '' : 'disabled'}>All samples<small>${a.length ? `${n(a.length)}, one for each sample with pebbles counted` : 'No samples have pebbles counted yet'}</small></button></div><div class="row"><button class="b" id="p3">Cancel</button></div>`,
			);
			const go2 = (x) => () => {
				shut();
				doPrint(x.map(sheetOf).join(''));
			};
			$('p1').onclick = go2([s]);
			$('p2').onclick = go2(a);
			$('p3').onclick = shut;
			if ($('p4')) $('p4').onclick = go2(k);
		};
		$('pr').onclick = ask;
		addEventListener('keydown', (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && view === 'count' && !D.open) {
				e.preventDefault();
				ask();
			}
		});
	}
	/* ---------- guide ---------- */
	const GD = () => [
		[
			'count',
			'Counting',
			`<ul class="hl"><li>Find the cell where the lithology and the shape meet. <b>On a phone,</b> each tap adds one pebble. <b>With a mouse,</b> a click selects the cell and a double-click adds one.</li><li>Made a mistake? Use Undo, or choose −1 and do the same again. Choose +1 to keep counting.</li><li>Tap a lithology’s name for its description and to add a comment. Red text under a name means a note is still needed.</li><li>Tap the word under “Lithology” to sort the rows.</li></ul>`,
		],
		['shape', 'Shapes', `<ul class="hl">${SH.map((x, i) => `<li><b>${x}</b> ${SN[i].toLowerCase()}</li>`).join('')}</ul>`],
		[
			'move',
			'Moving between samples',
			`<ul class="hl"><li><b>On a computer:</b> pick a sample from the list on the left, or tap New.</li><li><b>On a phone:</b> use the arrows at the bottom, or tap the sample number between them to jump to any sample. On the last sample the right arrow becomes a plus, which starts a new one.</li></ul>`,
		],
		[
			'nos',
			'New samples',
			`<ul class="hl"><li>In Setup, enter the project and who’s logging, and every new sample starts with them. Leave one blank to copy it from the previous sample.</li><li>In Setup, set a prefix and new samples continue from it, such as TS-26-001, then TS-26-002.</li><li>Import list, in Setup, adds many at once from pasted text, a range or a file. On a computer you can drop the file anywhere on the page.</li></ul>`,
		],
		['sum', 'Summary', `<p>Totals across every sample, one lithology compared between samples, and which samples need attention.</p>`],
		[
			'save',
			'Where samples are saved',
			`<p>Counts are kept on this device as you tap. That copy can be lost if the browser’s data is cleared, so also use one of these, in Setup:</p><ul class="hl"><li><b>Google Sheet:</b> shares the same samples between your phone and laptop.</li><li><b>Excel workbook:</b> download a copy, or on a computer in Chrome or Edge, connect a workbook that saves as you count.</li></ul><p>If two devices change the same sample before syncing, the newest version is kept. Pull down from the top to refresh.</p>`,
		],
		...(art
			? []
			: [
					[
						'print',
						'Printing',
						`<ul class="hl"><li><b>Count:</b> asks what to print each time. <b>This sample</b> is one page. <b>All samples</b> is one page for each sample that has pebbles counted, in the order of the list. On a computer, pick several in the list on the left to print only those.</li><li><b>Samples and Summary:</b> print the list or the statistics.</li></ul><p>To save a PDF, choose Save as PDF in the print window.</p>`,
					],
				]),
		...(art
			? [
					[
						'g-setup',
						'Connecting your Google Sheet',
						`<p>Open Setup, then tap <b>Connect my Pebble counts sheet</b>. Do the same on each device. Inside Claude it uses your Google connection, so there’s no script or key.</p>`,
					],
				]
			: [
					[
						'g-what',
						'Link, address and key',
						`<p>To share samples, the tool needs two things from your Google Sheet:</p><ul class="hl"><li>The <b>script address</b> says where your sheet is. It starts with <code>https://script.google.com</code> and ends with <code>/exec</code>.</li><li>The <b>key</b> is the password that lets the tool in.</li></ul><p>A <b>connection link</b> is both of those in one link, so there’s only one thing to open or paste. Either way connects to the same sheet and works the same afterward. The link is easier. Use the address and key if a link won’t open or paste.</p><p>All three are in the sheet’s <b>Connect</b> tab once it’s set up. Keep them private: anyone with the link, or with the address and key, can read and change what’s in the sheet.</p>`,
					],
					[
						'g-setup',
						'Setting up your Google Sheet',
						`<p>Do this once, on a computer. It takes about five minutes. Your other devices then only need the connection link.</p><p>It’s the same script as the other tools at raiwet.ca, but give this one a sheet of its own.</p>
<ol class="hl"><li><b>Open the sheet.</b> Use an existing one for pebble counts, or make one at <a style="color:inherit" href="https://sheets.new" target="_blank" rel="noopener">sheets.new</a>. The tool adds its own tabs.</li>
<li><b>Open Apps Script.</b> Choose Extensions, then Apps Script. Name the project something like Pebble Counter sync.</li>
<li><b>Paste in the script.</b> Select everything in the editor, delete it, paste this in and save.<br><button class="b" id="g-cp" style="margin-top:6px" disabled>Copy script</button></li>
<li><b>Run setup.</b> Pick <b>setup</b> in the menu beside Run, then click Run. The first time, Google asks for permission:<ul><li>Click Review permissions and choose your account.</li><li>Google warns that it hasn’t verified the app, which is expected for your own script. Click Advanced, then Go to Pebble Counter sync.</li><li>Click Allow. A Connect tab appears in the sheet, with your key in it.</li></ul></li>
<li><b>Deploy it.</b> Click Deploy, then New deployment. Click the gear and choose Web app.<ul><li>Execute as: <b>Me</b>.</li><li>Who has access: <b>Anyone</b>. Your key keeps everyone else out. Some work accounts don’t offer Anyone, so use a personal Google account.</li><li>Click Deploy and copy the Web app URL, the one ending in <code>/exec</code>.</li></ul></li>
<li><b>Paste that address into the Connect tab,</b> in the yellow box. A connection link appears below it.</li>
<li><b>Open the link on each device,</b> or paste it into Setup here.</li></ol>
<h4>On an iPhone</h4><p>The Home Screen app keeps its own separate samples and settings. Open the app itself, go to Setup, and paste the link there. Opening it in Safari connects only Safari.</p>`,
					],
				]),
		[
			'home',
			'Adding it to your Home Screen',
			`<ul class="hl"><li><b>iPhone:</b> open raiwet.ca/pebble-counter in Safari, tap Share, then Add to Home Screen.</li><li><b>Android:</b> open it in Chrome, tap the menu, then Add to Home screen.</li></ul><p>It then works without a connection. On an iPhone, removing the app can erase the samples saved in it, so sync or download them first.</p>`,
		],
		[
			'keys',
			'Shortcuts',
			`<p>These are for a computer. Press ${kb('?')} at any time to see them, or use the keyboard button under Finish and go to next sample.</p>${keys()}`,
		],
		[
			'tips',
			'Tips',
			`<ul class="hl"><li><b>Sort the pebbles first.</b> Put each lithology in its own pile, type its code once, then press only the shape number for each pebble.</li><li><b>Use your own codes.</b> Change any lithology’s code in Setup to whatever you’ll remember.</li><li><b>Not sure what it is?</b> Tap the lithology’s name to see what it looks like and how to tell it from similar rocks.</li><li><b>Fill in Setup first.</b> Enter the project, who’s logging and a sample prefix, and each new sample starts with them.</li><li><b>Have a list of samples already?</b> Use Import list in Setup, so you never type a number.</li><li><b>Before you hand it in,</b> check Needs attention in Summary. It lists low counts, missing notes and duplicate numbers.</li><li><b>Looking for a trend?</b> Compare samples in Summary shows one lithology across every sample.</li><li><b>Keep a second copy.</b> Connect a Google Sheet, or download the Excel file at the end of each day.</li></ul>`,
		],
	];
	function guide(to) {
		const s = GD();
		open(
			`<div class="dh"><button id="gm" aria-label="Contents" aria-expanded="false" aria-controls="gt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><div><h2>Guide</h2></div><button id="hx" aria-label="Close">×</button></div><div class="gw"><div id="gt" role="navigation" aria-label="Contents">${s.map((x) => `<button data-g="${x[0]}">${x[1]}</button>`).join('')}</div><div class="db" tabindex="-1">${s.map((x) => `<h3 id="gd-${x[0]}">${x[1]}</h3>${PM(x[2])}`).join('')}</div></div>`,
			1,
		);
		D.classList.add('gu');
		const B = D.querySelector('.db'),
			T = $('gt'),
			tg = (o) => {
				o === undefined ? T.classList.toggle('o') : T.classList.toggle('o', o);
				$('gm').setAttribute('aria-expanded', T.classList.contains('o'));
			};
		let pin = '';
		const mark = (k) => T.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.g === k)),
			at = (k) => {
				pin = k;
				mark(k);
				B.scrollTop = $('gd-' + k).offsetTop - B.offsetTop - 14;
			};
		B.onscroll = () => {
			if (pin) return;
			let k = s[0][0];
			for (const x of s) if ($('gd-' + x[0]).getBoundingClientRect().top <= B.getBoundingClientRect().top + 40) k = x[0];
			mark(k);
		};
		for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown'])
			B.addEventListener(
				e,
				() => {
					pin = '';
					tg(false);
				},
				{ passive: true },
			);
		$('gm').onclick = () => tg();
		T.onclick = (e) => {
			const k = e.target.dataset.g;
			if (k) {
				tg(false);
				at(k);
			}
		};
		$('hx').onclick = shut;
		B.focus();
		to ? at(to) : mark(s[0][0]);
		if ($('g-cp'))
			fetch(GSURL)
				.then((x) => {
					if (!x.ok) throw 0;
					return x.text();
				})
				.then((t) => {
					const c = t.replace("const TOOL = '';", "const TOOL = 'pebble-counter';"),
						b = $('g-cp');
					if (b) {
						b.disabled = false;
						b.onclick = async () => {
							try {
								await navigator.clipboard.writeText(c);
								b.textContent = 'Copied';
							} catch {
								b.textContent = 'Copying was blocked';
							}
							setTimeout(() => (b.textContent = 'Copy script'), 3000);
						};
					}
				})
				.catch(() => {
					if ($('g-cp')) $('g-cp').textContent = 'Go online to copy the script';
				});
	}
	$('help').onclick = (e) => {
		e.stopPropagation();
		guide();
	};
	/* ---------- pull to refresh at the top, no bounce at the bottom ---------- */
	{
		const C = $('scr'),
			P = $('ptr');
		let y0 = null,
			x0,
			pd = 0,
			going = false;
		const setP = (v, t) => {
			P.style.height = v + 'px';
			if (t != null) P.textContent = t;
		};
		C.addEventListener(
			'touchstart',
			(e) => {
				y0 = null;
				P.classList.remove('a');
				if (e.touches.length > 1 || going) return;
				y0 = e.touches[0].clientY;
				x0 = e.touches[0].clientX;
				pd = C.scrollTop <= 0 && e.target.tagName !== 'TEXTAREA' ? 1 : 0;
			},
			{ passive: true },
		);
		C.addEventListener(
			'touchmove',
			(e) => {
				if (y0 == null || e.touches.length > 1) return;
				const dy = e.touches[0].clientY - y0,
					dx = e.touches[0].clientX - x0;
				if (Math.abs(dx) > Math.abs(dy)) return;
				if (dy < 0 && C.scrollTop + C.clientHeight >= C.scrollHeight - 1 && e.cancelable) e.preventDefault();
				if (pd && dy > 0 && C.scrollTop <= 0) {
					if (e.cancelable) e.preventDefault();
					pd = Math.min(80, dy * 0.45) + 1;
					setP(pd - 1, pd > 53 ? 'Release to refresh' : 'Pull to refresh');
				}
			},
			{ passive: false },
		);
		const end = async () => {
			if (y0 == null) return;
			y0 = null;
			P.classList.add('a');
			if (pd <= 53) {
				setP(0);
				return;
			}
			going = true;
			setP(44, 'Refreshing…');
			try {
				await refresh();
			} finally {
				setP(0);
				going = false;
			}
		};
		C.addEventListener('touchend', end);
		C.addEventListener('touchcancel', () => {
			y0 = null;
			setP(0);
		});
	}
	const site = !art && /^http/.test(location.protocol);
	const FILES = ['./', 'assets/js/app.js', 'assets/js/lithologies.js', 'assets/css/style.css'];
	let was = null;
	const code = () =>
		Promise.all(FILES.map((f) => fetch(f, { cache: 'no-cache' }).then((x) => (x.ok ? x.text() : Promise.reject())))).then((t) => t.join());
	if (site)
		addEventListener('load', () =>
			setTimeout(
				() =>
					code().then(
						(t) => (was = t),
						() => {},
					),
				1500,
			),
		);
	async function refresh() {
		const t0 = Date.now();
		if (S.sh) await sync();
		if (site && navigator.onLine)
			try {
				const t = await code();
				if (was && t !== was) {
					try {
						sessionStorage.setItem('pebble-view', view);
					} catch {}
					return location.reload();
				}
				was = t;
			} catch {}
		await new Promise((r) => setTimeout(r, Math.max(0, 400 - (Date.now() - t0))));
		go(view);
		status();
		toast(S.sh ? (gerr ? gerr + '.' : 'Synced with Google.') : 'Up to date.');
	}
	async function boot(d) {
		let a = read(),
			b = null;
		try {
			const t = await Promise.race([idb('readonly', (s) => s.get('s')), new Promise((r) => setTimeout(r, 1500))]);
			b = t ? JSON.parse(t) : null;
		} catch {}
		S = fix((b && (!a || (b.t || 0) > (a.t || 0)) ? b : a) || (d?.lith ? d : null) || fresh());
		place();
		setStep(1);
		go('count');
		status();
		seen();
		if (can)
			idb('readonly', (s) => s.get('x'))
				.then(async (h) => {
					if (!h) return;
					H = h;
					perm = (await h.queryPermission({ mode: 'readwrite' })) === 'granted';
					status();
					if (perm && dirty()) saveNow();
				})
				.catch(() => {});
		try {
			const v = sessionStorage.getItem('pebble-view');
			sessionStorage.removeItem('pebble-view');
			if (/^(samples|summary|setup)$/.test(v)) go(v);
		} catch {}
		const F = document.fonts;
		await Promise.race([
			F
				? Promise.all(
						['400 16px Barlow', '500 16px Barlow', '600 16px Barlow', '700 28px "Barlow Semi Condensed"'].map((f) => F.load(f)),
					).catch(() => {})
				: 0,
			new Promise((r) => setTimeout(r, 700)),
		]);
		document.documentElement.classList.add('ready');
		fromLink();
	}
	window.claude?.hot?.snapshot(() => S);
	window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
