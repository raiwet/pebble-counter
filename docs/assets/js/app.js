{
	// Counting, samples, saving to Excel and syncing with the Google Sheet
	const $ = (i) => document.getElementById(i),
		esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
	const SH = ['ANG', 'S-A', 'S-R', 'RND', 'W-R'],
		SN = ['Angular', 'Sub-angular', 'Sub-rounded', 'Rounded', 'Well rounded'];
	const KEY = 'pebble-counter-v1',
		uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
	const VERSION = '0.18'; // shown in Setup; CHANGELOG.md says what each one changed
	const today = () => {
		const d = new Date();
		return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
	};
	const PROJ = 'Recon Till Sampling Proj.';
	const blank = (o) => ({
		uid: uid(),
		no: '',
		project: S ? S.cp : PROJ,
		date: '',
		coll: '',
		by: S ? P().by : '',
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
	const NOP = 'No project',
		newP = (name, o) => ({ name, prefix: '', target: 100, by: '', size: '', archived: false, u: 1, ...o }); // u: last edited
	const fresh = () => {
		const s = blank();
		return {
			lith: structuredClone(LITH),
			samples: [s],
			cur: s.uid,
			del: {},
			saved: 0,
			ch: 0,
			lu: 0,
			sort: 'form',
			projects: [newP(PROJ)],
			cp: PROJ,
			sc: [PROJ],
			at: {},
		};
	};
	// Two rows on the paper form couldn't be read. Lists saved with them lose them, unless they were named or counted.
	const tidyL = (a, ss) => {
		if (!a.length) return a;
		a = a
			.filter((l) => l.name || l.code || (l.ask && l.id[0] === 'X') || ss.some((s) => s.c[l.id]?.some(Boolean) || s.n[l.id]))
			.map(({ cut, ...l }) => l);
		// lithologies added to the default list later go in after their neighbour, unless one of that name is already there
		if (!a.some((l) => l.id === 'L25')) {
			const w = a.find((l) => l.id === 'L24' && l.name === 'Weathered');
			if (w) w.name = 'Weathered/rotten';
		}
		a = a.filter(
			(l) =>
				!(l.id === 'L31' && l.name === 'Rusted' && l.code === 'RUS') &&
				!(l.id === 'L28' && l.name === 'Mafic volcanic' && !ss.some((s) => s.c[l.id]?.some(Boolean) || s.n[l.id])),
		); // first names for these; Oxidized takes Rusted's place and keeps its counts
		LITH.forEach((l, i) => {
			if (+l.id.slice(1) < 25 || a.some((x) => x.id === l.id || (x.name || '').trim().toLowerCase() === l.name.toLowerCase())) return;
			const k = a.findIndex((x) => x.id === LITH[i - 1].id);
			a.splice(k < 0 ? a.length : k + 1, 0, { ...l });
		});
		return a;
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
		s.lu ??= 0;
		s.at ||= {};
		if (!s.projects) {
			// from before there were projects: the old settings go to the default project, and every name in use becomes one
			const dp = s.dp ?? PROJ,
				low = (x) => x.toLowerCase();
			s.projects = [];
			s.samples.forEach((x) => {
				x.project = (x.project || '').trim() || dp || NOP;
			});
			for (const n of new Set([dp || NOP, ...s.samples.map((x) => x.project)]))
				if (!s.projects.some((q) => low(q.name) === low(n)))
					s.projects.push(
						newP(n, { target: s.target ?? 100, u: Date.now(), ...(n === dp ? { prefix: s.prefix || '', by: s.db || '' } : {}) }),
					);
			const c = s.samples.find((x) => x.uid === s.cur) || s.samples[0];
			s.cp = s.projects.find((q) => low(q.name) === low(c.project)).name;
			s.sc = [s.cp];
			s.samples.forEach((x) => (x.project = s.projects.find((q) => low(q.name) === low(x.project)).name));
			for (const k of ['dp', 'db', 'prefix', 'target']) delete s[k];
		}
		s.lith = tidyL(s.lith, s.samples);
		delete s.later;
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
	const hdl = matchMedia('(min-width:900px) and (pointer:fine)'),
		DM = matchMedia('(min-width:900px)'),
		RM = matchMedia('(min-width:1120px)'); // desktop: sample list on the left; then the breakdown on the right
	const cur = () => S.samples.find((s) => s.uid === S.cur) || S.samples[0];
	/* projects: S.cp takes new samples; S.sc is what is showing, a list of names or null for all that aren't archived */
	const PJ = (n) =>
		S.projects.find(
			(q) =>
				q.name.toLowerCase() ===
				String(n || '')
					.trim()
					.toLowerCase(),
		);
	const proj = (n) => {
			n = String(n || '').trim() || NOP;
			let q = PJ(n);
			if (!q) {
				q = newP(n);
				S.projects.push(q);
			}
			return q;
		},
		P = () => proj(S.cp),
		tg = (s) => (s.all && total(s)) || proj(s.project).target,
		isShort = (s) => total(s) > 0 && total(s) < tg(s);
	const setAll = (s, v) => {
		if (v) s.all = 1;
		else delete s.all;
		touch(s);
	};
	const az = () => [...S.projects].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
	const shown = () => az().filter((q) => (S.sc ? S.sc.includes(q.name) : !q.archived)),
		inScope = (s) => {
			const q = proj(s.project);
			return S.sc ? S.sc.includes(q.name) : !q.archived;
		};
	// S.f narrows everything in view: by lists names in lower case ('' is no name), k is which date to go by, from a to b. S.hid lists samples hidden by hand.
	const low = (s) => (s.by || '').trim().toLowerCase(),
		hidn = (s) => !!S.hid?.includes(s.uid),
		fits1 = (s) => {
			const f = S.f;
			if (!f) return true;
			if (f.by && !f.by.includes(low(s))) return false;
			const v = s[f.k] || '';
			return !(f.a || f.b) || (!!v && (!f.a || v >= f.a) && (!f.b || v <= f.b));
		};
	const allv = () => shown().flatMap((q) => ord(q.name)),
		fits = (s) => !used(s) || (!hidn(s) && (!S.f || (!!s.auto && !total(s)) || fits1(s)));
	const vis = () => (S.f || S.hid?.length ? allv().filter((s) => fits(s) || s.uid === S.cur) : allv()),
		got = () => allv().filter((s) => used(s) && fits(s)),
		nhid = () => (S.hid?.length ? allv().filter((s) => used(s) && hidn(s)).length : 0); // the sample that is open stays in the Count list
	const mend = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10),
		dtxt = (d) => new Date(d + '-01T00:00:00Z').toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
		btxt = (b) => (!b ? 'No name' : S.samples.find((s) => low(s) === b)?.by.trim() || b);
	const span2 = (a, b) =>
		a && b
			? a === b
				? a
				: a.endsWith('-01-01') && b === a.slice(0, 4) + '-12-31'
					? a.slice(0, 4)
					: a.endsWith('-01') && b === mend(a)
						? dtxt(a.slice(0, 7))
						: `${a} to ${b}`
			: a
				? 'from ' + a
				: b
					? 'up to ' + b
					: '';
	const ftxt = () => {
		const f = S.f;
		if (!f) return '';
		const n = (f.by || []).map(btxt),
			d = span2(f.a, f.b);
		return [n.length > 3 ? n.length + ' people' : n.join(', '), d && (f.k === 'coll' ? 'collected ' : 'logged ') + d]
			.filter(Boolean)
			.join(', ');
	};
	const htxt = (n) => `${n} sample${n === 1 ? '' : 's'} hidden`,
		frow = () => {
			const n = nhid();
			return (
				(S.f ? `<div class="frw"><span>Filtered: ${esc(ftxt())}</span><button class="b" data-cf="1">Clear filter</button></div>` : '') +
				(n
					? `<div class="frw hd2"><span>${htxt(n)}</span><button class="b ib" data-uh="1" aria-label="Show hidden samples" title="Show them again">${SHOWI}</button></div>`
					: '')
			);
		};
	const renew = () => {
		if (!fits(cur())) {
			const g = got()[0];
			if (g) S.cur = g.uid;
		}
		settle();
		sel = new Set([S.cur]);
		anc = S.cur;
		persist();
		go(view);
	};
	const which = () => (S.f ? 'All filtered samples' : nhid() ? 'All samples that aren’t hidden' : 'All samples');
	function setFilter(f) {
		S.f = f && (f.by || f.a || f.b) ? f : null;
		renew();
	}
	function hide(ids, on = true) {
		const was = S.hid || [];
		S.hid = on ? [...new Set([...was, ...ids])] : was.filter((u) => !ids.includes(u));
		if (!S.hid.length) delete S.hid;
		renew();
		if (on)
			toast(
				`${ids.length === 1 ? S.samples.find((s) => s.uid === ids[0])?.no || 'The sample' : ids.length + ' samples'} hidden. The counts are kept.`,
				'Undo',
				() => {
					S.hid = was;
					renew();
				},
			);
	}
	document.addEventListener('click', (e) => {
		if (e.target.closest?.('[data-cf]')) {
			if (D.open) shut();
			setFilter(null);
		} else if (e.target.closest?.('[data-uh]')) {
			if (D.open) shut();
			hide(
				allv()
					.filter(hidn)
					.map((s) => s.uid),
				false,
			);
		}
	});
	// q.sort is how a project's samples are listed, and q.order the order they were dragged into
	const SO = {
			added: 'Order added',
			no: 'Sample number, A to Z',
			za: 'Sample number, Z to A',
			cn: 'Date collected, newest first',
			co: 'Date collected, oldest first',
			new: 'Date logged, newest first',
			old: 'Date logged, oldest first',
			mine: 'My order',
		},
		CO = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
	const DK = { new: 'date', old: 'date', cn: 'coll', co: 'coll' },
		ord = (n) => {
			const a = inP(n),
				q = PJ(n),
				k = q?.sort;
			if (!k || k === 'added' || a.length < 2) return a;
			const end = (x, y, v) => (v(y) ? 1 : 0) - (v(x) ? 1 : 0),
				by =
					k === 'mine'
						? (
								(m) => (x, y) =>
									(m.get(x.uid) ?? 1e9) - (m.get(y.uid) ?? 1e9)
							)(new Map((q.order || []).map((u, i) => [u, i])))
						: DK[k]
							? (x, y) =>
									end(x, y, (s) => s[DK[k]]) || (k === 'new' || k === 'cn' ? -1 : 1) * (x[DK[k]] || '').localeCompare(y[DK[k]] || '')
							: (x, y) => end(x, y, (s) => s.no) || (k === 'za' ? -1 : 1) * CO.compare(x.no, y.no);
			return [...a].sort((x, y) => end(x, y, used) || by(x, y));
		};
	const inP = (n) => S.samples.filter((s) => s.project === n);
	const scopeName = () => {
		const q = shown();
		return S.sc === null ? 'All projects' : q.length === 1 ? q[0].name : q.length + ' projects';
	};
	function settle() {
		// names match a project, something in view is open, and no stray blank samples are left behind
		S.projects = S.projects.filter((q) => !(S.del['p:' + q.name.toLowerCase()] >= q.u) || inP(q.name).some(used));
		S.samples = S.samples.filter(
			(s) =>
				used(s) ||
				PJ(s.project) ||
				(s.uid === S.cur && (s.project = (S.projects.find((q) => !q.archived) || S.projects[0] || proj(PROJ)).name)),
		);
		S.samples.forEach((s) => (s.project = proj(s.project).name));
		const c = S.samples.find((s) => s.uid === S.cur);
		if (S.sc)
			S.sc = S.sc
				.map(PJ)
				.filter(Boolean)
				.map((q) => q.name);
		if (!PJ(S.cp)) S.cp = (PJ(c?.project) || PJ(S.sc?.[0]) || S.projects.find((q) => !q.archived) || S.projects[0] || proj(PROJ)).name;
		if (S.sc && !S.sc.length) S.sc = [S.cp];
		if (S.sc && !S.sc.includes(S.cp)) S.cp = S.sc[0];
		if (!S.sc && P().archived) S.cp = (shown()[0] || P()).name;
		if (S.f && (typeof S.f.by === 'string' || S.f.d !== undefined)) S.f = null;
		if (S.hid) {
			S.hid = S.hid.filter((u) => S.samples.some((s) => s.uid === u));
			if (!S.hid.length) delete S.hid;
		}
		let v = vis();
		if (!v.length && S.f) {
			S.f = null;
			v = vis();
		}
		if (!v.some((s) => s.uid === S.cur)) {
			if (v.length) S.cur = (v.find((s) => s.uid === S.at[S.cp]) || v.at(-1)).uid;
			else {
				const b = blank({ project: S.sc ? S.cp : shown()[0]?.name || S.cp });
				S.samples.push(b);
				S.cur = b.uid;
			}
		}
		S.samples = S.samples.filter((s) => used(s) || s.uid === S.cur);
	}
	function setScope(names, v = view) {
		ed = undefined;
		S.f = null;
		S.sc = names;
		if (names?.length === 1) S.cp = names[0];
		settle();
		sel = new Set([S.cur]);
		persist();
		setStep(1);
		lastL = null;
		if ($('q')) $('q').value = '';
		go(v);
		$('scr').scrollTop = 0;
	}
	const touchP = (q) => {
		q.u = Math.max(Date.now(), q.u + 1);
		S.ch = Date.now();
		persist();
		status();
		queue();
	};
	const sum = (a) => (a || []).reduce((x, y) => x + y, 0),
		total = (s) => Object.values(s.c).reduce((x, a) => x + sum(a), 0);
	const used = (s) => total(s) || s.no || s.remarks || Object.values(s.n).some(Boolean) || s.geo;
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
	/* coordinates, kept as they were typed: x is easting or longitude, y is northing or latitude, z is the UTM zone (blank for latitude and longitude), d the datum */
	const DATUM = ['NAD83', 'WGS84', 'NAD27'],
		gnum = (v) => {
			let t = String(v ?? '')
					.trim()
					.replace(/[\s,°]|m$/gi, ''),
				g = /[WS]$/i.test(t);
			t = t.replace(/[NSEW]$/i, '').replace('−', '-');
			return t && !isNaN(t) ? (g ? '-' + t.replace('-', '') : t) : null;
		};
	// 13, 13N and 13V are all zone 13 north. The letters C to M, and S, are the southern half.
	const gzone = (v) => {
		const m = String(v ?? '')
			.trim()
			.toUpperCase()
			.match(/(\d{1,2})\s*([A-Z]?)/);
		return m && +m[1] > 0 && +m[1] < 61 ? +m[1] + (/[C-MS]/.test(m[2]) ? 'S' : 'N') : '';
	};
	// Some exports put the zone in the datum column: 13V, NAD83 13V, WGS84 UTM Zone 13N
	const splitD = (v) => {
		const t = String(v ?? '').trim(),
			m =
				t.match(/^(?:(.*?)[\s,/]+)??(?:utm\s*)?(?:zone\s*)?(\d{1,2})\s*([C-HJ-NP-X])$/i) ||
				t.match(/^(?:(.*?)[\s,/]+)??(?:utm\s*)?zone\s*(\d{1,2})()$/i) ||
				t.match(/^()(\d{1,2})()$/);
		return m && gzone(m[2] + m[3]) ? [(m[1] || '').replace(/[\s,/]*\butm$/i, '').trim(), m[2] + m[3]] : [t, ''];
	};
	// latitude or longitude as decimal degrees, or degrees, minutes and seconds
	const gdeg = (v) => {
		const t = String(v ?? '')
				.trim()
				.replace('−', '-'),
			p = t.match(
				/^([NSEW])?\s*(-?\d{1,3})\s*[°ºd\s:]\s*(\d{1,2}(?:\.\d+)?)\s*(?:['′’m:\s]\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:["″”s]|'')?)?)?\s*([NSEW])?$/i,
			);
		if (!p || +p[3] >= 60 || +(p[4] || 0) >= 60) return gnum(v);
		const n = Math.abs(+p[2]) + p[3] / 60 + (p[4] || 0) / 3600;
		return (p[2][0] === '-' || /[SW]/i.test(p[1] || p[5] || '') ? '-' : '') + String(+n.toFixed(6));
	};
	function mkgeo(x, y, z, d) {
		const f = z === undefined ? gdeg : gnum,
			a = f(x),
			b = f(y);
		if (a === null || b === null) return null;
		d = String(d || '').trim() || 'NAD83';
		if (z !== undefined) {
			const k = gzone(z);
			return k && +a >= 1e5 && +a <= 9e5 && +b >= 0 && +b <= 1e7 ? { x: a, y: b, z: k, d } : null;
		}
		return Math.abs(b) <= 90 && Math.abs(a) <= 180 ? { x: a, y: b, z: '', d } : null;
	}
	const geotxt = (g) => (g ? (g.z ? `${g.x} E, ${g.y} N, zone ${g.z}, ${g.d}` : `${g.y}, ${g.x}, ${g.d}`) : '');
	const gsys = (g) => (g ? (g.z ? `${g.d} UTM ${g.z}` : `${g.d} latitude/longitude`) : ''),
		ungsys = (x, y, t) => {
			const m = String(t || '').match(/^(.*?)\s*(?:UTM\s*(\d+\s*[NS]?)|lat.*)$/i);
			return m ? mkgeo(x, y, m[2], m[1]) : undefined;
		};
	const lastGeo = (p, not, z) =>
		S.samples.filter((s) => s.geo && (!z || s.geo.z) && s !== not && s.project === p).sort((a, b) => b.u - a.u)[0]?.geo;
	function geoAsk() {
		const s = cur(),
			g = s.geo,
			b = g || lastGeo(s.project, s);
		let utm = b ? !!b.z : true;
		open(`<h2>Coordinates</h2><p class="dim">${esc(s.no || 'This sample')}. To add many at once, import a list in Setup.</p><div class="sg" role="group" aria-label="Kind of coordinates"><button data-gk="1">UTM</button><button data-gk="">Latitude, longitude</button></div>
  <div class="fg" id="gu"><label>Easting (m)<input id="gx" inputmode="decimal" autocomplete="off" value="${g?.z ? esc(g.x) : ''}"></label><label>Northing (m)<input id="gy" inputmode="decimal" autocomplete="off" value="${g?.z ? esc(g.y) : ''}"></label><label>Zone<input id="gz" autocomplete="off" placeholder="For example 13V" value="${esc(b?.z || lastGeo(s.project, s, 1)?.z || '')}"></label></div>
  <div class="fg" id="gl"><label>Latitude<input id="ga" autocomplete="off" placeholder="For example 55.1234" value="${g && !g.z ? esc(g.y) : ''}"></label><label>Longitude<input id="go" autocomplete="off" placeholder="For example -105.1234" value="${g && !g.z ? esc(g.x) : ''}"></label></div>
  <label style="margin-top:12px">Datum<select id="gd">${[...new Set([...DATUM, b?.d].filter(Boolean))].map((d) => `<option ${d === (b?.d || 'NAD83') ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label><p id="ge" role="status" style="color:var(--red);font-weight:600"></p>
  <div class="row"><button class="b p" id="gk">Save</button>${g ? '<button class="b" id="gr">Remove</button>' : ''}<button class="b" id="gc">Cancel</button></div>`);
		const kind = () => {
			$('gu').hidden = !utm;
			$('gl').hidden = utm;
			D.querySelectorAll('[data-gk]').forEach((x) => x.setAttribute('aria-pressed', !!x.dataset.gk === utm));
		};
		kind();
		D.querySelectorAll('[data-gk]').forEach(
			(x) =>
				(x.onclick = () => {
					utm = !!x.dataset.gk;
					$('ge').textContent = '';
					kind();
				}),
		);
		$('gc').onclick = shut;
		const put = (v) => {
			const was = s.geo;
			if (v) s.geo = v;
			else delete s.geo;
			touch(s);
			shut();
			bar2();
			toast(v ? 'Coordinates saved.' : 'Coordinates removed.', 'Undo', () => {
				if (was) s.geo = was;
				else delete s.geo;
				touch(s);
				bar2();
			});
		};
		if ($('gr')) $('gr').onclick = () => put(null);
		$('gk').onclick = () => {
			const v = utm
				? mkgeo($('gx').value, $('gy').value, $('gz').value, $('gd').value)
				: mkgeo($('go').value, $('ga').value, undefined, $('gd').value);
			if (v) return put(v);
			$('ge').textContent = utm
				? !gzone($('gz').value)
					? 'Enter a zone from 1 to 60.'
					: 'Check the numbers. An easting is usually 6 digits and a northing 7.'
				: 'Check the numbers. Latitude goes from -90 to 90 and longitude from -180 to 180. West is negative.';
		};
		if (matchMedia('(pointer:fine)').matches) $(utm ? 'gx' : 'ga').focus();
	}
	const touch = (s) => {
		s.u = Math.max(Date.now(), s.u + 1);
		S.ch = Date.now();
		persist();
		status();
		queue();
	};
	// a message about one field goes right under it, until the field is changed
	const ferr = (f, m) => {
		f.parentNode.querySelector('.fe')?.remove();
		const x = document.createElement('span');
		x.className = 'fe';
		x.setAttribute('role', 'alert');
		x.textContent = m;
		f.after(x);
		f.setAttribute('aria-invalid', true);
		f.focus();
		f.addEventListener(
			'input',
			() => {
				x.remove();
				f.removeAttribute('aria-invalid');
			},
			{ once: true },
		);
	};
	// shown in the top layer, so an open pop-up never covers or dims it
	let tt;
	const toast = (m, lab, fn) => {
		const T = $('toast');
		const x = document.createElement('span');
		x.textContent = m;
		T.replaceChildren(x);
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
		if (T.showPopover) {
			if (T.matches(':popover-open')) T.hidePopover();
			T.showPopover();
		}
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
		const T = tg(s);
		if (!un && !s.all && T && real > 0 && total(s) >= T && total(s) - real < T) toast(`Target of ${T} reached.`);
	}
	function undo() {
		const h = hist.pop();
		if (!h) return;
		const hs = S.samples.find((s) => s.uid === h[0]);
		if (hs && S.cur !== h[0]) {
			if (!inScope(hs)) setScope([hs.project]);
			S.cur = h[0];
			count();
		}
		if (cur().uid === h[0]) log(h[1], h[2], -h[3], true);
		cells();
	}
	const missing = (s) => S.lith.filter((l) => l.ask && sum(s.c[l.id]) && !s.n[l.id]);
	function count() {
		const s = cur();
		$('f-project').innerHTML = az()
			.filter((q) => !q.archived || q.name === s.project)
			.map((q) => `<option>${esc(q.name)}</option>`)
			.join('');
		for (const f of ['no', 'project', 'coll', 'date', 'by', 'remarks']) $('f-' + f).value = s[f] || '';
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
		const T = tg(s),
			B = $('next');
		B.disabled = !s.all && !t;
		B.setAttribute('aria-pressed', !!s.all);
		B.textContent = s.all ? '✓ Completed' : 'Mark as completed';
		$('tot').innerHTML = t + (T ? `<small> / ${T}</small>` : '');
		$('prog').firstElementChild.style.width = (T ? Math.min(100, (t / T) * 100) : 0) + '%';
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
			const v = vis(),
				i = v.indexOf(cur()) + (e.key === 'ArrowUp' ? -1 : 1);
			if (v[i]) {
				const g = $('grid').contains(e.target);
				show(v[i].uid);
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
	const KOR = ' <span class="kor">or</span> ';
	const keys = (v) => {
		const a = pm(step),
			b = pm(-step),
			pr = art ? [] : [[kb(MOD, 'P'), 'Print']];
		return [
			[
				'count',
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
				'count',
				'Mouse',
				[
					['Double-click', a + ' to a cell'],
					['Double right-click', b + ' to a cell'],
					['Drag a side line', 'Resize that side. Double-click resets it'],
					[kb('Shift') + ' click', b + ' to a cell'],
				],
			],
			[
				'count',
				'Moving around',
				[
					[kb('←', '↑', '↓', '→'), 'Move around the table'],
					[kb(MOD, '↑', ' ', MOD, '↓').replace('</kbd> <', '</kbd>' + KOR + '<'), 'Change sample'],
					[kb(MOD, 'Enter'), 'Mark as completed, or undo that'],
					[kb('Esc'), 'Leave the table, or clear the search'],
				],
			],
			[
				'count',
				'Sample list',
				[
					[kb('Shift') + KOR + kb(MOD) + ' click', 'Pick several samples'],
					[kb(MOD, 'A'), 'Pick them all'],
					[kb('Delete'), 'Delete the ones picked'],
				],
			],
			[
				'setup',
				v ? 'Lithology order' : 'Lithology order, in Setup',
				[
					['Drag a handle', 'Move that lithology, or all the picked ones'],
					[kb(MOD) + ' click', 'Pick several. They drop in the order you picked them'],
					[kb('Shift') + ' click', 'Pick everything in between'],
					[kb('↑') + KOR + kb('↓'), 'Move it with the keyboard, from its handle'],
					[kb('Space'), 'Pick it with the keyboard, from its handle'],
					[kb('Esc'), 'Let go of the picked ones, or cancel a drag'],
				],
			],
			[
				'samples',
				v ? 'Sample order' : 'Sample order, in Samples',
				[
					['Drag a handle', 'Move that sample, or all the picked ones'],
					[kb(MOD) + ' click', 'Pick several. They drop in the order you picked them'],
					[kb('Shift') + ' click', 'Pick everything in between'],
					[kb('↑') + KOR + kb('↓'), 'Move it with the keyboard, from its handle'],
					[kb('Space'), 'Pick it with the keyboard, from its handle'],
					[kb('Esc'), 'Let go of the picked ones, or cancel a drag'],
				],
			],
			[
				'',
				v ? 'On every tab' : 'Everywhere',
				[['Drop a file', 'Import samples from it'], ...pr, [kb('?'), 'Show shortcuts for the tab you’re on']],
			],
		]
			.filter((x) => !v || !x[0] || x[0] === v)
			.map(
				([, t, x]) =>
					`<div class="ks1"><h4>${t}</h4><dl class="kb">${x.map((y) => `<dt>${y[0]}</dt><dd>${y[1]}</dd>`).join('')}</dl></div>`,
			)
			.join('');
	};
	const VN = { count: 'Count', samples: 'Samples', summary: 'Summary', setup: 'Setup' };
	const shortcuts = () => {
		open(
			`<div class="dh"><div><h2>Shortcuts</h2><p class="dim" style="margin:0">${VN[view]}</p></div><button id="kx" aria-label="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="db kbs ${view === 'count' ? '' : 'one'}" tabindex="-1">${keys(view)}</div><div class="df"><button class="b" id="kg">See them all</button><button class="b p" id="kc">Done</button></div>`,
			1,
		);
		D.classList.toggle('wd', view === 'count');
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
	document.querySelectorAll('.ksb').forEach((b) => (b.onclick = shortcuts));
	$('step').onclick = (e) => e.target.dataset.s && setStep(+e.target.dataset.s);
	$('undo').onclick = undo;
	/* date: typed as yyyy-mm-dd, or picked from the calendar */
	const okDate = (v) =>
		/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
	const setDate = (k, v) => {
		const s = cur();
		if (s[k] !== v) {
			s[k] = v;
			touch(s);
			bar2();
		}
	};
	// a box that takes a typed date, or opens the calendar (a mouse) or the phone's own picker
	const dateBox = (x, get, set) => {
		const w = x.parentNode,
			p = w.querySelector('.fdp');
		x.oninput = (e) => {
			if (x.selectionStart === x.value.length && !/^delete/.test(e.inputType || '')) {
				const d = x.value.replace(/\D/g, '').slice(0, 8);
				x.value =
					d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
			}
			if (!x.value || okDate(x.value)) set(x.value);
		};
		x.onblur = () => {
			if (x.value && !okDate(x.value)) {
				toast('The date should look like 2026-07-12.');
				x.value = get();
			}
		};
		p.onclick = () => {
			p.value = get();
			try {
				p.showPicker();
			} catch {}
		};
		p.onchange = () => {
			if (p.value) {
				x.value = p.value;
				set(p.value);
			}
		};
		w.querySelector('.fcal').onclick = () => calendar(w, x, get, set);
	};
	$('f-project').onchange = (e) => {
		const s = cur(),
			was = s.project,
			v = e.target.value;
		s.project = v;
		touch(s);
		if (!inScope(s)) setScope([v]);
		else bar2();
		if (used(s))
			toast(`Moved to ${v}.`, 'Undo', () => {
				s.project = was;
				touch(s);
				if (!inScope(s)) setScope([was]);
				else go(view);
			});
	};
	for (const f of ['no', 'by', 'remarks'])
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
	const dup = (s) => s.no && S.samples.some((o) => o !== s && o.project === s.project && o.no.toLowerCase() === s.no.toLowerCase());

	/* calendar for a mouse and keyboard; phones use their own. There is one, and it moves to the box that opened it. */
	let calendar;
	{
		const C = document.createElement('span');
		C.id = 'cal';
		C.hidden = true;
		C.setAttribute('role', 'dialog');
		C.setAttribute('aria-label', 'Choose a date');
		let Fw, Fx, Fget, Fset;
		const FB = () => Fw.querySelector('.fcal'),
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
				FB().setAttribute('aria-expanded', false);
				if (f) FB().focus();
			},
			choose = (v) => {
				Fx.value = v;
				Fset(v);
				close(1);
			};
		const draw = () => {
			const m = at.slice(0, 7),
				f = Z(m + '-01'),
				s = add(m + '-01', -f.getUTCDay()),
				sel = Fget(),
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
		calendar = (w, x, get, set) => {
			if (!C.hidden) {
				const same = w === Fw && C.isConnected;
				close(same);
				if (same) return;
			}
			Fw = w;
			Fx = x;
			Fget = get;
			Fset = set;
			w.append(C);
			at = get() || today();
			C.hidden = false;
			FB().setAttribute('aria-expanded', true);
			draw();
		};
		for (const k of ['coll', 'date'])
			dateBox(
				$('f-' + k),
				() => cur()[k] || '',
				(v) => setDate(k, v),
			);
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
				if (e.key === 'Escape') {
					e.preventDefault();
					close(1);
				}
				return;
			}
			e.preventDefault();
			draw();
		};
		document.addEventListener('pointerdown', (e) => {
			if (!e.target.closest('#cal,.fcal')) close();
		});
	}
	/* ---------- moving between samples ---------- */
	const srRow = (s, before, many, on) => {
		const t = total(s),
			T = tg(s);
		return `${many && s.project !== before?.project ? `<div class="sph">${esc(s.project)}</div>` : ''}<button class="sr" data-u="${esc(s.uid)}" ${s.uid === S.cur ? 'aria-current="true"' : ''} tabindex="-1" aria-selected="${on}" title="${esc(s.no)}"><span><bdi dir="ltr">${esc(s.no || 'No sample number')}</bdi></span><span>${t}${T ? ' / ' + T : ''}</span>${T ? `<i style="--p:${Math.min(100, (t / T) * 100)}%"></i>` : ''}</button>`;
	};
	const countS = () => {
		const n = allv().filter(used).length;
		return S.f || nhid() ? `${got().length} of ${n}` : n || '';
	};
	// the button says just New when the whole label doesn't fit
	const tite = () => {
		const x = $('sdh'),
			n = $('sdn');
		x.classList.remove('tite');
		x.classList.toggle('tite', x.scrollWidth > x.clientWidth || n.scrollWidth > n.clientWidth);
	};
	new ResizeObserver(tite).observe($('side'));
	function side() {
		if (!DM.matches) return;
		const q = $('sdq').value.trim().toLowerCase(),
			all = vis(),
			many = shown().length > 1,
			a = all.filter((s) => s.no.toLowerCase().includes(q));
		$('sdn').textContent = countS();
		$('sdf').innerHTML = frow();
		sel = new Set(a.filter((s) => sel.has(s.uid)).map((s) => s.uid));
		if (sel.size < 2) sel = new Set([S.cur]);
		$('sdb').classList.toggle('on', sel.size > 1);
		if (sel.size > 1) $('sdb').firstElementChild.textContent = sel.size + ' selected';
		$('sdl').innerHTML =
			a.map((s, i) => srRow(s, a[i - 1], many, sel.has(s.uid))).join('') || '<p class="dim" style="padding:0 16px">No sample matches.</p>';
		$('sda').disabled = canNew();
		tite();
	}
	const canNew = () => inP(S.cp).some((s) => !used(s));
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
					if (S) bar2();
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
	$('sdel').onclick = () => remove([cur()]);
	function bar2() {
		$('sdel').disabled = !used(cur());
		side();
		const s = cur(),
			v = vis(),
			i = v.indexOf(s),
			n = v.length,
			end = i === n - 1;
		$('pjn').textContent = scopeName();
		$('pick').innerHTML =
			`<b><bdi dir="ltr">${esc(s.no || 'No sample number')}</bdi></b><span>${total(s)}${tg(s) ? ' / ' + tg(s) : ''} pebbles, ${S.f ? '' : 'sample '}${i + 1} of ${n}${S.f ? ', filtered' : nhid() ? ', some hidden' : ''}</span>`;
		$('prev').disabled = !i;
		const f = $('fwd');
		f.disabled = end && !used(s);
		f.innerHTML = ic(end ? 'M12 4v16M4 12h16' : 'M9 4l8 8-8 8');
		f.setAttribute('aria-label', end ? 'Start next sample' : 'Next sample');
		f.title = end ? 'Start next sample' : 'Next sample';
		$('mrt').textContent = [s.by, s.date || s.coll].filter(Boolean).join(', ') || 'Add';
		$('geo2').textContent = s.geo ? geotxt(s.geo) : 'Add coordinates';
		$('geo').classList.toggle('has', !!s.geo);
		$('geo').title = s.geo ? 'Coordinates: ' + geotxt(s.geo) : 'Add coordinates';
		$('geo').setAttribute('aria-label', $('geo').title);
		$('more').setAttribute('aria-expanded', $('meta').classList.contains('open'));
		fit();
	}
	function show(id) {
		S.cur = id;
		S.at[cur().project] = id;
		persist();
		setStep(1);
		lastL = null;
		$('q').value = '';
		count();
		document.querySelector('.sr[aria-current]')?.scrollIntoView({ block: 'nearest' });
		if (S.ch > (S.sa || 0) || (H && perm && dirty())) queue();
	}
	function move(d) {
		const v = vis(),
			i = v.indexOf(cur()) + d;
		if (i < 0) return;
		if (i < v.length) show(v[i].uid);
		else if (used(cur())) {
			check(start);
		}
	}
	$('prev').onclick = () => move(-1);
	$('fwd').onclick = () => move(1);
	$('geo').onclick = $('geo2').onclick = geoAsk;
	$('more').onclick = () => {
		$('meta').classList.toggle('open');
		bar2();
	};
	$('pick').onclick = () => {
		const V = vis(),
			many = shown().length > 1;
		open(
			`<div class="dh"><h2>Samples</h2><span class="dim">${countS()}</span><button class="b p" id="pn" ${canNew() ? 'disabled' : ''}>New sample</button><button id="px" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div id="pf">${frow()}<input id="pq" placeholder="Find a sample" aria-label="Find a sample" autocomplete="off" spellcheck="false"></div><div id="pl"></div>`,
			1,
		);
		D.classList.add('spk');
		const draw = () => {
			const q = $('pq').value.trim().toLowerCase();
			$('pl').innerHTML =
				V.filter((s) => s.no.toLowerCase().includes(q))
					.map((s, i, a) => srRow(s, a[i - 1], many, s.uid === S.cur))
					.join('') || '<p class="dim" style="padding:0 16px">No sample matches.</p>';
		};
		draw();
		$('pl').querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
		$('pq').oninput = draw;
		$('px').onclick = shut;
		$('pl').onclick = (e) => {
			const b = e.target.closest('.sr');
			if (b) {
				shut();
				show(b.dataset.u);
			}
		};
		$('pn').onclick = () => {
			shut();
			start();
		};
	};

	/* ---------- dialogs ---------- */
	const D = $('dlg'),
		open = (h, lg) => {
			D.innerHTML =
				h +
				(h.includes('class="dh"')
					? ''
					: '<button class="dx" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>');
			const X = D.querySelector('.dx');
			if (X)
				X.onclick = () => {
					const b = $('nok') || $('ez');
					b ? b.click() : leave();
				};
			D.onclick = D.onchange = null;
			D.className = lg ? 'lg' : '';
			const f = [...D.querySelectorAll('input,textarea,select')].filter((x) => !x.disabled);
			f.forEach((x) => (x.disabled = true));
			if (!D.open) D.showModal();
			f.forEach((x) => (x.disabled = false));
			if (matchMedia('(pointer:coarse)').matches) D.focus();
		},
		shut = () => {
			backTo = null;
			D.close();
		},
		leave = () => {
			const b = backTo;
			if (!b) return shut();
			backTo = null;
			b();
		};
	let backTo = null; // where closing a pop-up goes, if it was opened from another one
	D.addEventListener('close', () => {
		if (!D.open) backTo = null;
	});
	D.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && backTo && !e.defaultPrevented) {
			e.preventDefault();
			leave();
		}
	});
	D.addEventListener('cancel', (e) => {
		if (backTo) {
			e.preventDefault();
			leave();
		}
	});
	const GR = ['Fine grained', 'Medium grained', 'Coarse grained'];
	// Clicking outside a pop-up closes it. A comment or a project's details are kept, the same as Save or Done.
	{
		const out = (e) => {
			const b = D.getBoundingClientRect();
			return e.target === D && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom);
		};
		let dn = false;
		D.addEventListener('pointerdown', (e) => {
			dn = out(e);
		});
		D.addEventListener('click', (e) => {
			if (!dn || !out(e)) return;
			dn = false;
			const b = $('nok') || $('ez');
			b ? b.click() : shut();
			if ($('pjl')) shut();
		});
	}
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
			}</p></div><button id="nc" aria-label="Close without saving" title="Close without saving"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>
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
		const pre = P().prefix || '',
			pool = inP(S.cp);
		let no;
		if (pre) {
			const m = pool
				.map((s) => s.no.match(new RegExp('^' + RX(pre) + '(\\d+)$', 'i')))
				.filter(Boolean)
				.sort((a, b) => b[1] - a[1])[0];
			no = m ? inc(m[0]) : pre + '001';
		} else no = inc((cur().project === S.cp ? cur() : pool.filter((s) => s.no).at(-1))?.no || '');
		while (no && pool.some((s) => s.no.toLowerCase() === no.toLowerCase())) no = inc(no);
		return no;
	}
	function start() {
		const p = cur(),
			no = nextNo();
		if (S.f && !fits1({ by: P().by || p.by, date: today(), coll: '' })) {
			S.f = null;
			toast('Filter cleared, because the new sample doesn’t match it.');
		}
		const e = S.samples.find((s) => !used(s)),
			s = e || blank();
		Object.assign(s, { no, project: S.cp, by: P().by || p.by, auto: 1 });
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
	// A completed sample's own count is its full number. Nothing else moves: the arrows, the list and New go to another sample.
	const gaps = (s) => {
		const w = [];
		if (!s.no) w.push('No sample number');
		if (dup(s)) w.push('Another sample has the same number');
		if (!total(s)) w.push('No pebbles counted');
		missing(s).forEach((l) => w.push(`${l.name}: ${l.ask.toLowerCase()} not noted`));
		return w;
	};
	const finish = (s, then) => {
		const t = total(s);
		setAll(s, 1);
		then();
		toast(`${s.no || 'This sample'} is completed, with ${t} pebble${t === 1 ? '' : 's'}.`, 'Undo', () => {
			setAll(s, 0);
			if (!inScope(s)) setScope([s.project]);
			S.cur = s.uid;
			go('count');
		});
	};
	const check = (done) => {
		const s = cur(),
			t = total(s),
			T = tg(s),
			w = gaps(s);
		if (!w.length && !isShort(s)) return done();
		if (!w.length) {
			open(
				`<h2>Is that every pebble?</h2><p>${esc(s.no || 'This sample')} has ${t} of ${T}.</p><div class="row"><button class="b p" id="gy">Yes, mark as completed</button><button class="b" id="ga">No, finish it later</button></div>`,
			);
			$('gy').onclick = () => {
				shut();
				finish(s, done);
			};
			$('ga').onclick = () => {
				shut();
				done();
			};
			return;
		}
		if (isShort(s)) w.push(`${t} of ${T} pebbles counted`);
		open(
			`<h2>Before you move on</h2><ul>${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Continue anyway</button></div>`,
		);
		$('gb').onclick = shut;
		$('ga').onclick = () => {
			shut();
			done();
		};
	};
	$('next').onclick = () => {
		const s = cur();
		if (s.all) {
			setAll(s, 0);
			cells();
			return toast('No longer marked as completed.');
		}
		if (!total(s)) return;
		const w = gaps(s);
		if (!w.length) return finish(s, cells);
		open(
			`<h2>Before you mark it completed</h2><ul>${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Mark as completed anyway</button></div>`,
		);
		$('gb').onclick = shut;
		$('ga').onclick = () => {
			shut();
			finish(s, cells);
		};
	};

	/* ---------- samples and setup ---------- */
	const rowsOf = () => allv().filter((s) => used(s) && (fits(s) || (hidn(s) && fits1(s)))); // hidden ones stay here, fainter, and leave everything else
	const TRASH =
			'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4h5v3M6.500 7l.8 13h9.400l.8-13M10.300 11v5.500M13.700 11v5.500" stroke-linecap="round"/></svg>',
		HIDEI =
			'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M9.500 5.800A9 9 0 0 1 12 5.500c5 0 8 4 9 6.500a12 12 0 0 1-2.500 3.700M6.300 7.600A12 12 0 0 0 3 12c1 2.500 4 6.500 9 6.500a9 9 0 0 0 4-1M10 10.200a2.800 2.800 0 0 0 3.900 3.900" stroke-linecap="round"/></svg>',
		SHOWI =
			'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c1-2.500 4-6.500 9-6.500s8 4 9 6.500c-1 2.500-4 6.500-9 6.500S4 14.500 3 12zM12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z" stroke-linecap="round"/></svg>',
		ARCHI =
			'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 4.500h17V9h-17zM5 9v10.500h14V9M10 13h4" stroke-linecap="round"/></svg>',
		UNDOI =
			'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5L4 9.500 8.500 14M4.500 9.500H14a5 5 0 0 1 0 10h-3.500" stroke-linecap="round"/></svg>',
		XI = '<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/></svg>';
	function samples() {
		const every = allv().filter(used),
			a = rowsOf(),
			many = shown().length > 1,
			k = [...new Set(shown().map((q) => q.sort || 'added'))],
			k1 = k.length > 1 ? '' : k[0];
		const by = (n, up, dn, c = '') =>
				`<span class="${c}"><button data-st="${k1 === up ? dn : up}" title="${SO[k1 === up ? dn : up]}">${n}<i aria-hidden="true">${k1 === up ? '↑' : k1 === dn ? '↓' : ''}</i></button></span>`,
			hd = (n, c = '') => `<span class="${c}">${n}</span>`,
			tap = matchMedia('(pointer:coarse)').matches;
		$('slist').innerHTML = a.length
			? `<div class="smh"><span></span>${by('Sample', 'no', 'za')}${by('Collected', 'co', 'cn', 'to')}${by('Logged', 'old', 'new', 'to')}${hd('Pebbles', 'pn')}${hd('Most common', 'tp')}<span class="ac"></span></div>` +
				a
					.map((s) => {
						const t = total(s),
							w = [many ? s.project : '', s.by].filter(Boolean).join(', '),
							d = s.coll || s.date,
							h = hidn(s),
							nm = esc(s.no || 'this sample');
						return `<div class="sm ${h ? 'hdn' : ''}" data-u="${esc(s.uid)}" title="${tap ? '' : 'Double-click to open'}">${HDB(s.no || 'this sample')}<div><b class="sno" tabindex="0" role="link" aria-label="Open ${nm}">${esc(s.no || 'No number')}</b><div class="dim so">${esc(w)}${w && d ? '<span class="sd">,&nbsp;</span>' : ''}${d ? `<span class="sd">${esc(d)}</span>` : ''}</div>${dup(s) ? '<b class="du">Duplicate number</b>' : ''}</div><div class="to">${esc(s.coll)}</div><div class="to">${esc(s.date)}</div><div class="big n">${t}${isShort(s) ? `<small> / ${tg(s)}</small>` : ''}</div><div class="tp">${
							top(s)
								.slice(0, 3)
								.map(([l, v]) => esc(l.name) + ' ' + Math.round((v / t) * 100) + '%')
								.join(', ') || '<span class="dim">Not started</span>'
						}</div><div class="row ac"><button class="b ib" data-h="${esc(s.uid)}" aria-label="${h ? 'Show' : 'Hide'} ${nm}" title="${h ? 'Show again' : 'Hide from the lists'}">${h ? SHOWI : HIDEI}</button><button class="b ib" data-d="${esc(s.uid)}" aria-label="Delete ${nm}" title="Delete">${TRASH}</button></div></div>`;
					})
					.join('')
			: every.length
				? '<p>No samples match this filter.</p>'
				: `<p>Samples you count are listed here. To see a finished workbook first, load 15 made-up samples.</p><button class="b" data-ex="1">Load example samples</button>`;
		$('srow').hidden = every.length < 2 && !S.f;
		$('ssel').innerHTML =
			(k.length > 1 ? '<option value="">Different in each project</option>' : '') +
			Object.entries(SO)
				.map(([v, n]) => `<option value="${v}">${n}</option>`)
				.join('');
		$('ssel').value = k.length > 1 ? '' : k[0];
		$('fbt').classList.toggle('fon', !!S.f);
		$('fs').innerHTML = S.f
			? `<span>${esc(ftxt())}: ${a.length} of ${every.length}</span><button class="b" data-cf="1">Clear filter</button>`
			: '';
		smark();
	}
	const openS = (u) => {
		S.cur = u;
		persist();
		go('count');
		$('scr').scrollTop = 0;
	};
	$('slist').ondblclick = (e) => {
		const x = e.target.closest('.sm[data-u]');
		if (x && !e.target.closest('button')) openS(x.dataset.u);
	};
	$('slist').onkeydown = (e) => {
		if (e.key === 'Enter' && e.target.classList.contains('sno')) {
			e.preventDefault();
			openS(e.target.closest('.sm').dataset.u);
		}
	};
	/* the filter pop-up */
	$('fbt').onclick = () => {
		const every = allv().filter(used),
			pp = new Map(every.map((s) => [low(s), (s.by || '').trim()])),
			f = { k: every.some((s) => s.coll) ? 'coll' : 'date', ...S.f };
		for (const b of f.by || []) if (!pp.has(b)) pp.set(b, btxt(b));
		let by = new Set(f.by || []);
		const box = (id, t) =>
			`<div class="dt"><label for="${id}">${t}</label><span class="cutl"><input id="${id}" class="fdt" inputmode="numeric" maxlength="10" placeholder="yyyy-mm-dd" autocomplete="off"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10.500h16M8 3.500v4M16 3.500v4"/></svg><button type="button" class="fcal" aria-label="${t}: open calendar" aria-haspopup="dialog" aria-expanded="false"></button><input type="date" class="fdp" tabindex="-1" aria-label="${t}: pick a date"></span></div>`;
		open(`<h2>Filter samples</h2><div class="sg" role="group" aria-label="Which date"><button data-fk="coll">Date collected</button><button data-fk="date">Date logged</button></div><div class="fd3"><label>Month or year<select id="fq"></select></label>${box('fa', 'From')}${box('fb', 'To')}</div>
  <h3 class="fh3">Logged by</h3><div id="fpl">${[...pp]
		.sort((x, y) => (x[0] ? 0 : 1) - (y[0] ? 0 : 1) || CO.compare(x[1], y[1]))
		.map(
			([v, n]) =>
				`<label class="ck"><input type="checkbox" value="${esc(v)}" ${by.has(v) ? 'checked' : ''}><span>${esc(n || 'No name')}</span></label>`,
		)
		.join(
			'',
		)}</div><p class="dim">Tick nobody to include everyone.</p><p id="fn" role="status"></p><div class="row"><button class="b p" id="fok"></button>${S.f ? '<button class="b" data-cf="1">Clear filter</button>' : ''}</div>`);
		D.classList.add('fdlg');
		const quick = () => {
			const m = [...new Set(every.map((s) => (s[f.k] || '').slice(0, 7)).filter(Boolean))].sort().reverse(),
				y = [...new Set(m.map((x) => x.slice(0, 4)))],
				o = (v, n) => `<option value="${v}">${n}</option>`;
			$('fq').innerHTML =
				o('', 'Any date') +
				(m.length
					? `<optgroup label="Year">${y.map((v) => o(v, v)).join('')}</optgroup><optgroup label="Month">${m.map((v) => o(v, dtxt(v))).join('')}</optgroup>`
					: '') +
				'<option value="*" hidden>Custom dates</option>';
		};
		const upd = () => {
			D.querySelectorAll('[data-fk]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.fk === f.k));
			f.by = by.size ? [...by] : undefined;
			const q =
				!f.a && !f.b
					? ''
					: [...$('fq').options]
							.map((o) => o.value)
							.find(
								(v) =>
									v && v !== '*' && f.a === (v.length < 5 ? v + '-01-01' : v + '-01') && f.b === (v.length < 5 ? v + '-12-31' : mend(v)),
							);
			$('fq').value = q ?? '*';
			if ($('fa') !== document.activeElement) $('fa').value = f.a || '';
			if ($('fb') !== document.activeElement) $('fb').value = f.b || '';
			const was = S.f;
			S.f = f;
			const n = every.filter((s) => !hidn(s) && fits1(s)).length;
			S.f = was;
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
		D.querySelectorAll('[data-fk]').forEach(
			(b) =>
				(b.onclick = () => {
					f.k = b.dataset.fk;
					quick();
					upd();
				}),
		);
		dateBox(
			$('fa'),
			() => f.a || '',
			(v) => {
				f.a = v;
				upd();
			},
		);
		dateBox(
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
			f.b = v && (v.length < 5 ? v + '-12-31' : mend(v));
			upd();
		};
		$('fpl').onchange = (e) => {
			e.target.checked ? by.add(e.target.value) : by.delete(e.target.value);
			upd();
		};
		$('fok').onclick = () => {
			shut();
			setFilter({ ...f });
		};
	};
	$('ssel').onchange = (e) => setSort(e.target.value);
	function setSort(v) {
		if (!v) return;
		const seen = allv().filter(used);
		shown().forEach((q) => {
			if ((q.sort || 'added') === v) return;
			if (v === 'mine' && !q.order?.length) q.order = seen.filter((s) => s.project === q.name).map((s) => s.uid);
			q.sort = v;
			touchP(q);
		});
		samples();
		bar2();
	}
	$('slist').onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) {
			const x = e.target.closest('.sm[data-u]');
			if (x && matchMedia('(pointer:coarse)').matches) openS(x.dataset.u);
			return;
		}
		if (b.dataset.st) {
			const v = b.dataset.st;
			setSort(v);
			return $('slist')
				.querySelector(`[data-st=${{ no: 'za', za: 'no', old: 'new', new: 'old', co: 'cn', cn: 'co' }[v]}]`)
				?.focus();
		}
		if (b.classList.contains('hd')) return;
		if (b.dataset.ex) return example();
		if (b.dataset.h) {
			const u = b.dataset.h;
			hide([u], !hidn({ uid: u }));
			return $('slist').querySelector(`[data-h="${u}"]`)?.focus();
		}
		if (b.dataset.d) remove([S.samples.find((x) => x.uid === b.dataset.d)]);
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
				S.cur = c;
				settle();
				S.ch = Date.now();
				persist();
				status();
				queue();
				go(view);
			});
		};
	}
	function drop(a) {
		const v = vis(),
			at = v.indexOf(cur());
		if (a.includes(v[at])) {
			const n = [...v.slice(at + 1), ...v.slice(0, at).reverse()].find((s) => !a.includes(s));
			if (n) S.cur = n.uid;
		} // the next one down opens, or the one above
		S.samples = S.samples.filter((s) => !a.includes(s));
		a.forEach((s) => (S.del[s.uid] = Math.max(Date.now(), s.u + 1)));
		settle();
		hist = hist.filter((h) => S.samples.some((s) => s.uid === h[0]));
		S.ch = Date.now();
		persist();
		status();
		queue();
		banner();
	}
	$('add').onclick = start;
	const edP = (e) => PJ(e.target.closest('.pe').querySelector('#dp').defaultValue);
	const PF = {
		prefix(e) {
			const q = edP(e);
			q.prefix = e.target.value.trim();
			const s = cur();
			if (q.prefix && s.project === q.name && (!used(s) || (s.auto && !total(s)))) {
				s.no = '';
				s.no = nextNo();
				s.auto = 1;
				touch(s);
			}
			touchP(q);
		},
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
	/* What each column of an imported table means, by its heading */
	const COLS = [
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
	const isoDate = (v) =>
		v instanceof Date
			? v.toISOString().slice(0, 10)
			: /^\d{4}-\d\d-\d\d/.test(v)
				? String(v).slice(0, 10)
				: v && /\d/.test(v) && !isNaN(new Date(v))
					? new Date(new Date(v) + ' UTC').toISOString().slice(0, 10)
					: '';
	function importList(text = '', rows, from = '', into = S.cp) {
		let map = {},
			hd = false,
			cols = [];
		if (rows) {
			const n = Math.max(0, ...rows.map((x) => x.length)),
				H = (i) => String(rows[0][i] ?? '').trim();
			cols = [...Array(n).keys()].filter((i) => rows.some((x) => String(x[i] ?? '').trim()));
			for (const [k, , re] of COLS) {
				const fr = (i) => !Object.values(map).includes(i),
					own = { x: /^easting/i, y: /^northing/i }[k],
					i = (own && cols.find((i) => own.test(H(i)) && fr(i))) ?? cols.find((i) => re.test(H(i)) && fr(i));
				if (i != null) map[k] = i;
			}
			hd = Object.keys(map).length > 0;
			map.no ??= cols.find((i) => !Object.values(map).includes(i)) ?? cols[0] ?? 0;
		}
		const lg = lastGeo(into, null, 1),
			head = (i) => (hd && String(rows[0][i] ?? '').trim()) || 'Column ' + (i + 1);
		open(`<h2>Import samples</h2>${rows ? `<p class="dim">${from ? `From ${esc(from)}. ` : ''}Check that the columns were read correctly.</p>` : `<p class="dim">Paste a list, type a range such as TS-001 to TS-050, or choose an Excel, CSV or text file. A table can include coordinates, dates and more. A workbook exported from this tool brings its counts too.</p><div class="row"><button class="b" id="if">Choose file</button><button class="b" id="is">Download sample file</button></div>`}
  <label style="margin-top:10px">Add to project<select id="iq">${az()
		.filter((q) => !q.archived || q.name === into)
		.map((q) => `<option ${q.name === into ? 'selected' : ''}>${esc(q.name)}</option>`)
		.join('')}</select></label>${map.project != null ? '<p class="dim">Rows with a project of their own go there instead.</p>' : ''}
  ${
		rows
			? `<details style="margin-top:8px"><summary>Columns</summary><div class="fg">${COLS.map(([k, n]) => `<label>${n}<select data-m="${k}">${k === 'no' ? '' : '<option value="">None</option>'}${cols.map((i) => `<option value="${i}" ${map[k] === i ? 'selected' : ''}>${esc(head(i))}</option>`).join('')}</select></label>`).join('')}</div></details>
  <div id="iz" class="fg" style="margin-top:10px"><label id="izz">Zone, where the file doesn’t say<input id="iz1" autocomplete="off" placeholder="For example 13V" value="${esc(lg?.z || '')}"></label><label id="izd">Datum, where the file doesn’t say<select id="id1">${DATUM.map((d) => `<option ${d === (lg?.d || 'NAD83') ? 'selected' : ''}>${d}</option>`).join('')}</select></label></div><div class="scroll" id="pv0"></div>`
			: `<label style="margin-top:10px">Sample numbers<textarea id="it" rows="6" spellcheck="false" autocapitalize="off"></textarea></label>`
	}
  <label class="rb" id="ipl"><input id="ip" type="checkbox"><span></span></label>
  <p id="in" role="status" style="font-weight:600"></p><div class="row"><button class="b p" id="ia">Import</button>${rows ? '<button class="b" id="ib">Start over</button>' : ''}<button class="b" id="ix">Cancel</button></div>`);
		if (!rows) $('it').value = text;
		let hand = false;
		const Q = () => PJ($('iq').value),
			at = (x, k) => (map[k] == null ? '' : (x[map[k]] ?? ''));
		const free = () => {
			const c = cur();
			return !used(c) || (c.auto && !total(c) && !c.remarks && !c.geo && !Object.keys(c.n).length) ? c : null;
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
					: expand($('it').value).map((no) => ({ no })),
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
				east = 0;
			const both = [0, 0];
			S.samples.forEach((s) => {
				if (s !== spare && s.no) seen.set(key(s.project, s.no), s);
			});
			for (const v of raw) {
				let no = v.no;
				if ($('ip').checked && pre && !has(no)) no = pre + no;
				const x = v.x,
					p = (x && String(at(x, 'project')).trim()) || q.name,
					k = key(PJ(p)?.name || p, no);
				let geo = null;
				if (x) {
					const e = at(x, 'x'),
						n = at(x, 'y'),
						la = at(x, 'lat'),
						lo = at(x, 'lon'),
						[d, dz] = splitD(at(x, 'd')),
						u = String(e).trim() && String(n).trim(),
						l = String(la).trim() && String(lo).trim();
					// with both, latitude and longitude win unless they were rounded too far: 4 decimals is about 10 m
					if (u || l) {
						const z0 = gzone(at(x, 'z')) || gzone(dz),
							z = z0 || $('iz1').value,
							dd = d || $('id1').value,
							L = l && mkgeo(lo, la, undefined, dd),
							U = u && mkgeo(e, n, z, dd),
							fine = L && [L.x, L.y].every((q) => (q.split('.')[1] || '').length >= 4);
						geo = (fine || !U ? L : U) || null;
						if (!d) datum = true;
						if (u && !z0 && !fine) zone = true;
						if (u && l && geo) both[geo.z ? 1 : 0]++;
						if (geo && !geo.z && +geo.x > 0) east++;
						if (!geo) {
							if (u && !gzone(z)) noz++;
							else bad++;
						}
					}
				}
				if (seen.has(k)) {
					const s = seen.get(k);
					const cd = isoDate(at(x || [], 'coll')),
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
					coll: x ? isoDate(at(x, 'coll')) : '',
					date: x ? isoDate(at(x, 'date')) : '',
					by: x ? String(at(x, 'by')).trim() : '',
					remarks: x ? String(at(x, 'remarks')).trim() : '',
				});
			}
			return { o, up, dupe, bad, zone, datum, noz, spare, both, east };
		};
		const what = (u) => [u.some((x) => x[3]) && 'coordinates', u.some((x) => x[4]) && 'collected dates'].filter(Boolean).join(' and ');
		const upd = () => {
			const { o, up, dupe, bad, zone, datum, noz, both, east } = plan(),
				c = (n) => n + ' sample' + (n === 1 ? '' : 's'),
				t = [];
			if (rows) {
				$('iz').hidden = !zone && !datum;
				$('izz').hidden = !zone;
				$('izd').hidden = !datum;
				const g = o.some((v) => v.geo) || up.length;
				$('pv0').innerHTML =
					o.length || up.length
						? `<table class="pvw"><thead><tr><th>Sample</th>${g ? '<th>Coordinates</th>' : ''}</tr></thead><tbody>${[
								...o.map((v) => [v.no, v.geo]),
								...up.map(([s, y]) => [s.no, y]),
							]
								.slice(0, 4)
								.map(([n, y]) => `<tr><td>${esc(n)}</td>${g ? `<td>${esc(geotxt(y))}</td>` : ''}</tr>`)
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
			D.querySelectorAll('[data-m]').forEach(
				(x) =>
					(x.onchange = () => {
						if (x.value === '') delete map[x.dataset.m];
						else map[x.dataset.m] = +x.value;
						upd();
					}),
			);
			$('iz1').oninput = $('id1').onchange = upd;
			$('ib').onclick = () => importList('', undefined, '', $('iq').value);
		} else {
			$('it').oninput = () => {
				const v = $('it').value;
				if (v.includes('\t')) {
					const g = csv(v).filter((x) => x.some((y) => y.trim()));
					if (g.some((x) => x.length > 1)) return importList('', g, '', $('iq').value);
				}
				upd();
			};
			$('if').onclick = () => {
				impInto = $('iq').value;
				$('lf').click();
			};
			$('is').onclick = sampleFile;
		}
		$('iq').onchange = () => {
			hand = false;
			upd();
		};
		$('ip').onchange = () => {
			hand = true;
			upd();
		};
		$('ix').onclick = shut;
		$('ia').onclick = () => {
			const { o, up, spare } = plan(),
				t = Date.now(),
				was = up.map(([s]) => [s, s.geo, s.coll || '']),
				p = cur();
			const add = o.map(({ geo, ...v }) => {
				const q = proj(v.project);
				return blank({ ...v, project: q.name, by: v.by || q.by || (p.project === q.name ? p.by : ''), u: t, ...(geo ? { geo } : {}) });
			});
			up.forEach(([s, g, d]) => {
				if (g) s.geo = g;
				s.coll = d;
				s.u = Math.max(t, s.u + 1);
			});
			if (add.length) {
				if (spare) {
					if (used(spare)) S.del[spare.uid] = Math.max(t, spare.u + 1);
					S.samples = S.samples.filter((s) => s !== spare);
				}
				S.samples = [...S.samples.filter(used), ...add];
				if (spare) S.cur = add[0].uid;
			}
			S.ch = t;
			const to = [...add, ...up.map((x) => x[0])];
			shut();
			if (to.some(inScope)) {
				settle();
				persist();
				status();
				queue();
				go('samples');
			} else {
				status();
				queue();
				setScope([to[0].project], 'samples');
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
					drop(add.filter((s) => S.samples.includes(s) && !total(s)));
					go(view);
				},
			);
		};
	}
	let impInto;
	async function sampleFile() {
		await excel();
		if (!window.ExcelJS) return toast('The Excel part did not load. Go online and reopen the tool.');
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
			['Date collected', '2026-07-12', '', 'yyyy-mm-dd. When it was collected in the field.', 14],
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
		await give(wb, 'Pebble counter sample list.xlsx');
	}
	async function listFile(f) {
		const into = PJ(impInto)?.name || S.cp;
		impInto = '';
		try {
			if (/\.xls[xm]$/i.test(f.name)) {
				await excel();
				const buf = await f.arrayBuffer(),
					wb = new ExcelJS.Workbook();
				await wb.xlsx.load(buf);
				if (wb.getWorksheet('Samples') && wb.getWorksheet('Counts')) {
					const n = await bring(buf);
					shut();
					go('samples');
					status();
					queue();
					return toast(n ? `${n} sample${n === 1 ? '' : 's'} added from ${f.name}.` : `Nothing new in ${f.name}.`);
				}
				const w = wb.worksheets.find((w) => w.rowCount),
					o = [];
				w?.eachRow((x) => {
					const a = [];
					x.eachCell({ includeEmpty: true }, (c, i) => {
						const v = val(c);
						a[i - 1] = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
					});
					if (a.some((y) => String(y ?? '').trim())) o.push(a);
				});
				if (!o.length) return toast('That file is empty.');
				if (o.length === 1 && COLS.some((c) => c[2].test(o[0][0] || ''))) return toast('That file has headings but no samples yet.');
				return importList('', o, f.name, into);
			}
			if (/\.xls$/i.test(f.name)) return toast('Save that older .xls file as .xlsx or CSV first.');
			const t = (await f.text()).replace(/^\uFEFF/, ''),
				o = csv(t).filter((x) => x.some((y) => y.trim())),
				tb = o.length && (o.some((x) => x.length > 1) || /sample/i.test(o[0][0]));
			if (o.length) importList(tb ? '' : t, tb ? o : undefined, f.name, into);
			else toast('That file is empty.');
		} catch (e) {
			console.warn(e);
			toast('That file could not be read.');
		}
	}
	const safe = (n) =>
		n
			.replace(/[^\p{L}\p{N} ._-]+/gu, ' ')
			.replace(/\s+/g, ' ')
			.trim()
			.replace(/\.+$/, '');
	function exportAsk() {
		const w = az().filter((q) => inP(q.name).some(used)),
			of = (x) => ord(x.name).filter(used),
			vs = shown();
		if (!w.length) return toast('There are no samples to export yet.');
		let one = true;
		open(
			`<h2>Export to Excel</h2>${ticks(w, (q) => vs.includes(q) || w.length === 1)}${w.length > 1 ? '<button class="mr" id="ea"></button>' : ''}<div id="eo"><label class="rb"><input type="radio" name="em" value="1" checked>One file, with a Project column</label><label class="rb"><input type="radio" name="em" value="">A separate file for each project</label></div><p id="en" role="status" class="dim" style="overflow-wrap:anywhere"></p><div class="row"><button class="b p" id="ek">Export</button><button class="b" id="ex">Cancel</button></div>`,
		);
		const nm = (t) =>
			'Pebble counts - ' + (t.length === 1 ? safe(t[0].name) : t.length === w.length ? 'all projects' : t.length + ' projects') + '.xlsx';
		const upd = () => {
			const t = ticked();
			$('eo').hidden = t.length < 2;
			$('ek').disabled = !t.length;
			if ($('ea')) $('ea').textContent = t.length === w.length ? 'Untick all' : 'Tick all';
			$('en').textContent = !t.length
				? 'Tick at least one project.'
				: one || t.length < 2
					? 'Saves as ' + nm(t)
					: `Saves ${t.length} files, such as ${nm([t[0]])}. Your browser may ask to allow several downloads.`;
		};
		upd();
		D.querySelectorAll('[name=em]').forEach(
			(x) =>
				(x.onchange = () => {
					one = !!x.value;
					upd();
				}),
		);
		$('ckl').onchange = upd;
		if ($('ea'))
			$('ea').onclick = () => {
				const all = ticked().length < w.length;
				D.querySelectorAll('[data-k]').forEach((x) => (x.checked = all));
				upd();
			};
		$('ex').onclick = shut;
		$('ek').onclick = async () => {
			const t = ticked(),
				at = S.ch;
			shut();
			if (one || t.length < 2) await download(t.flatMap(of), nm(t));
			else
				for (const x of t) {
					await download(of(x), nm([x]));
					await new Promise((r) => setTimeout(r, 500));
				}
			if (t.length === w.length && S.ch === at && window.ExcelJS) {
				S.saved = at;
				persist();
				status();
			}
		};
	}
	$('imp').onclick = () => importList();
	$('x-d').onclick = exportAsk;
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
	const EXP = 'Example project';
	function example() {
		S.back = S.cp;
		delete S.exd;
		if (!PJ(EXP)) S.projects.push(newP(EXP, { u: Date.now() }));
		delete S.del['p:' + EXP.toLowerCase()];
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
			const s = blank({
				no: 'EXAMPLE-' + String(i + 1).padStart(2, '0'),
				project: EXP,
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
			S.samples.unshift(s);
		}
		S.ch = Date.now();
		persist();
		status();
		queue();
		setScope([EXP], 'samples');
		banner();
	}
	const exs = () => S.samples.filter((s) => /^EXAMPLE-\d/.test(s.no));
	function banner() {
		const ex = S.exd ? [] : exs(),
			b = $('ban');
		b.hidden = !ex.length;
		b.innerHTML = ex.length
			? '<div class="w row"><p>Example samples are for demonstration purposes.</p><button class="b" id="bx">Remove examples</button><button class="b" id="bz">Dismiss</button></div>'
			: '';
		if (ex.length)
			$('bz').onclick = () => {
				S.exd = 1;
				persist();
				banner();
			};
		if (ex.length)
			$('bx').onclick = () => {
				drop(exs());
				if (PJ(EXP) && !inP(EXP).some(used)) {
					S.projects = S.projects.filter((q) => q.name !== EXP);
					S.del['p:' + EXP.toLowerCase()] = Date.now();
					if (S.cp === EXP) S.cp = PJ(S.back)?.name || S.projects[0]?.name || PROJ;
					setScope([proj(S.cp).name]);
				} else go(view);
			};
	}
	let ed; // the project whose fields are open in Setup; undefined until you choose, null for none
	const cnt = (q) => {
		const a = inP(q.name).filter(used),
			n = a.reduce((x, s) => x + total(s), 0);
		return a.length ? `${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles` : 'No samples yet';
	};
	const isAct = (q) => shown().includes(q),
		isSole = (q) => S.sc?.length === 1 && S.sc[0] === q.name,
		pill = (q) => (isAct(q) ? ' <span class="act">Active</span>' : '');
	const PENC =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/></svg>';
	const fields = (q) =>
		`<div class="fg"><label>Project name<input id="dp" autocomplete="off" value="${esc(q.name)}"></label><label>Logged by<input id="db" autocomplete="off" value="${esc(q.by)}"></label><label>Sample prefix<input id="prefix" placeholder="For example TS-26-" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(q.prefix)}"></label><label>Pebbles per sample (target)<input id="target" type="number" min="0" inputmode="numeric" value="${q.target || ''}"></label><label>Pebble size counted<input id="psz" placeholder="For example 10 to 30 mm" autocomplete="off" value="${esc(q.size)}"></label></div><p class="dim wd">Leave Logged by blank to copy it from the previous sample. Pebble size matters when you compare projects.</p>`;
	function plist() {
		const E = ed === undefined ? (shown().length === 1 ? S.cp : null) : ed,
			on = (q) => shown().includes(q);
		const row = (q) => {
			const x = q.name === E;
			return `<div class="pe ${x ? 'ed' : ''}" data-pe="${esc(q.name)}"><div class="pr1" title="${matchMedia('(pointer:coarse)').matches ? '' : x ? 'Double-click to close' : 'Double-click to open'}"><div><b class="sno" tabindex="0" role="button" aria-expanded="${x}">${esc(q.name)}</b>${pill(q)}<span class="dim">${cnt(q)}</span></div>${x ? '<button class="wx" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>' : ''}</div>${x ? fields(q) : ''}</div>`;
		};
		const live = az().filter((q) => !q.archived),
			old = az().filter((q) => q.archived);
		$('plist').innerHTML =
			live.map(row).join('') +
			(old.length
				? `<details ${old.some((q) => q.name === E || on(q)) ? 'open' : ''}><summary>Archived (${old.length})</summary>${old.map(row).join('')}</details>`
				: '');
	}
	// double-click (or a tap, on a phone) opens a project's settings and closes them again
	const flipP = (e) => {
		const x = e.target.closest('.pe');
		if (!x || e.target.closest('input,select,textarea,label')) return;
		const n = x.dataset.pe;
		ed = x.classList.contains('ed') ? null : n;
		getSelection()?.removeAllRanges();
		plist();
		[...document.querySelectorAll('#plist .pe')]
			.find((y) => y.dataset.pe === n)
			?.querySelector('.sno')
			.focus({ preventScroll: true });
	};
	$('plist').ondblclick = (e) => {
		if (!e.target.closest('button')) flipP(e);
	};
	$('plist').onkeydown = (e) => {
		if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('sno')) {
			e.preventDefault();
			flipP(e);
		}
	};
	$('plist').onclick = (e) => {
		if (e.target.closest('.wx') || (matchMedia('(pointer:coarse)').matches && e.target.closest('.pr1'))) flipP(e);
	};
	$('ver').textContent = 'Version ' + VERSION;
	function setup() {
		plist();
		saveUI();
		llist();
	}
	const lrow = (l, i) => {
		const n = l || { id: 'X', code: '', name: '', ask: '' };
		return `<div class="ls ${l ? '' : 'gh'} ${n.off ? 'loff' : ''}" ${l ? `data-i="${i}"` : ''}>${HDB(n.name || n.code || 'this lithology')}<input data-f="code" value="${esc(n.code)}" placeholder="Code" aria-label="Code"><input data-f="name" value="${esc(n.name)}" aria-label="Lithology name" placeholder="${l ? 'Lithology name' : 'Add a lithology'}"><label class="as"><span>Comment reminder</span><input data-f="ask" value="${esc(n.ask)}" placeholder="Such as colour" aria-label="Comment reminder"></label><div class="row"><button class="b" data-a="up" aria-label="Move up">↑</button><button class="b" data-a="dn" aria-label="Move down">↓</button>${n.id[0] === 'X' && !S.samples.some((s) => (s.c[n.id] && sum(s.c[n.id])) || s.n[n.id]) ? '<button class="b ib" data-a="rm" aria-label="Remove" title="Remove">' + TRASH + '</button>' : `<button class="b ib" data-a="off" aria-label="${n.off ? 'Show' : 'Hide'} ${esc(n.name)}" title="${n.off ? 'Show again' : 'Hide from the grid'}">${n.off ? SHOWI : HIDEI}</button>`}</div></div>`;
	};
	function llist() {
		$('llist').innerHTML =
			'<div class="ls lsh"><span class="hd"></span><span>Code</span><span>Lithology</span><span>Comment reminder</span><span></span></div>' +
			S.lith.map(lrow).join('') +
			lrow();
		flag();
		lmark();
	}
	/* Handles: click, Ctrl-click and Shift-click pick rows, and dragging any picked one moves them all, in the order they were picked.
   o: view, row (selector), id (of a row), ids (all, in order), name (of one), many (word for several), move(gap, picked, say) */
	function handles(B, o) {
		let ls = [],
			la = '',
			ld = null;
		const line = document.createElement('div'),
			tag = document.createElement('div');
		line.className = 'lline';
		tag.className = 'ltag';
		const rows = () => [...B.querySelectorAll(o.row)],
			mark = () => {
				const all = o.ids();
				ls = ls.filter((x) => all.includes(x));
				rows().forEach((x) => {
					const n = ls.indexOf(o.id(x));
					x.classList.toggle('lsel', n >= 0);
					x.querySelector('.hd').setAttribute('aria-pressed', n >= 0);
					x.querySelector('.hd i').textContent = n >= 0 && ls.length > 1 ? n + 1 : '';
				});
			};
		const pick = (id, e) => {
			const ids = o.ids(),
				add = e.ctrlKey || e.metaKey || e.pointerType === 'touch';
			if (e.shiftKey && ids.includes(la)) {
				const a = ids.indexOf(la),
					b = ids.indexOf(id),
					g = ids.slice(Math.min(a, b), Math.max(a, b) + 1);
				ls = add ? [...ls, ...g.filter((x) => !ls.includes(x))] : g;
			} else {
				la = id;
				ls = add ? (ls.includes(id) ? ls.filter((x) => x !== id) : [...ls, id]) : [id];
			}
			mark();
		};
		const end = (drop) => {
			const d = ld;
			ld = null;
			if (!d) return;
			cancelAnimationFrame(d.f);
			line.remove();
			tag.remove();
			document.body.classList.remove('ldr');
			B.querySelectorAll('.mv').forEach((x) => x.classList.remove('mv'));
			if (drop && d.on) o.move(d.at, ls, true);
		};
		const aim = () => {
			const d = ld;
			if (!d?.on) return;
			const s = $('scr'),
				b = s.getBoundingClientRect(),
				up = b.top + 60 - d.y,
				dn = d.y - (b.bottom - 60);
			if (up > 0) s.scrollTop -= Math.min(12, up / 4);
			else if (dn > 0) s.scrollTop += Math.min(12, dn / 4);
			const rs = rows();
			d.at = rs.filter((x) => {
				const q = x.getBoundingClientRect();
				return d.y > q.top + q.height / 2;
			}).length;
			const q = (rs[d.at] || rs.at(-1)).getBoundingClientRect(),
				z = B.getBoundingClientRect();
			line.style.top = (rs[d.at] ? q.top : q.bottom) - z.top - 2 + 'px';
			tag.style.transform = `translate(${d.x + 16}px,${d.y + 10}px)`;
			d.f = requestAnimationFrame(aim);
		};
		B.addEventListener('pointerdown', (e) => {
			const x = e.target.closest(o.row);
			if (!x || e.button || !e.target.closest('.hd')) return;
			ld = { id: o.id(x), x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
			B.setPointerCapture?.(e.pointerId);
		});
		B.addEventListener('pointermove', (e) => {
			const d = ld;
			if (!d) return;
			d.x = e.clientX;
			d.y = e.clientY;
			if (d.on || Math.hypot(d.x - d.sx, d.y - d.sy) < 5) return;
			d.on = true;
			if (!ls.includes(d.id)) {
				ls = [d.id];
				la = d.id;
				mark();
			}
			rows().forEach((x) => x.classList.toggle('mv', ls.includes(o.id(x))));
			tag.textContent = ls.length > 1 ? ls.length + ' ' + o.many : o.name(d.id);
			document.body.append(tag);
			B.append(line);
			document.body.classList.add('ldr');
			aim();
		});
		B.addEventListener('pointerup', (e) => {
			const d = ld;
			if (!d) return;
			if (!d.on) pick(d.id, e);
			end(true);
		});
		B.addEventListener('pointercancel', () => end());
		addEventListener('keydown', (e) => {
			if (e.key !== 'Escape' || view !== o.view || D.open) return;
			if (ld) end();
			else if (ls.length) {
				ls = [];
				mark();
			}
		});
		// Ctrl or Shift works anywhere on a row; an ordinary click elsewhere lets go
		B.addEventListener('mousedown', (e) => {
			const x = e.target.closest(o.row);
			if (!x || e.target.closest('.hd') || e.button || !hdl.matches) return;
			if ((e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest('button') && e.target !== document.activeElement) {
				e.preventDefault();
				pick(o.id(x), e);
			}
		});
		addEventListener('mousedown', (e) => {
			if (ls.length && view === o.view && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.target.closest?.('.hd,#toast')) {
				ls = [];
				mark();
			}
		});
		B.addEventListener('keydown', (e) => {
			const x = e.target.closest('.hd')?.closest(o.row);
			if (!x) return;
			const id = o.id(x);
			if (e.key === ' ' || e.key === 'Enter') {
				e.preventDefault();
				pick(id, { ctrlKey: e.ctrlKey || e.metaKey || e.key === ' ', shiftKey: e.shiftKey });
			} else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
				e.preventDefault();
				if (!ls.includes(id)) {
					ls = [id];
					la = id;
				}
				const all = o.ids(),
					p = ls.map((y) => all.indexOf(y));
				o.move(e.key === 'ArrowUp' ? Math.max(0, Math.min(...p) - 1) : Math.min(all.length, Math.max(...p) + 2), ls, false);
				mark();
				rows()
					.find((y) => o.id(y) === id)
					?.querySelector('.hd')
					.focus();
			}
		});
		return mark;
	}
	const HDB = (n) =>
		`<button class="hd" aria-label="Move ${esc(n)}" title="Drag to move"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg><i></i></button>`;
	// ids with the picked ones moved into the gap at `at`, together and in the order picked
	const into = (ids, at, p) => {
		const r = ids.filter((x) => !p.includes(x));
		r.splice(ids.slice(0, at).filter((x) => !p.includes(x)).length, 0, ...p);
		return r;
	};
	const lmark = handles($('llist'), {
		view: 'setup',
		row: '.ls[data-i]',
		id: (x) => S.lith[x.dataset.i].id,
		ids: () => S.lith.map((l) => l.id),
		name: (id) => L(id).name || L(id).code || '1 lithology',
		many: 'lithologies',
		move(at, p, say) {
			const old = [...S.lith],
				now = into(
					old.map((l) => l.id),
					at,
					p,
				).map(L);
			if (now.every((l, i) => l === old[i])) return;
			const n = p.length === 1 ? this.name(p[0]) : p.length + ' lithologies';
			S.lith = now;
			lch();
			llist();
			if (say)
				toast(`Moved ${n}.`, 'Undo', () => {
					const now = S.lith;
					S.lith = [...old.filter((l) => now.includes(l)), ...now.filter((l) => !old.includes(l))];
					lch();
					go(view);
				});
		},
	});
	// samples stay in their own project: with several showing, each project keeps its part of the new order
	const smark = handles($('slist'), {
		view: 'samples',
		row: '.sm[data-u]',
		id: (x) => x.dataset.u,
		ids: () => rowsOf().map((s) => s.uid),
		name: (id) => S.samples.find((s) => s.uid === id)?.no || '1 sample',
		many: 'samples',
		move(at, p, say) {
			const ids = this.ids(),
				pr = Object.fromEntries(S.samples.map((s) => [s.uid, s.project])),
				part = into(ids, at, p),
				all = allv()
					.filter(used)
					.map((s) => s.uid),
				now = all.map((u) => (ids.includes(u) ? part.shift() : u)),
				was = [];
			for (const q of shown()) {
				const a = all.filter((u) => pr[u] === q.name),
					b = now.filter((u) => pr[u] === q.name);
				if (a.join() === b.join()) continue;
				was.push([q, q.sort, q.order]);
				q.sort = 'mine';
				q.order = b;
				touchP(q);
			}
			if (!was.length) return;
			samples();
			bar2();
			const n = p.length === 1 ? this.name(p[0]) : p.length + ' samples';
			if (say)
				toast(`Moved ${n}.`, 'Undo', () => {
					was.forEach(([q, s, o]) => {
						q.sort = s;
						q.order = o;
						touchP(q);
					});
					go(view);
				});
		},
	});
	let pickL = '';
	// projects side by side, as shares, with a warning when they may not be comparable
	function versus(q, ss, li, f, pc) {
		const d = q.map((x) => {
			const a = ss.filter((s) => s.project === x.name),
				n = a.reduce((y, s) => y + total(s), 0);
			return {
				x,
				a,
				n,
				l: Object.fromEntries(li.map((y) => [y.l.id, a.reduce((z, s) => z + sum(s.c[y.l.id]), 0)])),
				k: SH.map((_, k) => a.reduce((z, s) => z + Object.values(s.c).reduce((w, c) => w + c[k], 0), 0)),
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
		return `<h3>Compare projects</h3>${sizes.size > 1 ? `<p class="wn"><b>Different pebble sizes:</b> ${q.map((x) => esc(x.name) + ', ' + esc(x.size || 'not recorded')).join('; ')}. Lithology shares can change with size alone.</p>` : none.length ? `<p class="dim">Pebble size isn’t recorded for ${none.map((x) => esc(x.name)).join(', ')}. Add it in Setup, since shares can change with size alone.</p>` : ''}
  <div class="scroll"><table class="shp vs"><thead><tr><th>Share of pebbles</th>${d.map((y) => `<th>${esc(y.x.name)}<small>${y.a.length} sample${y.a.length === 1 ? '' : 's'}, ${y.n.toLocaleString('en-CA')} pebbles</small></th>`).join('')}</tr></thead><tbody>${li.map((y) => `<tr><th scope="row">${esc(y.l.name)}</th>${d.map((z) => cell(z.l[y.l.id], z.n, mx)).join('')}</tr>`).join('')}${SH.map((_, k) => `<tr class="${k ? '' : 'vb'}"><th scope="row">${SN[k]}</th>${d.map((z) => cell(z.k[k], z.n, ms)).join('')}</tr>`).join('')}</tbody></table></div>`;
	}
	/* where a sample is, as latitude and longitude on WGS84. UTM is worked back from its zone, and NAD27 is shifted with
   Canada's average values, which is good to about 20 m. NAD83 and WGS84 are within a metre or two, so they're treated alike. */
	function latlon(g) {
		if (!g) return null;
		const o27 = /27/.test(g.d),
			a = o27 ? 6378206.4 : 6378137,
			f = o27 ? 1 / 294.9786982 : 1 / 298.257222101,
			e2 = f * (2 - f),
			R = Math.PI / 180;
		let la, lo;
		if (g.z) {
			const k0 = 0.9996,
				x = (+g.x - 5e5) / k0,
				y = (+g.y - (/S/.test(g.z) ? 1e7 : 0)) / k0,
				ep = e2 / (1 - e2),
				e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)),
				m = y / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
			const p =
				m +
				((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * m) +
				((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * m) +
				((151 * e1 ** 3) / 96) * Math.sin(6 * m) +
				((1097 * e1 ** 4) / 512) * Math.sin(8 * m);
			const s = Math.sin(p),
				c = Math.cos(p),
				t = Math.tan(p) ** 2,
				C = ep * c * c,
				N = a / Math.sqrt(1 - e2 * s * s),
				M = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5,
				D = x / N;
			la =
				p -
				((N * Math.tan(p)) / M) *
					(D ** 2 / 2 -
						((5 + 3 * t + 10 * C - 4 * C * C - 9 * ep) * D ** 4) / 24 +
						((61 + 90 * t + 298 * C + 45 * t * t - 252 * ep - 3 * C * C) * D ** 6) / 720);
			lo =
				(parseInt(g.z) * 6 - 183) * R +
				(D - ((1 + 2 * t + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * t - 3 * C * C + 8 * ep + 24 * t * t) * D ** 5) / 120) / c;
		} else {
			la = g.y * R;
			lo = g.x * R;
		}
		if (o27) {
			const N = a / Math.sqrt(1 - e2 * Math.sin(la) ** 2),
				X = N * Math.cos(la) * Math.cos(lo) - 10,
				Y = N * Math.cos(la) * Math.sin(lo) + 158,
				Z = N * (1 - e2) * Math.sin(la) + 187,
				A = 6378137,
				E = 0.00669437999;
			const q = Math.hypot(X, Y);
			la = Math.atan2(Z, q * (1 - E));
			for (let i = 0; i < 5; i++) la = Math.atan2(Z + ((E * A) / Math.sqrt(1 - E * Math.sin(la) ** 2)) * Math.sin(la), q);
			lo = Math.atan2(Y, X);
		}
		la /= R;
		lo /= R;
		return isFinite(la) && isFinite(lo) ? [la, lo] : null;
	}

	/* ---------- map: a dot for each sample, by its share of one lithology ---------- */
	const BASES = {
		osm: {
			n: 'Street map',
			u: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
			o: {
				maxZoom: 19,
				referrerPolicy: 'strict-origin-when-cross-origin',
				attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
			},
		},
		topo: {
			n: 'Topographic map',
			wms: 1,
			u: 'https://maps.geogratis.gc.ca/wms/toporama_en',
			o: {
				layers: 'WMS-Toporama',
				format: 'image/png',
				version: '1.3.0',
				maxZoom: 18,
				tileSize: 512,
				attribution:
					'Toporama, <a href="https://open.canada.ca/en/open-government-licence-canada" target="_blank" rel="noopener">Natural Resources Canada</a>',
			},
		},
		grid: { n: 'Plain grid' },
	};
	const FEW = 30,
		MAP = { el: document.createElement('section'), m: null, base: '', seen: '' };
	let onPick = () => {};
	MAP.el.id = 'map';
	MAP.el.innerHTML =
		'<h3>Map</h3><div class="mh"><label>Lithology<select id="ml"></select></label><label>Background<select id="mb">' +
		Object.entries(BASES)
			.map(([k, v]) => `<option value="${k}">${v.n}</option>`)
			.join('') +
		'</select></label><button class="b" id="mf">Full screen</button></div><p class="mt"></p><div id="mc"></div><div class="lg"></div><p class="dim mn" role="status" hidden></p><p class="dim miss"></p>';
	const mq = (s) => MAP.el.querySelector(s),
		want = () => {
			try {
				const b = localStorage.getItem('pebble-map');
				return BASES[b] ? b : 'osm';
			} catch {
				return 'osm';
			}
		};
	// lines of latitude and longitude with their values, for when there's no background
	function gridLines() {
		const F = window.L,
			m = MAP.m,
			g = MAP.grid;
		g.clearLayers();
		if (MAP.base !== 'grid') return;
		const b = m.getBounds(),
			span = b.getNorth() - b.getSouth(),
			st = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001].find((x) => span / x >= 3) || 0.001,
			dp = Math.max(0, Math.ceil(-Math.log10(st))),
			ln = { color: '#8a8577', weight: 1, opacity: 0.5, interactive: false },
			lab = (p, t, a) =>
				F.marker(p, {
					interactive: false,
					keyboard: false,
					icon: F.divIcon({ className: 'gl', html: t, iconSize: [0, 0], iconAnchor: a }),
				}).addTo(g);
		for (let y = Math.ceil(b.getSouth() / st) * st; y < b.getNorth(); y += st) {
			F.polyline(
				[
					[y, b.getWest() - 5],
					[y, b.getEast() + 5],
				],
				ln,
			).addTo(g);
			lab([y, b.getWest()], Math.abs(y).toFixed(dp) + '° ' + (y < 0 ? 'S' : 'N'), [-6, 16]);
		}
		const sx = st * 2;
		for (let x = Math.ceil(b.getWest() / sx) * sx; x < b.getEast(); x += sx) {
			F.polyline(
				[
					[b.getSouth() - 5, x],
					[b.getNorth() + 5, x],
				],
				ln,
			).addTo(g);
			lab([b.getNorth(), x], Math.abs(x).toFixed(dp) + '° ' + (x < 0 ? 'W' : 'E'), [-4, -4]);
		}
	}
	// puts a background on. If it doesn't load, tries the street map, then the plain grid.
	function setBase(k, say = '') {
		const F = window.L,
			m = MAP.m;
		MAP.tiles?.remove();
		MAP.tiles = null;
		clearTimeout(MAP.wait);
		if (k !== 'grid' && !navigator.onLine) {
			k = 'grid';
			say = 'There’s no internet connection, so this is a plain grid. The map comes back when you’re online.';
		}
		MAP.base = k;
		mq('#mc').classList.toggle('gridm', k === 'grid');
		const n = mq('.mn');
		n.hidden = !say;
		n.textContent = say;
		gridLines();
		if (k === 'grid') return;
		const B = BASES[k],
			t = (MAP.tiles = B.wms ? F.tileLayer.wms(B.u, B.o) : F.tileLayer(B.u, B.o));
		let ok = 0,
			bad = 0;
		const fail = () => {
			if (ok || MAP.tiles !== t) return;
			k === 'osm'
				? setBase('grid', 'The street map isn’t loading, so this is a plain grid.')
				: setBase('osm', 'The topographic map isn’t loading, so this is the street map.');
		};
		t.on('tileload', () => {
			ok++;
			clearTimeout(MAP.wait);
		});
		t.on('tileerror', () => {
			if (++bad >= 4) fail();
		});
		MAP.wait = setTimeout(fail, 15000);
		t.addTo(m).bringToBack();
	}
	const dot = (p, few, mx) => {
		const R = p ? 5 + 19 * Math.sqrt(p / mx) : 4;
		return {
			radius: R,
			color: '#191a1c',
			weight: p ? 1.5 : 1.2,
			dashArray: few ? '3 3' : null,
			fillColor: p ? `hsl(${46 - (26 * p) / mx} 100% ${62 - (24 * p) / mx}%)` : '#fff',
			fillOpacity: p ? (few ? 0.45 : 0.88) : 0.75,
		};
	};
	function drawMap(ss, li) {
		const E = MAP.el,
			all = got(),
			at = ss.map((s) => [s, latlon(s.geo)]).filter((x) => x[1]),
			none = all.filter((s) => !latlon(s.geo)),
			F = window.L;
		MAP.args = [ss, li];
		const show = at.length > 0;
		for (const q of ['.mh', '.mt', '#mc', '.lg']) mq(q).hidden = !show;
		mq('.mn').hidden = mq('.mn').hidden || !show;
		mq('.miss').hidden = !none.length;
		mq('.miss').textContent = !show
			? `Samples with coordinates show here on a map. ${DM.matches ? 'Choose the pin on the Count page' : 'Open Details on the Count page'} to enter them, or import a list in Setup.`
			: `${none.length} sample${none.length === 1 ? ' has' : 's have'} no coordinates: ${none
					.slice(0, 12)
					.map((s) => s.no || 'no number')
					.join(', ')}${none.length > 12 ? ` and ${none.length - 12} more` : ''}.`;
		if (!show) return;
		if (!F) {
			mq('.mt').textContent = 'The map is loading…';
			if ((MAP.tries = (MAP.tries || 0) + 1) < 40)
				setTimeout(() => {
					if (view === 'summary' && MAP.args[0] === ss) drawMap(ss, li);
				}, 300);
			else mq('.mt').textContent = 'The map part did not load. Go online and reopen the tool.';
			return;
		}
		if (!li.some((x) => x.l.id === pickL)) pickL = li[0].l.id;
		mq('#ml').innerHTML = li
			.map((x) => `<option value="${esc(x.l.id)}" ${x.l.id === pickL ? 'selected' : ''}>${esc(x.l.name)}</option>`)
			.join('');
		if (!MAP.m) {
			const touch = matchMedia('(pointer:coarse)').matches,
				m = (MAP.m = F.map(mq('#mc'), { scrollWheelZoom: false, dragging: !touch, zoomSnap: 0.5, worldCopyJump: true }));
			MAP.touch = touch;
			mq('#mc').classList.toggle('nodrag', touch);
			m.attributionControl.setPrefix(false);
			F.control.scale({ imperial: false }).addTo(m);
			MAP.grid = F.layerGroup().addTo(m);
			MAP.dots = F.layerGroup().addTo(m);
			m.on('moveend', gridLines);
			m.on('click', () => m.scrollWheelZoom.enable());
			m.on('mouseout', () => {
				if (!E.classList.contains('fs')) m.scrollWheelZoom.disable();
			});
			m.setView([55, -105], 5);
			mq('#mb').value = want();
		}
		const m = MAP.m;
		m.invalidateSize(false);
		const sh = at
				.map(([s, p]) => {
					const t = total(s),
						n = sum(s.c[pickL]);
					return { s, p, t, n, v: (n / t) * 100 };
				})
				.sort((a, b) => b.v - a.v),
			mx = Math.max(...sh.map((x) => x.v), 1),
			f = (v) => (v < 10 && v % 1 ? v.toFixed(1) : Math.round(v)) + '%';
		const key = sh
			.map((x) => x.s.uid + x.p)
			.sort()
			.join();
		if (key !== MAP.seen) {
			MAP.seen = key;
			m.fitBounds(F.latLngBounds(sh.map((x) => x.p)), { padding: [42, 42], maxZoom: 12, animate: false });
		}
		if (!MAP.base) setBase(want());
		else gridLines();
		mq('.mt').textContent = `${L(pickL).name}, as a share of each sample’s pebbles`;
		MAP.dots.clearLayers();
		const many = shown().length > 1;
		for (const x of sh) {
			const c = F.circleMarker(x.p, dot(x.v, x.t < FEW, mx)).addTo(MAP.dots);
			c.bindTooltip(esc(x.s.no || 'No number') + ', ' + f(x.v), { direction: 'top', offset: [0, -c.options.radius] });
			c.bindPopup(
				() =>
					`<b>${esc(x.s.no || 'No number')}</b>${many ? `<br>${esc(x.s.project)}` : ''}<p>${esc(L(pickL).name)}: <b>${f(x.v)}</b> (${x.n} of ${x.t})</p><p class="dim">${top(
						x.s,
					)
						.slice(0, 3)
						.map(([l, v]) => esc(l.name) + ' ' + Math.round((v / x.t) * 100) + '%')
						.join(
							', ',
						)}</p><p class="dim">${x.p.map((v) => v.toFixed(5)).join(', ')}</p><button class="b" data-ms="${esc(x.s.uid)}">Open sample</button>`,
			);
		}
		const ic = (p, few) => {
			const o = dot(p, few, mx),
				z = Math.ceil(o.radius * 2 + 4);
			return `<svg width="${z}" height="${z}" aria-hidden="true"><circle cx="${z / 2}" cy="${z / 2}" r="${o.radius}" fill="${o.fillColor}" fill-opacity="${o.fillOpacity}" stroke="light-dark(#191a1c,#f0eee8)" stroke-width="${o.weight}" ${few ? 'stroke-dasharray="3 3"' : ''}/></svg>`;
		};
		const st = mx >= 20 ? [mx, mx / 2, mx / 8] : [mx, mx / 3];
		mq('.lg').innerHTML =
			st.map((v) => `<span>${ic(v)}${f(v)}</span>`).join('') +
			(sh.some((x) => !x.n) ? `<span>${ic(0)}None found</span>` : '') +
			(sh.some((x) => x.t < FEW) ? `<span>${ic(mx / 3, 1)}Fewer than ${FEW} pebbles, so less certain</span>` : '');
	}
	MAP.el.addEventListener('change', (e) => {
		if (e.target.id === 'ml') {
			pickL = e.target.value;
			onPick();
			drawMap(...MAP.args);
		} else if (e.target.id === 'mb') {
			try {
				localStorage.setItem('pebble-map', e.target.value);
			} catch {}
			setBase(e.target.value);
		}
	});
	const mfull = (on) => {
		const E = MAP.el;
		if (on) {
			MAP.hold = document.createElement('div');
			MAP.hold.style.height = E.offsetHeight + 'px';
			E.replaceWith(MAP.hold);
			document.body.append(E);
		} else MAP.hold.replaceWith(E);
		E.classList.toggle('fs', on);
		{
			const b = mq('#mf');
			b.innerHTML = on ? XI : 'Full screen';
			b.classList.toggle('ib', on);
			b.setAttribute('aria-label', on ? 'Close full screen' : 'Full screen');
		}
		const m = MAP.m;
		mq('#mc').classList.toggle('nodrag', !on && MAP.touch);
		if (MAP.touch) m.dragging[on ? 'enable' : 'disable']();
		m.scrollWheelZoom[on ? 'enable' : 'disable']();
		m.invalidateSize();
		mq('#mf').focus();
	};
	MAP.el.addEventListener('click', (e) => {
		if (e.target.closest?.('#mf')) return mfull(!MAP.el.classList.contains('fs'));
		const u = e.target.dataset?.ms;
		if (!u) return;
		if (MAP.el.classList.contains('fs')) mfull(false);
		MAP.m.closePopup();
		S.cur = u;
		persist();
		go('count');
	});
	addEventListener(
		'keydown',
		(e) => {
			if (e.key === 'Escape' && MAP.el.classList.contains('fs')) {
				e.stopPropagation();
				mfull(false);
			}
		},
		true,
	);
	addEventListener('online', () => {
		if (MAP.m && MAP.base === 'grid' && want() !== 'grid') setBase(want());
	});
	function summary() {
		const all = got(),
			many = shown().filter((q) => all.some((s) => s.project === q.name && total(s))),
			ss = all.filter(total),
			N = ss.reduce((x, s) => x + total(s), 0),
			V = $('sumv'),
			pc = (v, t) => (v / t) * 100,
			f = (x) => (x < 10 && x % 1 ? x.toFixed(1) : Math.round(x)) + '%';
		if (!N) {
			V.innerHTML =
				S.f || nhid()
					? frow() + '<p>None of the samples showing have pebbles counted.</p>'
					: '<p>Totals for all your samples appear here once you have counted some pebbles.</p>';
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
			else if (tg(s) && t < tg(s)) w.push(`${t} of ${tg(s)} pebbles`);
			missing(s).forEach((l) => w.push(l.name.toLowerCase() + ' note missing'));
			if (w.length) todo.push([s, w]);
		});
		V.innerHTML =
			frow() +
			`<div id="kf"><div><b>${ss.length}${all.length > ss.length ? `<small style="font-size:20px"> of ${all.length}</small>` : ''}</b>samples counted</div><div><b>${N.toLocaleString('en-CA')}</b>pebbles</div><div><b>${Math.round(N / ss.length)}</b>pebbles per sample, on average</div><div><b>${li.length}</b>lithologies found</div></div>
  <div id="mslot"></div>
  ${many.length > 1 ? versus(many, ss, li, f, pc) : ''}
  <div class="two"><div><h3>Lithology, all samples together</h3>${li.map((x) => bar(x.l.name, x.n, N, ss.length > 1 ? `In ${x.in} of ${ss.length} samples. Highest in ${esc(x.hi[0].no || 'unnumbered')}, ${f(x.hi[1])}` : '')).join('')}</div>
  <div><h3>Shape, all samples together</h3>${sh.map((v, k) => (v ? bar(SN[k], v, N) : '')).join('')}
  <h3>Compare samples</h3><label>Lithology<select id="cl">${li.map((x) => `<option value="${esc(x.l.id)}" ${x.l.id === pickL ? 'selected' : ''}>${esc(x.l.name)}</option>`).join('')}</select></label><p class="dim" style="margin:8px 0 4px">The longest bar is the highest share. Tap a sample to open it.</p><div id="cmp"></div></div></div>
  <h3>Shape by lithology</h3><p class="dim" style="margin-top:0">Share of each lithology’s pebbles. Small totals can swing a lot.</p><table id="shp" class="shp"><thead><tr><th>Lithology</th>${SH.map((x, k) => `<th title="${SN[k]}">${x}</th>`).join('')}<th>Total</th></tr></thead><tbody>${li.map((x) => `<tr><th scope="row">${esc(x.l.name)}</th>${x.sh.map((v) => `<td style="${v ? `background:color-mix(in srgb,var(--book) ${Math.round(14 + (v / x.n) * 61)}%,var(--bg))` : ''}">${v ? Math.round(pc(v, x.n)) + '%' : ''}</td>`).join('')}<td>${x.n}</td></tr>`).join('')}</tbody></table>
  ${todo.length ? `<h3>Needs attention</h3><p class="dim" style="margin-top:0">${matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Double-click'} a sample to open it. What needs fixing is highlighted for a few seconds.</p>${todo.map(([s, w]) => `<div class="fx" data-fx="${esc(s.uid)}"><span><b class="sno" tabindex="0" role="link">${esc(s.no || 'No number')}</b><br><span class="dim">${esc(w.join(', '))}</span></span></div>`).join('')}` : ''}`;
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
			drawMap(ss, li);
		};
		onPick = () => {
			$('cl').value = pickL;
			cmp();
		};
		$('mslot').replaceWith(MAP.el.classList.contains('fs') ? MAP.hold : MAP.el);
		drawMap(ss, li);
	}
	let at0;
	function attend() {
		const s = cur(),
			t = total(s),
			a = []; // colour whatever is wrong with this sample
		if (!s.no || dup(s)) a.push(...[$('f-no'), $('pick'), document.querySelector('.sr[aria-current]')].filter(Boolean));
		if (!t || (tg(s) && t < tg(s))) a.push($('tot'));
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
			return;
		}
		if (matchMedia('(pointer:coarse)').matches) fixS(e);
	};
	const fixS = (e) => {
		const x = e.target.closest('.fx');
		if (x) {
			openS(x.dataset.fx);
			attend();
		}
	};
	$('sumv').ondblclick = fixS;
	$('sumv').addEventListener('keydown', (e) => {
		if (e.key === 'Enter' && e.target.classList.contains('sno')) fixS(e);
	});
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
				const i = S.lith.findIndex((l) => l.id === newL),
					l = S.lith[i];
				newL = '';
				if (l && !l.name && !l.code && !l.ask) {
					S.lith.splice(i, 1);
					x.remove();
				}
				flag();
			});
	});
	// typing in the empty row makes it a lithology, and another empty one takes its place
	$('llist').addEventListener('input', (e) => {
		const x = e.target.closest('.gh');
		if (!x || !e.target.value.trim()) return;
		newL = 'X' + uid();
		S.lith.push({ id: newL, code: '', name: '', ask: '', off: false });
		x.dataset.i = S.lith.length - 1;
		x.classList.remove('gh');
		x.querySelector('[data-f=name]').placeholder = 'Lithology name';
		x.insertAdjacentHTML('afterend', lrow());
		lmark();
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
		const a = e.target.closest('[data-a]')?.dataset.a;
		if (!a || !e.target.closest('[data-i]')) return;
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
		if (a === 'off') $('llist').querySelector(`[data-i="${i}"] [data-a=off]`)?.focus();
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
		const n = $('llist').lastElementChild;
		n.scrollIntoView({ block: 'center' });
		n.querySelector('[data-f=name]').focus({ preventScroll: true });
	};
	PF.dp = (e) => {
		const q = edP(e),
			old = q.name,
			v = e.target.value.trim(),
			o = PJ(v);
		if (!v || (o && o !== q)) {
			e.target.value = old;
			return ferr(
				e.target,
				v ? `${o.name} is already a project, so the name wasn’t changed.` : 'A project needs a name, so it wasn’t changed.',
			);
		}
		if (v === old) return;
		const mine = inP(old);
		q.name = v;
		mine.forEach((s) => {
			s.project = v;
			if (used(s)) s.u = Math.max(Date.now(), s.u + 1);
		});
		if (v.toLowerCase() !== old.toLowerCase()) S.del['p:' + old.toLowerCase()] = Date.now();
		delete S.del['p:' + v.toLowerCase()];
		if (S.sc) S.sc = S.sc.map((x) => (x === old ? v : x));
		if (S.back === old) S.back = v;
		if (S.cp === old) S.cp = v;
		S.at[v] = S.at[old];
		if (ed === old) ed = v;
		touchP(q);
		bar2();
		e.target.defaultValue = v;
		const w = e.target.closest('.pe');
		if (w.querySelector('b')) w.querySelector('b').textContent = v;
		if (w.dataset.pe) w.dataset.pe = v;
	};
	PF.db = (e) => {
		const q = edP(e),
			old = q.by,
			v = e.target.value.trim();
		q.by = v;
		if (v)
			inP(q.name).forEach((s) => {
				if (!total(s) && (!s.by || s.by === old)) {
					s.by = v;
					if (used(s)) s.u = Math.max(Date.now(), s.u + 1);
				}
			});
		touchP(q);
	}; // samples not started yet follow the change
	PF.target = (e) => {
		const q = edP(e);
		q.target = Math.max(0, parseInt(e.target.value) || 0);
		touchP(q);
		bar2();
	};
	PF.psz = (e) => {
		const q = edP(e);
		q.size = e.target.value.trim();
		touchP(q);
	};
	$('pnew').onclick = () => newProject();
	$('plist').onchange = (e) => PF[e.target.id]?.(e);
	/* a list of projects to tick, used by archive, delete and export */
	const ticks = (list, on) =>
			`<div id="ckl">${list.map((q) => `<label class="ck"><input type="checkbox" data-k="${esc(q.name)}" ${on(q) ? 'checked' : ''}><span><b>${esc(q.name)}</b><span class="dim">${cnt(q)}${q.archived ? ', archived' : ''}</span></span></label>`).join('')}</div>`,
		ticked = () => [...D.querySelectorAll('[data-k]:checked')].map((x) => PJ(x.dataset.k));
	const names = (a) => (a.length === 1 ? a[0].name : a.length + ' projects');
	function archiveAsk() {
		open(
			`<h2>Archive projects</h2><p class="dim">Tick the finished ones. They’re hidden, but every sample is kept. Untick one to bring it back.</p>${ticks(az(), (q) => q.archived)}<p id="ke" role="status" style="font-weight:600"></p><div class="row"><button class="b p" id="kk">Save</button><button class="b" id="kx">Cancel</button></div>`,
		);
		const upd = () => {
			const t = ticked(),
				none = t.length === S.projects.length,
				same = S.projects.every((q) => q.archived === t.includes(q));
			$('ke').textContent = none ? 'Keep at least one project unarchived.' : '';
			$('kk').disabled = none || same;
		};
		upd();
		$('ckl').onchange = upd;
		$('kx').onclick = leave;
		$('kk').onclick = () => {
			const t = ticked();
			setArch(S.projects.filter((q) => q.archived !== t.includes(q)));
		};
	}
	// archives each of these, or brings it back if it was archived
	function setArch(ch) {
		{
			const sc = S.sc,
				cp = S.cp;
			const flip = () =>
				ch.forEach((q) => {
					q.archived = !q.archived;
					touchP(q);
				});
			shut();
			flip();
			const keep = sc && sc.filter((n) => !PJ(n).archived);
			S.cp = PJ(cp).archived ? S.projects.find((q) => !q.archived).name : cp;
			setScope(sc === null ? null : keep.length ? keep : [S.cp]);
			const a = ch.filter((q) => q.archived),
				b = ch.filter((q) => !q.archived);
			toast([a.length && `Archived ${names(a)}.`, b.length && `Brought back ${names(b)}.`].filter(Boolean).join(' '), 'Undo', () => {
				flip();
				S.cp = cp;
				setScope(sc);
			});
		}
	}
	function deleteAsk(pre) {
		if (!pre)
			open(
				`<h2>Delete projects</h2><p class="dim">Deleting removes a project and its samples from every device${S.sh ? ' and the Google Sheet' : ''}. To hide a finished one instead, archive it.</p>${ticks(az(), () => false)}<div class="row"><button class="b p" id="kk" disabled>Delete</button><button class="b" id="kx">Cancel</button></div>`,
			);
		const count = (t) => t.reduce((x, q) => x + inP(q.name).filter(used).length, 0);
		if (!pre) {
			$('kx').onclick = leave;
			$('ckl').onchange = () => {
				const t = ticked();
				$('kk').disabled = !t.length;
				$('kk').textContent = t.length ? 'Delete ' + (t.length === 1 ? '1 project' : t.length + ' projects') : 'Delete';
			};
		}
		const go2 = (t) => {
			const mine = S.samples.filter((s) => t.includes(PJ(s.project))),
				sc = S.sc,
				cp = S.cp;
			shut();
			S.projects = S.projects.filter((q) => !t.includes(q));
			t.forEach((q) => (S.del['p:' + q.name.toLowerCase()] = Math.max(Date.now(), q.u + 1)));
			if (!S.projects.some((q) => !q.archived))
				S.projects.push(newP(PJ(PROJ) || t.some((q) => q.name === PROJ) ? 'New project' : PROJ, { u: Date.now() }));
			if (!PJ(S.cp) || P().archived) S.cp = S.projects.find((q) => !q.archived).name;
			if (S.sc) S.sc = S.sc.filter(PJ);
			drop(mine);
			setScope(S.sc === null ? null : S.sc.length ? S.sc : [S.cp]);
			toast(`Deleted ${names(t)}.`, 'Undo', () => {
				t.forEach((q) => {
					const k = 'p:' + q.name.toLowerCase();
					q.u = Math.max(Date.now(), (S.del[k] || 0) + 1);
					delete S.del[k];
					if (!PJ(q.name)) S.projects.push(q);
				});
				mine.filter(used).forEach((s) => {
					s.u = Math.max(Date.now(), (S.del[s.uid] || 0) + 1);
					delete S.del[s.uid];
					S.samples.push(s);
				});
				S.cp = cp;
				S.ch = Date.now();
				persist();
				status();
				queue();
				setScope(sc);
			});
		};
		const sure = (t) => {
			const n = count(t);
			if (!n) return go2(t);
			open(
				`<h2>Delete ${esc(t.length === 1 ? t[0].name : t.length + ' projects')}?</h2><p>This also deletes ${n === 1 ? 'the 1 sample' : `all ${n} samples`} in ${t.length === 1 ? 'it' : 'them'}.${t.length > 1 ? ' ' + esc(t.map((q) => q.name).join(', ')) + '.' : ''}</p><div class="row"><button class="b p" id="ky">Delete ${n === 1 ? 'project and sample' : (t.length === 1 ? 'project' : 'projects') + ' and samples'}</button><button class="b" id="kz">Keep ${t.length === 1 ? 'it' : 'them'}</button></div>`,
			);
			$('ky').onclick = () => go2(t);
			$('kz').onclick = leave;
		};
		if (pre) sure(pre);
		else $('kk').onclick = () => sure(ticked());
	}
	$('parc').onclick = archiveAsk;
	$('pdel').onclick = () => deleteAsk();
	/* the switcher */
	let pt;
	function projects(was) {
		backTo = null;
		const row = (q) => {
			const a = inP(q.name).filter(used),
				n = a.reduce((x, s) => x + total(s), 0),
				on = isSole(q);
			return `<div class="pjr ${on ? 'on' : ''}"><input type="checkbox" data-t="${esc(q.name)}" aria-label="Tick ${esc(q.name)} to compare" ${(was || (S.sc?.length > 1 ? S.sc : [])).includes(q.name) ? 'checked' : ''}><button data-p="${esc(q.name)}" ${on ? 'aria-current="true"' : ''}><b>${esc(q.name)}</b>${pill(q)}<span class="dim">${a.length ? `${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles` : 'No samples yet'}</span></button></div>`;
		};
		const live = az().filter((q) => !q.archived),
			old = az().filter((q) => q.archived);
		open(
			`<h2>Projects</h2><p class="dim">Choose one to work in${DM.matches ? ', or double-click it to change its settings' : ''}. Tick some to compare, archive or delete them.</p><div id="pjl">${live.map(row).join('')}${live.length > 1 ? `<div class="pjr ${S.sc === null ? 'on' : ''}"><i></i><button data-all="1"><b>All projects</b><span class="dim">Everything that isn’t archived</span></button></div>` : ''}${old.length ? `<details ${S.sc?.some((x) => PJ(x)?.archived) ? 'open' : ''}><summary>Archived (${old.length})</summary>${old.map(row).join('')}</details>` : ''}</div><div class="row"><button class="b p" id="pjs" hidden></button><button class="b" id="pjw">New project</button><button class="b ib" id="pja"></button><button class="b ib" id="pjd"></button></div>`,
		);
		const ticks = () => [...D.querySelectorAll('[data-t]:checked')].map((x) => x.dataset.t),
			sub = (f) => {
				const t = ticks();
				backTo = () => projects(t);
				f();
			},
			upd = () => {
				const n = ticks().length;
				$('pjs').hidden = n < 2;
				$('pjs').textContent = `Show these ${n} together`;
				const t = ticks().map(PJ);
				const ib = (b, i, w) => {
					b.innerHTML = i + (n ? ` <span class="ct">${n}</span>` : '');
					b.title = w;
					b.setAttribute('aria-label', w + (n ? ' ' + n : ''));
				};
				ib($('pja'), ARCHI, n && t.every((q) => q.archived) ? 'Bring back' : 'Archive');
				ib($('pjd'), TRASH, 'Delete');
			};
		upd();
		$('pjl').onchange = upd;
		$('pjl').onclick = (e) => {
			const b = e.target.closest('button');
			if (!b) return;
			const to = () => {
				shut();
				setScope(b.dataset.all ? null : [b.dataset.p]);
			};
			clearTimeout(pt);
			if (b.dataset.all || !e.detail || !matchMedia('(hover:hover) and (pointer:fine)').matches) return to();
			if (e.detail > 1) return sub(() => editProject(PJ(b.dataset.p)));
			pt = setTimeout(() => {
				if (b.isConnected && D.open) to();
			}, 230);
		}; /* waits a moment in case it is a double-click */
		$('pjs').onclick = () => {
			const t = ticks();
			shut();
			setScope(t);
		};
		$('pjw').onclick = () => sub(newProject);
		$('pja').onclick = () => {
			const t = ticks().map(PJ),
				l = t.filter((q) => !q.archived);
			if (!t.length) return sub(archiveAsk);
			if (l.length && l.length === live.length) return toast('Keep at least one project unarchived.');
			setArch(l.length ? l : t);
		};
		$('pjd').onclick = () => {
			const t = ticks().map(PJ);
			sub(() => deleteAsk(t.length ? t : null));
		};
	}
	function editProject(q) {
		if (view === 'setup') {
			ed = null;
			plist();
		}
		open(
			`<h2>Edit project</h2><div class="pe" style="border:0;margin-top:10px">${fields(q)}</div><div class="row"><button class="b p" id="ez">Done</button></div>`,
		);
		D.onchange = (e) => {
			PF[e.target.id]?.(e);
			if (view === 'setup') plist();
		};
		$('ez').onclick = () => {
			const b = backTo;
			shut();
			go(view);
			b?.();
		};
	}
	function newProject() {
		const c = P();
		open(
			`<h2>New project</h2><div class="fg" style="margin-top:12px"><label>Project name<input id="n-n" autocomplete="off"></label><label>Logged by<input id="n-b" autocomplete="off" value="${esc(c.by)}"></label><label>Sample prefix<input id="n-p" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="For example TS-27-"></label><label>Pebbles per sample<input id="n-t" type="number" min="0" inputmode="numeric" value="${c.target || ''}"></label><label>Pebble size counted<input id="n-s" autocomplete="off" value="${esc(c.size)}" placeholder="For example 10 to 30 mm"></label></div><p class="dim">Your other projects stay as they are. The lithology list is shared by all of them, so results can be compared.</p><div class="row"><button class="b p" id="n-k">Create project</button><button class="b" id="n-x">Cancel</button></div>`,
		);
		if (matchMedia('(pointer:fine)').matches) $('n-n').focus();
		$('n-x').onclick = leave;
		const go2 = () => {
			const n = $('n-n').value.trim();
			if (!n) return ferr($('n-n'), 'Give the project a name.');
			if (PJ(n)) return ferr($('n-n'), `${PJ(n).name} is already a project. Choose another name.`);
			delete S.del['p:' + n.toLowerCase()];
			const q = newP(n, {
				by: $('n-b').value.trim(),
				prefix: $('n-p').value.trim(),
				target: Math.max(0, parseInt($('n-t').value) || 0),
				size: $('n-s').value.trim(),
			});
			S.projects.push(q);
			touchP(q);
			shut();
			setScope([n], 'count');
			const s = cur();
			if (q.prefix && !used(s)) {
				s.no = nextNo();
				s.auto = 1;
				touch(s);
				count();
			}
			toast(`${n} is ready.`);
		};
		$('n-k').onclick = go2;
		$('n-n').onkeydown = (e) => {
			if (e.key === 'Enter') go2();
		};
	}
	$('pj').onclick = () => projects();
	function go(v) {
		$('pjn').textContent = scopeName();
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
	document.querySelector('nav').onclick = (e) => {
		const v = e.target.dataset.v;
		if (!v) return;
		const same = v === view;
		go(v);
		if (!same) $('scr').scrollTop = 0;
	};

	/* ---------- Excel: Samples + Counts are the data; the other sheets are formulas on top ---------- */
	const col = (n) => {
		let s = '';
		for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
		return s;
	};
	function book(ss = S.samples.filter(used)) {
		const wb = new ExcelJS.Workbook(),
			F = { name: 'Calibri', size: 11 },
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
			[
				'Sample no.',
				'Project',
				'Date logged',
				'Logged by',
				'Total pebbles',
				...SH,
				'Remarks',
				'ID',
				'Last edited',
				'Label',
				'Easting',
				'Northing',
				'Zone',
				'Latitude',
				'Longitude',
				'Datum',
				'All counted',
				'Date collected',
			],
			[16, 28, 12, 16, 10, 8, 8, 8, 8, 8, 44, 8, 8, 8, 12, 12, 10, 12, 12, 10, 12, 12],
		);
		// numbers can repeat between projects, so everything is matched on the hidden ID
		const multi = new Set(ss.map((s) => s.project)).size > 1,
			lab = (s) => (multi ? `${s.no || 'Not numbered'}, ${s.project}` : s.no);
		ss.forEach((s, i) => {
			const r = i + 2;
			sm.addRow([
				s.no,
				s.project,
				s.date ? new Date(s.date + 'T00:00:00Z') : null,
				s.by,
				{ formula: `SUM(F${r}:J${r})`, result: total(s) },
				...SH.map((_, k) => ({ formula: `SUMIFS(${rg(col(k + 3))},${rg('K')},L${r})`, result: by(s, k) })),
				s.remarks,
				s.uid,
				s.u,
				lab(s),
				...(s.geo
					? s.geo.z
						? [+s.geo.x, +s.geo.y, s.geo.z, null, null, s.geo.d]
						: [null, null, null, +s.geo.y, +s.geo.x, s.geo.d]
					: [, , , , , ,].fill(null)),
				s.all ? 'yes' : null,
				s.coll ? new Date(s.coll + 'T00:00:00Z') : null,
			]);
			sm.getCell('C' + r).numFmt = sm.getCell('V' + r).numFmt = 'yyyy-mm-dd';
			sm.getCell('K' + r).alignment = { wrapText: true, vertical: 'top' };
		});
		head(
			ct,
			['Sample no.', 'Lithology', ...SH, 'Total', 'Comments', 'Project', 'Sample ID', 'Row key', 'Lithology ID'],
			[16, 30, 8, 8, 8, 8, 8, 8, 40, 28],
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
				s.project,
				s.uid,
				{ formula: `K${r}&"|"&B${r}`, result: s.uid + '|' + l.name },
				l.id,
			]);
		});
		for (const c of [12, 13, 14]) sm.getColumn(c).hidden = true;
		for (const c of [11, 12, 13]) ct.getColumn(c).hidden = true;
		sm.autoFilter = `A1:K${N}`;
		ct.autoFilter = `A1:J${M}`;
		const h = ['Sample no.', 'Total', ...li.map((l) => l.name), 'Project'],
			w = [16, 8, ...li.map(() => 14), 28];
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
				...li.map((l, j) => ({ formula: `SUMIFS(${rg('H')},${rg('L')},Samples!$L${r}&"|"&${col(j + 3)}$1)`, result: sum(s.c[l.id]) })),
				{ formula: `Samples!B${r}`, result: s.project },
			]);
			lp.addRow([
				{ formula: `Samples!A${r}`, result: s.no },
				{ formula: `'Lithology counts'!B${r}`, result: t },
				...li.map((l, j) => ({
					formula: `IF($B${r}=0,0,'Lithology counts'!${col(j + 3)}${r}/$B${r})`,
					result: t ? sum(s.c[l.id]) / t : 0,
				})),
				{ formula: `Samples!B${r}`, result: s.project },
			]);
			for (let j = 0; j < li.length; j++) {
				lc.getRow(r).getCell(j + 3).numFmt = '0;-0;"–"';
				lp.getRow(r).getCell(j + 3).numFmt = '0.0%;-0.0%;"–"';
			}
			for (const x of [lc, lp])
				x.getRow(r).eachCell((c, n) => {
					if (n > 1 && n < li.length + 3) c.alignment = { horizontal: 'right' };
				});
		});
		head(ll, ['ID', 'Code', 'Lithology', 'Comment reminder', 'Hidden', 'Notes'], [14, 9, 32, 26, 9, 60]);
		S.lith.filter((l) => l.name).forEach((l) => ll.addRow([l.id, l.code, l.name, l.ask, l.off ? 'yes' : '', l.tip || '']));
		// Form: the paper sheet, filled for whichever sample is picked in C3
		const s = ss.find((x) => x.uid === S.cur) || ss.at(-1),
			lk = (c) => `IFERROR(INDEX(Samples!$${c}$2:$${c}$${N},MATCH($C$3,Samples!$N$2:$N$${N},0)),"")`;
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
		put('C3', s ? lab(s) : '');
		put('J3', { formula: lk('L'), result: s?.uid || '' });
		fm.getColumn(10).hidden = true;
		fm.getCell('C3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFCF1F' } };
		fm.getCell('C3').font = { ...F, bold: true };
		if (s) fm.getCell('C3').dataValidation = { type: 'list', allowBlank: true, formulae: [`Samples!$N$2:$N$${N}`] };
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
				...SH.map((_, k) => ({ formula: `SUMIFS(${rg(col(k + 3))},${rg('L')},$J$3&"|"&$A${r})`, result: a[k] })),
				{ formula: `SUM(B${r}:F${r})`, result: sum(a) },
				{ formula: `IFERROR(INDEX(${rg('I')},MATCH($J$3&"|"&$A${r},${rg('L')},0))&"","")`, result: s?.n[l.id] || '' },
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
	const bring = async (buf) => {
		const had = new Set(S.samples.map((s) => s.uid)),
			n = await load(buf),
			x = S.samples.find((s) => !had.has(s.uid) && used(s));
		if (x && !S.samples.some((s) => !had.has(s.uid) && used(s) && inScope(s))) setScope([x.project]);
		return n;
	};
	async function load(buf) {
		ALL = undefined; // merge a workbook in: newest edit of each sample wins, ties go to the file
		await excel();
		const wb = new ExcelJS.Workbook();
		await wb.xlsx.load(buf);
		const a = wb.getWorksheet('Samples'),
			b = wb.getWorksheet('Counts'),
			c = wb.getWorksheet('Lithologies');
		if (!a || !b) throw Error('not-ours');
		return ingest(table(a), table(b), c && table(c));
	}
	let ALL; // which samples the Sheet says are all counted; null if it doesn't say, undefined for a workbook
	function ingest(a, b, c, all) {
		if (c)
			c.forEach((g) => {
				const id = String(g('ID')),
					name = String(g('Lithology')).trim();
				if (!name) return;
				const l = L(id);
				if (l) {
					if (!l.name) Object.assign(l, { name, code: String(g('Code')), ask: String(g('Comment reminder')) });
					if (!l.tip) l.tip = String(g('Notes') || g('Lab notes'));
				} else if (!S.lith.some((x) => x.name.toLowerCase() === name.toLowerCase()))
					S.lith.push({
						id: id || 'X' + uid(),
						code: String(g('Code')),
						name,
						ask: String(g('Comment reminder')),
						off: g('Hidden') === 'yes',
						tip: String(g('Notes') || g('Lab notes')),
					});
			});
		const inn = [];
		a.forEach((g) => {
			const no = String(g('Sample no.')).trim(),
				id = String(g('ID'));
			if (!no && !id) return;
			inn.push(
				blank({
					uid: id || uid(),
					no,
					project: String(g('Project')),
					coll: isoDate(g('Date collected')),
					date: isoDate(g('Date logged') || g('Date')),
					by: String(g('Logged by')),
					remarks: String(g('Remarks')),
					u: +g('Last edited') || 1,
				}),
			);
			const q =
				ungsys(g('Easting or longitude'), g('Northing or latitude'), g('Coordinate system')) ||
				mkgeo(g('Easting'), g('Northing'), g('Zone') || g('UTM zone') || 'x', g('Datum')) ||
				mkgeo(g('Longitude'), g('Latitude'), undefined, g('Datum'));
			if (q) inn.at(-1).geo = q;
			inn.at(-1).all = ALL === undefined ? g('All counted') === 'yes' : ALL ? ALL.has(id) : null;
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
		inn.forEach((s) => (s.project = proj(s.project).name));
		let n = 0;
		for (const s of inn) {
			if (S.del[s.uid] >= s.u) continue;
			const i = S.samples.findIndex((x) => x.uid === s.uid);
			if (s.all === null && i >= 0 && s.u === S.samples[i].u) s.all = S.samples[i].all;
			if (s.all) s.all = 1;
			else delete s.all;
			if (i < 0) {
				S.samples.push(s);
				n++;
			} else if (s.u >= S.samples[i].u) S.samples[i] = s;
		}
		// nothing here yet: open the project that was worked on last
		if (n && !allv().some(used)) {
			const m = S.samples.filter((s) => used(s) && !proj(s.project).archived).sort((x, y) => y.u - x.u)[0];
			if (m) {
				S.cp = m.project;
				S.sc = [m.project];
			}
		}
		if (n && !used(cur())) {
			const f = vis().find(used);
			if (f) S.cur = f.uid;
		}
		settle();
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
			err = !H ? '' : e.message === 'not-ours' ? 'That file is not a pebble workbook' : 'Close the file in Excel to save';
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
	const TABS = { Samples: 'Q5000', Counts: 'N20000', Lithologies: 'J300', Sync: 'D2000' },
		ARCH = { 'Archived counts': 'N20000', 'Archived samples': 'Q5000' },
		art = !!window.claude?.use,
		HS = [
			'ID',
			'Sample no.',
			'Project',
			'Date',
			'Logged by',
			'Total pebbles',
			...SH,
			'Remarks',
			'Last edited',
			'Easting or longitude',
			'Northing or latitude',
			'Coordinate system',
			'Date collected',
		],
		HC = ['Sample ID', 'Sample no.', 'Lithology', ...SH, 'Total', 'Comments', 'Lithology ID', 'Project'],
		HL = ['ID', 'Code', 'Lithology', 'Comment reminder', 'Hidden', 'Notes'];
	let gbusy = false,
		gerr = '',
		gt,
		gagain = false;
	const OLD = { Notes: 'Lab notes', 'Logged by': 'Done by', 'Comment reminder': 'Note to ask for' }; // earlier column names
	const grid = (v) => {
		const [h = [], ...o] = v || [];
		return o.filter((x) => x.some((y) => y !== '')).map((x) => (k) => x[h.indexOf(h.includes(k) ? k : OLD[k])] ?? '');
	};
	function sheets(arch) {
		const all = S.samples.filter(used),
			ss = all.filter((s) => !isArch(s)),
			old = all.filter(isArch),
			li = S.lith.filter((l) => l.name),
			by = (s, k) => Object.values(s.c).reduce((x, a) => x + a[k], 0);
		const cts = (ss) => [
				HC,
				...ss.flatMap((s) =>
					S.lith
						.filter((l) => sum(s.c[l.id]) || s.n[l.id])
						.map((l) => [s.uid, s.no, l.name, ...(s.c[l.id] || [0, 0, 0, 0, 0]), sum(s.c[l.id]), s.n[l.id] || '', l.id, s.project]),
				),
			],
			sms = (ss) => [
				HS,
				...ss.map((s) => [
					s.uid,
					s.no,
					s.project,
					s.date,
					s.by,
					total(s),
					...SH.map((_, k) => by(s, k)),
					s.remarks,
					String(s.u),
					s.geo?.x || '',
					s.geo?.y || '',
					gsys(s.geo),
					s.coll || '',
				]),
			];
		return {
			...(arch ? { 'Archived counts': cts(old), 'Archived samples': sms(old) } : {}),
			Counts: cts(ss),
			Percent: [
				['Sample no.', 'Total', ...li.map((l) => l.name), 'Project'],
				...ss.map((s) => {
					const t = total(s);
					return [s.no, t, ...li.map((l) => (t ? Math.round((sum(s.c[l.id]) / t) * 1e4) / 1e4 : 0)), s.project];
				}),
			],
			Lithologies: [HL, ...S.lith.map((l) => [l.id, l.code || '', l.name || '', l.ask || '', l.off ? 'yes' : '', l.tip || ''])],
			Sync: [
				['Kind', 'Key', 'Value'],
				['set', 'lithologies', String(S.lu)],
				...az()
					.filter((q) => q.u > 1 || inP(q.name).some(used))
					.map((q) => [
						'project',
						q.name,
						JSON.stringify([
							q.prefix,
							q.target,
							q.by,
							q.size,
							q.archived ? 1 : 0,
							q.u,
							...(q.sort ? [q.sort, (q.order || []).slice(0, 3000)] : []),
						]),
					]),
				...az().flatMap((q) => {
					const u = inP(q.name)
							.filter((s) => s.all && total(s))
							.map((s) => s.uid)
							.sort(),
						o = [];
					for (let i = 0; i < u.length; i += 2000)
						o.push(['all counted', q.name + (i ? ' ' + (i / 2000 + 1) : ''), JSON.stringify(u.slice(i, i + 2000))]);
					return o;
				}),
				...(mark2() ? [['set', 'archive', mark2()]] : []),
				...Object.entries(S.del).map(([k, v]) => ['deleted', k, String(v)]),
			],
			Samples: sms(ss),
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
	const HEAD = { Samples: HS, Counts: HC, 'Archived samples': HS, 'Archived counts': HC, Lithologies: HL, Sync: ['Kind', 'Key', 'Value'] };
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
	/* Archived projects sit in two tabs of their own. "Sync" holds a fingerprint of them, and those tabs are only opened when it
   doesn't match what's on this device, so finished projects cost a sync nothing. */
	const isArch = (s) => !!PJ(s.project)?.archived;
	const mark2 = () => {
		const a = S.samples
			.filter((s) => used(s) && isArch(s))
			.map((s) => s.uid + ':' + s.u)
			.sort();
		if (!a.length) return '';
		let x = 5381,
			y = 52711;
		for (const c of a.join() + '|' + S.lu) {
			const k = c.charCodeAt(0);
			x = ((x * 33) ^ k) >>> 0;
			y = (y * 31 + k) >>> 0;
		}
		return a.length + '-' + x.toString(36) + y.toString(36);
	};
	const needArch = (R) =>
		(grid(R.Sync).find((x) => x('Kind') === 'set' && x('Key') === 'archive')?.('Value') || '') !== mark2() ||
		grid(R.Samples).some((x) => PJ(x('Project'))?.archived);
	function absorbArch(A) {
		const snap = () => JSON.stringify(S.samples),
			before = snap(),
			ch = S.ch;
		ingest(whole(A['Archived samples'], A['Archived counts']), grid(A['Archived counts']), null);
		S.samples = S.samples.filter((s) => !(S.del[s.uid] >= s.u));
		settle();
		const c = before !== snap();
		S.ch = c ? Date.now() : ch;
		return c;
	}
	// A row that says it has pebbles but has no counts is half of a save or move that was cut short: keep what's here
	const whole = (a, b) => {
		const has = new Set(grid(b).map((x) => x('Sample ID')));
		return grid(a).filter((x) => !(+x('Total pebbles') > 0 && !has.has(x('ID')) && S.samples.some((s) => s.uid === x('ID') && total(s))));
	};
	const same2 = (a, b) =>
		Object.keys(TABS)
			.concat(Object.keys(ARCH).filter((t) => a[t]))
			.every((t) => norm(a[t]) === norm(b[t]));
	function absorb(R) {
		const al = grid(R.Sync).filter((x) => x('Kind') === 'all counted');
		ALL = al.length
			? new Set(
					al.flatMap((x) => {
						try {
							return JSON.parse(x('Value'));
						} catch {
							return [];
						}
					}),
				)
			: null;
		const snap = () => JSON.stringify([S.samples, S.lith, S.projects]),
			before = snap(),
			ch = S.ch,
			g = grid(R.Sync),
			get = (k) => g.find((x) => x('Kind') === 'set' && x('Key') === k)?.('Value');
		g.forEach((x) => {
			if (x('Kind') === 'deleted') S.del[x('Key')] = Math.max(S.del[x('Key')] || 0, +x('Value') || 0);
		});
		const lu = +get('lithologies') || 0;
		if (lu > S.lu) {
			const old = S.lith,
				rows = tidyL(
					grid(R.Lithologies).map((x) => {
						const id = x('ID') || 'X' + uid();
						return { id, code: x('Code'), name: x('Lithology'), ask: x('Comment reminder'), off: x('Hidden') === 'yes', tip: x('Notes') };
					}),
					S.samples,
				);
			if (rows.length)
				S.lith = [...rows, ...old.filter((l) => !rows.some((x) => x.id === l.id) && S.samples.some((s) => s.c[l.id] || s.n[l.id]))];
			S.lu = lu;
		}
		g.forEach((x) => {
			if (x('Kind') !== 'project') return;
			let v;
			try {
				v = JSON.parse(x('Value'));
			} catch {
				return;
			}
			const n = x('Key'),
				q = PJ(n),
				u = +v[5] || 1;
			if (S.del['p:' + n.toLowerCase()] >= u || (q && q.u >= u)) return;
			const o = {
				prefix: v[0] || '',
				target: +v[1] || 0,
				by: v[2] || '',
				size: v[3] || '',
				archived: !!v[4],
				u,
				sort: SO[v[6]] ? v[6] : '',
				order: Array.isArray(v[7]) ? v[7] : [],
			};
			q ? Object.assign(q, o) : S.projects.push(newP(n, o));
		});
		S.projects = S.projects.filter((q) => !(S.del['p:' + q.name.toLowerCase()] >= q.u) || inP(q.name).some(used));

		ingest(whole(R.Samples, R.Counts), grid(R.Counts), null);
		S.samples = S.samples.filter((s) => !(S.del[s.uid] >= s.u));
		settle();
		const changed = before !== snap();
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
		async read(T = TABS) {
			const id = S.sh.id,
				k = Object.keys(T),
				v = await Promise.all(k.map((t) => tool(GS, 'get_values', { spreadsheetId: id, range: `'${t}'!A1:${T[t]}` })));
			return Object.fromEntries(k.map((t, i) => [t, tidyTab(t, dig(v[i], 'values'))]));
		},
		async arch() {
			try {
				return await this.read(ARCH);
			} catch (e) {
				// the tabs are made the first time a project is archived
				await tool(GS, 'update_spreadsheet', {
					spreadsheetId: S.sh.id,
					requests: Object.keys(ARCH).map((title, i) => ({
						addSheet: {
							properties: {
								title,
								sheetId: 7711 + i,
								gridProperties: { rowCount: i ? 5000 : 20000, columnCount: i ? 17 : 14, frozenRowCount: 1 },
							},
						},
					})),
				});
				return Object.fromEntries(Object.keys(ARCH).map((t) => [t, []]));
			}
		},
		// whole tabs are written, so whichever side rows are moving to goes first
		async write(o, R) {
			const k = Object.keys(o),
				A = k.filter((t) => ARCH[t]),
				grow = A.length && o[A[1]].length >= (R[A[1]].length || 1);
			for (const t of grow ? k : [...k.filter((t) => !ARCH[t]), ...A]) {
				if (ARCH[t] && norm(o[t]) === norm(R[t])) continue;
				const w = Math.max(...o[t].map((x) => x.length), R[t] ? Math.max(0, ...R[t].map((x) => x.length)) : o[t][0].length + 3),
					n = Math.max(o[t].length, (R[t] || R.Samples).length);
				const all = Array.from({ length: n }, (_, i) =>
					Array.from({ length: w }, (_, j) => {
						const v = o[t][i]?.[j] ?? '';
						return typeof v === 'string' && v && !(t === 'Samples' && (j === 3 || j === 16) && i) ? "'" + v : v;
					}),
				);
				const put = () =>
					tool(GS, 'update_values', {
						spreadsheetId: S.sh.id,
						range: `'${t}'!A${at + 1}:${col(w)}${Math.min(n, at + 1500)}`,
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
							await tool(GS, 'update_spreadsheet', {
								spreadsheetId: S.sh.id,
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
		arch() {
			return this.read(ARCH);
		},
		async read(T = TABS) {
			const { tables } = await this.call({ pull: Object.keys(T) });
			return Object.fromEntries(
				Object.keys(T).map((t) => [t, tables[t]?.headers.length ? tidyTab(t, [tables[t].headers, ...tables[t].rows]) : []]),
			);
		},
		async write(o, R) {
			const ops = [],
				cuts = [],
				fm = (t) =>
					o[t][0].map((k, i) =>
						k === 'Date' || k === 'Date collected'
							? 'yyyy-mm-dd'
							: t === 'Percent' && i > 1
								? '0.0%'
								: [...SH, 'Total', 'Total pebbles'].includes(k)
									? '0'
									: '@',
					);
			const by = (v) => {
				const m = new Map();
				(v || []).slice(1).forEach((x) => m.set(String(x[0]), [...(m.get(String(x[0])) || []), x.map(String)]));
				return m;
			};
			for (const t of ['Archived counts', 'Archived samples', 'Counts', 'Samples']) {
				if (!o[t]) continue;
				const a = by(o[t]),
					b = by(R[t]),
					gone = [...b.keys()].filter((k) => !a.has(k)),
					key = (x) => JSON.stringify([...(x || [])].map((y) => JSON.stringify(y)).sort());
				if (gone.length) cuts.unshift({ action: 'delete', table: t, id: o[t][0][0], ids: gone }); // rows leave one tab only after they're in the other
				const rows = o[t].slice(1).filter((x) => key(a.get(String(x[0]))) !== key(b.get(String(x[0]))));
				if (rows.length || (!R[t].length && !ARCH[t])) ops.push({ action: 'save', table: t, headers: o[t][0], formats: fm(t), rows });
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
				formats: head.map((k, i) => (k === 'Project' ? '@' : i > 1 ? '0.0%' : i ? '0' : '@')),
				rows: o.Percent.slice(1).map((x) => [...x, ...old.map(() => '')]),
			});
			return this.call({ ops: [...ops, ...cuts] });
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
			let ch = absorb(R);
			const more = needArch(R);
			if (more) {
				const A = await T.arch();
				if (S.sh !== w) return;
				ch = absorbArch(A) || ch;
				Object.assign(R, A);
			}
			const at = S.ch,
				o = sheets(more);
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
		if (H) dropFile();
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
	async function give(wb, fn) {
		return handOver(
			new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
			fn,
		);
	}
	async function handOver(b, fn) {
		try {
			if (window.claude?.use) {
				const d = await claude.use('downloads');
				if (!d) {
					toast('Downloads are not available in this view. Use the HTML file instead.');
					return false;
				}
				await d.save({ filename: fn, data: b });
			} else {
				const a = document.createElement('a');
				a.href = URL.createObjectURL(b);
				a.download = fn;
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
			}
			return true;
		} catch (e) {
			console.warn(e);
			toast('The file was not saved.');
			return false;
		}
	}
	async function download(ss, fn) {
		await excel();
		if (!window.ExcelJS) return toast('The Excel part did not load. Go online and reopen the tool.');
		return give(book(ss), fn);
	}
	const sid = (t) => (t.match(/\/d\/([\w-]{25,})/) || t.match(/^\s*([\w-]{25,})\s*$/) || [])[1];
	let svk = '',
		way = 'l';
	// CSV: a row for each lithology in each sample, so one sample and all of them look the same
	const csvOf = (ss) => {
		const q = (v) => {
				v = String(v ?? '');
				return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
			},
			o = [
				[
					'Sample number',
					'Project',
					'Date collected',
					'Date logged',
					'Logged by',
					'Lithology code',
					'Lithology',
					...SN,
					'Total',
					'Share of sample (%)',
					'Comments',
					'Sample total',
					'Easting',
					'Northing',
					'Zone',
					'Latitude',
					'Longitude',
					'Datum',
					'Remarks',
				],
			];
		ss.forEach((s) => {
			const t = total(s),
				g = s.geo;
			S.lith.forEach((l) => {
				const a = s.c[l.id] || [0, 0, 0, 0, 0],
					n = sum(a);
				if (n || s.n[l.id])
					o.push([
						s.no,
						s.project,
						s.coll,
						s.date,
						s.by,
						l.code,
						l.name,
						...a,
						n,
						t ? +((n / t) * 100).toFixed(1) : '',
						s.n[l.id],
						t,
						...(g ? (g.z ? [g.x, g.y, g.z, '', '', g.d] : ['', '', '', g.y, g.x, g.d]) : Array(6).fill('')),
						s.remarks,
					]);
			});
		});
		return '\uFEFF' + o.map((x) => x.map(q).join(',')).join('\r\n') + '\r\n';
	};
	$('dlc').onclick = () => {
		const a = got().filter(total),
			s = cur(),
			k = S.samples.filter((x) => sel.has(x.uid) && total(x)),
			pb = (x) => {
				const n = x.reduce((y, z) => y + total(z), 0);
				return `${n.toLocaleString('en-CA')} pebble${n === 1 ? '' : 's'}`;
			};
		open(
			`<h2>Download CSV</h2><p class="dim">One row for each lithology in a sample. It opens in Excel or Google Sheets.</p><div class="po"><button class="b p" id="p1" ${total(s) ? '' : 'disabled'}>This sample<small>${esc(s.no || 'No sample number')}, ${total(s) ? pb([s]) : 'no pebbles counted yet'}</small></button>${k.length > 1 ? `<button class="b" id="p4">The ${k.length} samples you picked<small>${pb(k)}</small></button>` : ''}<button class="b" id="p2" ${a.length ? '' : 'disabled'}>${which()}<small>${a.length ? `${S.f ? esc(ftxt()) + ': ' : ''}${a.length} sample${a.length === 1 ? '' : 's'}, ${pb(a)}` : 'No samples have pebbles counted yet'}</small></button></div><div class="row"><button class="b" id="p3">Cancel</button></div>`,
		);
		const to = (x, n) => () => {
			shut();
			handOver(new Blob([csvOf(x)], { type: 'text/csv;charset=utf-8' }), 'Pebble counts - ' + safe(n) + '.csv');
		};
		$('p1').onclick = to([s], s.no || 'sample');
		$('p2').onclick = to(a, scopeName() + (S.f ? ', ' + ftxt() : ''));
		$('p3').onclick = shut;
		if ($('p4')) $('p4').onclick = to(k, k.length + ' samples');
	};
	let pane = '';
	const dropFile = () => {
		H = null;
		perm = false;
		err = '';
		clearTimeout(qt);
		idb('readwrite', (s) => s.delete('x')).catch(() => {});
	};
	function saveUI() {
		const def = document.querySelector('meta[name=pebble-sheet]')?.content,
			xl = !!window.ExcelJS || document.readyState !== 'complete';
		const xp = can && (pane || (H && !S.sh ? 'x' : 'g')) === 'x',
			other = xp
				? S.sh && 'You’re connected to a Google Sheet. Connecting a workbook replaces it. Your samples stay in both.'
				: H && !S.sh && `You’re saving to ${esc(H.name)}. Connecting a Google Sheet replaces it. Your samples stay in both.`;
		const H1 =
			`<div class="sec"><h3>Where samples are saved</h3><p class="dim">Every sample is on this device. Connect ${can ? 'a Google Sheet or an Excel file' : 'a Google Sheet'} so all your projects are also kept somewhere safe.${can || art ? '' : ' On a computer, Chrome and Edge can save to an Excel file instead.'}</p>
  ${can ? `<div class="sg" role="group" aria-label="Where to save"><button data-pn="g" aria-pressed="${!xp}">Google Sheet</button><button data-pn="x" aria-pressed="${xp}">Excel file</button></div>` : ''}${other ? `<p>${other}</p>` : ''}` +
			(xp
				? ''
				: `${
						S.sh
							? `<p>Connected. Samples sync a few seconds after you pause, when you open the tool, and when you pull down to refresh.${gerr ? ` <b style="color:var(--red)">${esc(gerr)}.</b>` : ''}</p>${S.sh.id ? `<p><a style="color:inherit" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/${esc(S.sh.id)}/edit">Open the sheet</a></p>` : ''}<div class="row"><button class="b p" id="g-s">Sync now</button>${S.sh.url ? '<button class="b" id="g-k">Copy connection link</button>' : ''}<button class="b" id="g-x">Disconnect</button></div>`
							: art
								? `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="row">${def ? '<button class="b p" id="g-d">Connect my Pebble counts sheet</button>' : ''}</div><details><summary>Use a different sheet</summary><label>Google Sheet link<input id="g-l" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/…"></label><div class="row"><button class="b" id="g-j">Connect this sheet</button><button class="b" id="g-n">Create a new sheet</button></div></details>`
								: `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="sg" role="group" aria-label="How to connect"><button data-w2="l" aria-pressed="${way !== 'k'}">Connection link</button><button data-w2="k" aria-pressed="${way === 'k'}">Address and key</button></div>
      <div id="wl" ${way === 'k' ? 'hidden' : ''}><label>Connection link<input id="g-c" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://raiwet.ca/pebble-counter/#connect=…"></label><p class="dim">One link with the address and key already in it. It’s in the sheet’s Connect tab.</p><div class="row"><button class="b p" id="g-j">Connect</button></div></div>
      <div id="wk" ${way === 'k' ? '' : 'hidden'}><label>Script address<input id="g-u" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label><label style="margin-top:8px">Key<input id="g-y" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="dim">The same details as the link, entered separately.</p><div class="row"><button class="b p" id="g-w">Connect</button></div></div>
      <button class="mr" id="g-h">How to set up a sheet</button>`
					}`) +
			(!xp
				? '</div>'
				: `${
						!xl
							? '<p>The Excel part did not load. Check your connection and reopen the tool.</p>'
							: `${H && perm ? `<p>Connected to <b>${esc(H.name)}</b>.${err ? ' <b style="color:var(--red)">' + esc(err) + '.</b>' : ''}</p>` : '<p>Every sample saves into one workbook on this computer as you go. It isn’t shared with your phone.</p>'}
  <div class="row">${H ? `${perm ? '<button class="b p" id="x-s">Save now</button>' : `<button class="b p" id="x-r">Reconnect ${esc(H.name)}</button>`}<button class="b" id="x-z">Disconnect</button>` : '<button class="b p" id="x-n">Create new file</button><button class="b" id="x-e">Connect existing file</button>'}</div>`
					}</div>`);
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
					if (!err && S.sh) {
						S.sh = null;
						gerr = '';
						clearTimeout(gt);
						persist();
						status();
					}
					saveUI();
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
		document.querySelectorAll('[data-pn]').forEach(
			(b) =>
				(b.onclick = () => {
					pane = b.dataset.pn;
					saveUI();
					document.querySelector(`[data-pn=${pane}]`).focus();
				}),
		);
		on('x-z', () => {
			dropFile();
			status();
			saveUI();
			toast('Disconnected. Your samples are still on this device and in the file.');
		});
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
		return `<section class="ps"><table class="pt ${rows.length > 25 ? 'tight' : ''}"><thead><tr class="hh"><td colspan="8">${PH('Pebble count', s.project || '')}<div class="pf"><div><span>Sample number</span><b>${esc(s.no || 'Not numbered')}</b></div><div><span>Date collected</span><b>${esc(s.coll || '–')}</b></div><div><span>Date logged</span><b>${esc(s.date || '–')}</b></div><div><span>Logged by</span><b>${esc(s.by || '–')}</b></div><div><span>Pebbles</span><b>${t}</b></div></div>${s.geo ? `<p style="margin:6pt 0 0">Coordinates: ${esc(geotxt(s.geo))}</p>` : ''}</td></tr><tr><th>Lithology</th>${SH.map((x) => `<th class="n">${x}</th>`).join('')}<th class="t">Total</th><th class="p">Share</th></tr></thead><tbody>${rows
			.map((l) => {
				const a = s.c[l.id] || [],
					n = sum(a);
				return `<tr class="${n ? '' : 'z'}"><th>${esc(l.name)}</th>${SH.map((_, k) => `<td class="n ${a[k] ? 'on' : ''}" style="--h:${ht(a[k]) || '0%'}">${a[k] || ''}</td>`).join('')}<td class="t">${n || ''}</td><td class="p">${n ? `<i style="width:${(n / mx) * 130}pt"></i>${pct(n, t)}` : ''}</td></tr>`;
			})
			.join('')}</tbody>
  <tfoot><tr><th>Total</th>${by.map((v) => `<td class="n">${v || ''}</td>`).join('')}<td class="t">${t}</td><td class="p"></td></tr><tr><td>Share of pebbles</td>${by.map((v) => `<td class="n">${v ? pct(v, t) : ''}</td>`).join('')}<td class="t"></td><td class="p"></td></tr>${s.remarks ? `<tr class="rm2"><td colspan="8"><div class="pr2"><h3>Remarks</h3><p>${esc(s.remarks).replace(/\n/g, '<br>')}</p></div></td></tr>` : ''}</tfoot></table></section>`;
	}
	function listOf() {
		const a = got(),
			n = a.reduce((x, s) => x + total(s), 0),
			many = shown().length > 1;
		return `<section class="ps"><table class="psl"><thead><tr class="hh"><td colspan="6">${PH('Samples', scopeName() + (S.f ? ', ' + ftxt() : ''))}<p>${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles</p></td></tr><tr><th>Sample number</th><th>Collected</th><th>Logged</th><th>Logged by</th><th class="r">Pebbles</th><th>Most common</th></tr></thead><tbody>${a
			.map((s) => {
				const t = total(s);
				return `<tr><th><b>${esc(s.no || 'Not numbered')}</b>${many ? `<br><span style="font-weight:400">${esc(s.project)}</span>` : ''}</th><td>${esc(s.coll)}</td><td>${esc(s.date)}</td><td>${esc(s.by)}</td><td class="r">${t}${tg(s) ? ' / ' + tg(s) : ''}</td><td>${
					top(s)
						.slice(0, 3)
						.map(([l, v]) => esc(l.name) + ' ' + pct(v, t))
						.join(', ') || 'Not started'
				}</td></tr>`;
			})
			.join('')}</tbody></table></section>`;
	}
	function sumOf() {
		MAP.m?.closePopup();
		const v = $('sumv').cloneNode(true),
			mp = v.querySelector('#mc');
		if (mp && !mp.hidden) {
			const w = mq('#mc').clientWidth,
				hh = mq('#mc').clientHeight,
				z = 700 / w;
			mp.style.cssText = `position:relative;overflow:hidden;width:${w}px;height:${hh}px;zoom:${z}`;
		} else v.querySelector('#map')?.remove();
		const c = v.querySelector('#cl');
		if (c) {
			const x = v.querySelector('#cmp'),
				h3 = c.closest('label').previousElementSibling;
			h3.textContent = (L(pickL)?.name || 'Lithology') + ' in each sample';
			c.closest('label').remove();
			x.previousElementSibling.classList.add('np');
		}
		v.querySelectorAll('.frw').forEach((x) => x.remove());
		v.querySelectorAll('p.dim').forEach((p) => /to open it\. What needs/.test(p.textContent) && p.remove());
		return `<section class="ps"><table class="pw1"><thead><tr class="hh"><td>${PH('Summary', scopeName() + (S.f ? ', ' + ftxt() : ''))}</td></tr></thead><tbody><tr><td>${v.outerHTML}</td></tr></tbody></table></section>`;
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
			const a = got().filter(total),
				s = cur(),
				k = S.samples.filter((x) => sel.has(x.uid)),
				n = (x) => (x === 1 ? '1 page' : x + ' pages');
			open(
				`<h2>Print</h2><div class="po"><button class="b p" id="p1">This sample<small>${esc(s.no || 'No sample number')}, 1 page</small></button>${k.length > 1 ? `<button class="b" id="p4">The ${k.length} samples you picked<small>${n(k.length)}, one for each</small></button>` : ''}<button class="b" id="p2" ${a.length ? '' : 'disabled'}>${which()}<small>${a.length ? `${S.f ? esc(ftxt()) + ': ' : ''}${n(a.length)}, one for each sample with pebbles counted` : 'No samples have pebbles counted yet'}</small></button></div><div class="row"><button class="b" id="p3">Cancel</button></div>`,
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
			`<ul class="hl"><li>Find the cell where the lithology and the shape meet. <b>On a phone,</b> each tap adds one pebble. <b>With a mouse,</b> a click selects the cell and a double-click adds one.</li><li><b>Fewer pebbles than the target?</b> Count what there is, then choose Mark as completed. The count becomes the full number for that sample, so it isn’t listed as unfinished. If you count more later, it goes up with them. Choose it again to undo it.</li><li><b>Delete a sample</b> with the trash can below Mark as completed. It asks first, and you can undo it.</li><li>Made a mistake? Use Undo, or choose −1 and do the same again. Choose +1 to keep counting.</li><li>Tap a lithology’s name for its description and to add a comment. Red text under a name means a note is still needed.</li><li>Tap the word under “Lithology” to sort the rows.</li></ul>`,
		],
		['shape', 'Shapes', `<ul class="hl">${SH.map((x, i) => `<li><b>${x}</b> ${SN[i].toLowerCase()}</li>`).join('')}</ul>`],
		[
			'proj',
			'Projects',
			`<ul class="hl"><li>Tap the project name at the top to switch. The sample list, Summary and printing then cover only that project.</li><li>To compare, tick two or more there and choose Show together, or pick All projects. Summary then puts them side by side.</li><li>Setup lists every project. Double-click one, or tap it on a phone, to change its name, prefix, target, default name and pebble size. The lithology list is shared by all of them.</li><li>Two projects can use the same sample numbers.</li><li>When a project is finished, tick it in the project list and choose Archive, or use Setup. That hides it but keeps every sample. In a Google Sheet, its rows move to the “Archived” tabs, so syncing stays quick.</li></ul>`,
		],
		[
			'move',
			'Moving between samples',
			`<ul class="hl"><li><b>On a computer:</b> pick a sample from the list on the left, or choose New sample at the top of it.</li><li><b>Order:</b> in Samples, sort the list or drag it into an order of your own. The list beside Count and the arrows follow it.</li><li><b>Filter:</b> in Samples, choose Filter to pick one or more people, and a month, a year or any two dates. Count, Summary, printing and CSV downloads then cover only those samples, until you choose Clear filter.</li><li><b>Hide:</b> the eye in Samples takes a sample out of Count, Summary, printing and CSV downloads without deleting it. It stays in the Samples list, fainter, so you can bring it back the same way. Hiding only applies on this device.</li><li>Export to Excel, the Google Sheet and the workbook always have everything, filtered and hidden samples included.</li><li><b>Open a sample from Samples:</b> double-click it, or tap it on a phone.</li><li><b>On a phone:</b> use the arrows at the bottom, or tap the sample number between them to jump to any sample. On the last sample the right arrow becomes a plus, which starts a new one.</li></ul>`,
		],
		[
			'nos',
			'New samples',
			`<ul class="hl"><li>In Setup, enter who’s logging, and every new sample in the project starts with that name. Leave it blank to copy the previous sample.</li><li>In Setup, set a prefix and new samples continue from it, such as TS-26-001, then TS-26-002.</li><li>Import samples, in Setup, adds many at once from pasted text, a range or a file. On a computer you can drop the file anywhere on the page.</li><li>An imported table can include coordinates, dates and more. Samples you already have keep their counts and only gain coordinates and collected dates.</li><li><b>Two dates:</b> Date collected usually comes from an import, and a column just called Date is read as that. Date logged fills in when you start counting. You can change either one on the Count page. Download sample file, in the same place, shows the columns.</li><li>To enter coordinates for one sample, ${DM.matches ? 'choose the pin beside the sample number on the Count page' : 'open Details on the Count page'}. UTM and latitude and longitude both work. Latitude and longitude are simpler if your samples cross zones.</li></ul>`,
		],
		['sum', 'Summary', `<p>Totals across every sample, one lithology compared between samples, and which samples need attention.</p>`],
		[
			'map',
			'The map',
			`<ul class="hl"><li>Summary has a map of the samples with coordinates. Pick a lithology, and the bigger and darker the dot, the more of it that sample has.</li><li>A dashed dot has fewer than 30 pebbles, so its share is less certain.</li><li>Tap a dot for its numbers, or to open the sample. On a phone, use Full screen to move around the map.</li><li>The background needs the internet. Without it, you get a plain grid with latitude and longitude. The street map comes from OpenStreetMap and the topographic one from Natural Resources Canada, and they can see which area you’re looking at. Choose Plain grid if that matters.</li></ul>`,
		],
		[
			'save',
			'Where samples are saved',
			`<p>Counts are kept on this device as you tap. That copy can be lost if the browser’s data is cleared, so also connect one of these, in Setup:</p><ul class="hl"><li><b>Google Sheet:</b> shares the same samples between your phone and laptop.</li><li><b>Excel file:</b> on a computer in Chrome or Edge, a workbook that saves as you count.</li></ul><p>Either one holds all your projects. Whichever you use, Export to Excel makes a copy of the projects you tick, in one file or a file each.</p><p>If two devices change the same sample before syncing, the newest version is kept. Pull down from the top to refresh.</p>`,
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
			`<p>These are for a computer. Press ${kb('?')} on any tab to see the ones for it, or use the keyboard button.</p>${keys()}`,
		],
		[
			'tips',
			'Tips',
			`<ul class="hl"><li><b>Sort the pebbles first.</b> Put each lithology in its own pile, type its code once, then press only the shape number for each pebble.</li><li><b>Use your own codes.</b> Change any lithology’s code in Setup to whatever you’ll remember.</li><li><b>Not sure what it is?</b> Tap the lithology’s name to see what it looks like and how to tell it from similar rocks.</li><li><b>Fill in Setup first.</b> Enter who’s logging, a sample prefix and the pebble size, and each new sample starts with them.</li><li><b>Have a list of samples already?</b> Use Import samples in Setup, so you never type a number.</li><li><b>Before you hand it in,</b> check Needs attention in Summary. It lists low counts, missing notes and duplicate numbers.</li><li><b>Looking for a trend?</b> Compare samples in Summary shows one lithology across every sample.</li><li><b>Keep a second copy.</b> Connect a Google Sheet, or download the Excel file at the end of each day.</li><li><b>Only need the numbers?</b> The download button beside Print, on the Count page, saves one sample or all of them as a CSV.</li></ul>`,
		],
	];
	function guide(to) {
		const s = GD();
		open(
			`<div class="dh"><button id="gm" aria-label="Contents" aria-expanded="false" aria-controls="gt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><div><h2>Guide</h2></div><button id="hx" aria-label="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="gw"><div id="gt" role="navigation" aria-label="Contents">${s.map((x) => `<button data-g="${x[0]}">${x[1]}</button>`).join('')}</div><div class="db" tabindex="-1">${s.map((x) => `<h3 id="gd-${x[0]}">${x[1]}</h3>${PM(x[2])}`).join('')}</div></div>`,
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
				pd = C.scrollTop <= 0 && e.target.tagName !== 'TEXTAREA' && !e.target.closest('.hd') ? 1 : 0;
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
					keepPlace();
					return location.reload();
				}
				was = t;
			} catch {}
		await new Promise((r) => setTimeout(r, Math.max(0, 400 - (Date.now() - t0))));
		go(view);
		status();
		toast(S.sh ? (gerr ? gerr + '.' : 'Synced with Google.') : 'Up to date.');
	}
	// where you were: the tab, how far down, and what was open. This tab's own memory comes first. The device's covers a phone
	// closing the app in the background, and is let go after half a day so a new day starts on Count.
	const PLACE = 'pebble-place',
		keepPlace = () => {
			if (!S) return;
			const t = JSON.stringify({
				v: view,
				y: $('scr').scrollTop,
				l: $('sdl').scrollTop,
				ed,
				pk: pickL,
				mo: $('meta').classList.contains('open'),
				t: Date.now(),
			});
			for (const s of [() => sessionStorage, () => localStorage])
				try {
					s().setItem(PLACE, t);
				} catch {}
		};
	function toPlace() {
		let p;
		for (const s of [() => sessionStorage, () => localStorage])
			try {
				p ||= JSON.parse(s().getItem(PLACE));
			} catch {}
		if (!p || Date.now() - p.t > 432e5 || !VN[p.v]) return;
		if (p.ed === null || PJ(p.ed)) ed = p.ed;
		if (L(p.pk)) pickL = p.pk;
		$('meta').classList.toggle('open', !!p.mo);
		go(p.v);
		const C = $('scr'),
			put = () => {
				C.scrollTop = p.y;
				$('sdl').scrollTop = p.l;
			};
		put();
		const at = C.scrollTop;
		if (document.readyState !== 'complete')
			addEventListener(
				'load',
				() =>
					requestAnimationFrame(() => {
						if (view === p.v && C.scrollTop === at) put();
					}),
				{ once: true },
			);
	} // once fonts and the map are in, unless you've moved
	addEventListener('pagehide', keepPlace);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) keepPlace();
	});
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
		toPlace();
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
