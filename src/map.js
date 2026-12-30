// The map in Summary: a dot for each sample, sized and shaded by its share of one lithology.

let mapLithId = '';
/* ---------- map: a dot for each sample, by its share of one lithology ---------- */
const MAP_BACKGROUNDS = {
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
const FEW_PEBBLES = 30,
	sampleMap = { el: document.createElement('section'), m: null, base: '', seen: '' };
let onMapLithologyChange = () => {};
sampleMap.el.id = 'map';
sampleMap.el.innerHTML =
	'<h3>Map</h3><div class="mh"><label>Lithology<select id="ml"></select></label><label>Background<select id="mb">' +
	Object.entries(MAP_BACKGROUNDS)
		.map(([k, v]) => `<option value="${k}">${v.n}</option>`)
		.join('') +
	'</select></label><button class="b" id="mf">Full screen</button></div><p class="mt"></p><div id="mc"></div><div class="lg"></div><p class="dim mn" role="status" hidden></p><p class="dim miss"></p>';
const inMap = (s) => sampleMap.el.querySelector(s),
	wantedBackground = () => {
		try {
			const b = localStorage.getItem('pebble-map');
			return MAP_BACKGROUNDS[b] ? b : 'osm';
		} catch {
			return 'osm';
		}
	};
// lines of latitude and longitude with their values, for when there's no background
function drawGridLines() {
	const F = window.L,
		m = sampleMap.m,
		g = sampleMap.grid;
	g.clearLayers();
	if (sampleMap.base !== 'grid') return;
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
function setBackground(k, say = '') {
	const F = window.L,
		m = sampleMap.m;
	sampleMap.tiles?.remove();
	sampleMap.tiles = null;
	clearTimeout(sampleMap.wait);
	if (k !== 'grid' && !navigator.onLine) {
		k = 'grid';
		say = 'There’s no internet connection, so this is a plain grid. The map comes back when you’re online.';
	}
	sampleMap.base = k;
	inMap('#mc').classList.toggle('gridm', k === 'grid');
	const n = inMap('.mn');
	n.hidden = !say;
	n.textContent = say;
	drawGridLines();
	if (k === 'grid') return;
	const B = MAP_BACKGROUNDS[k],
		t = (sampleMap.tiles = B.wms ? F.tileLayer.wms(B.u, B.o) : F.tileLayer(B.u, B.o));
	let ok = 0,
		bad = 0;
	const fail = () => {
		if (ok || sampleMap.tiles !== t) return;
		k === 'osm'
			? setBackground('grid', 'The street map isn’t loading, so this is a plain grid.')
			: setBackground('osm', 'The topographic map isn’t loading, so this is the street map.');
	};
	t.on('tileload', () => {
		ok++;
		clearTimeout(sampleMap.wait);
	});
	t.on('tileerror', () => {
		if (++bad >= 4) fail();
	});
	sampleMap.wait = setTimeout(fail, 15000);
	t.addTo(m).bringToBack();
}
const dotStyle = (p, few, mx) => {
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
	const E = sampleMap.el,
		all = visibleSamples(),
		at = ss.map((s) => [s, toLatLon(s.geo)]).filter((x) => x[1]),
		none = all.filter((s) => !toLatLon(s.geo)),
		F = window.L;
	sampleMap.args = [ss, li];
	const show = at.length > 0;
	for (const q of ['.mh', '.mt', '#mc', '.lg']) inMap(q).hidden = !show;
	inMap('.mn').hidden = inMap('.mn').hidden || !show;
	inMap('.miss').hidden = !none.length;
	inMap('.miss').textContent = !show
		? `Samples with coordinates show here on a map. ${wideScreen.matches ? 'Choose the pin on the Count page' : 'Open Details on the Count page'} to enter them, or import a list in Setup.`
		: `${none.length} sample${none.length === 1 ? ' has' : 's have'} no coordinates: ${none
				.slice(0, 12)
				.map((s) => s.no || 'no number')
				.join(', ')}${none.length > 12 ? ` and ${none.length - 12} more` : ''}.`;
	if (!show) return;
	if (!F) {
		inMap('.mt').textContent = 'The map is loading…';
		if ((sampleMap.tries = (sampleMap.tries || 0) + 1) < 40)
			setTimeout(() => {
				if (currentView === 'summary' && sampleMap.args[0] === ss) drawMap(ss, li);
			}, 300);
		else inMap('.mt').textContent = 'The map part did not load. Go online and reopen the tool.';
		return;
	}
	if (!li.some((x) => x.l.id === mapLithId)) mapLithId = li[0].l.id;
	inMap('#ml').innerHTML = li
		.map((x) => `<option value="${escapeHtml(x.l.id)}" ${x.l.id === mapLithId ? 'selected' : ''}>${escapeHtml(x.l.name)}</option>`)
		.join('');
	if (!sampleMap.m) {
		const touch = matchMedia('(pointer:coarse)').matches,
			m = (sampleMap.m = F.map(inMap('#mc'), { scrollWheelZoom: false, dragging: !touch, zoomSnap: 0.5, worldCopyJump: true }));
		sampleMap.touch = touch;
		inMap('#mc').classList.toggle('nodrag', touch);
		m.attributionControl.setPrefix(false);
		F.control.scale({ imperial: false }).addTo(m);
		sampleMap.grid = F.layerGroup().addTo(m);
		sampleMap.dots = F.layerGroup().addTo(m);
		m.on('moveend', drawGridLines);
		m.on('click', () => m.scrollWheelZoom.enable());
		m.on('mouseout', () => {
			if (!E.classList.contains('fs')) m.scrollWheelZoom.disable();
		});
		m.setView([55, -105], 5);
		inMap('#mb').value = wantedBackground();
	}
	const m = sampleMap.m;
	m.invalidateSize(false);
	const sh = at
			.map(([s, p]) => {
				const t = pebbleTotal(s),
					n = sumCounts(s.c[mapLithId]);
				return { s, p, t, n, v: (n / t) * 100 };
			})
			.sort((a, b) => b.v - a.v),
		mx = Math.max(...sh.map((x) => x.v), 1),
		f = (v) => (v < 10 && v % 1 ? v.toFixed(1) : Math.round(v)) + '%';
	const key = sh
		.map((x) => x.s.uid + x.p)
		.sort()
		.join();
	if (key !== sampleMap.seen) {
		sampleMap.seen = key;
		m.fitBounds(F.latLngBounds(sh.map((x) => x.p)), { padding: [42, 42], maxZoom: 12, animate: false });
	}
	if (!sampleMap.base) setBackground(wantedBackground());
	else drawGridLines();
	inMap('.mt').textContent = `${findLithology(mapLithId).name}, as a share of each sample’s pebbles`;
	sampleMap.dots.clearLayers();
	const many = shownProjects().length > 1;
	for (const x of sh) {
		const c = F.circleMarker(x.p, dotStyle(x.v, x.t < FEW_PEBBLES, mx)).addTo(sampleMap.dots);
		c.bindTooltip(escapeHtml(x.s.no || 'No number') + ', ' + f(x.v), { direction: 'top', offset: [0, -c.options.radius] });
		c.bindPopup(
			() =>
				`<b>${escapeHtml(x.s.no || 'No number')}</b>${many ? `<br>${escapeHtml(x.s.project)}` : ''}<p>${escapeHtml(findLithology(mapLithId).name)}: <b>${f(x.v)}</b> (${x.n} of ${x.t})</p><p class="dim">${topLithologies(
					x.s,
				)
					.slice(0, 3)
					.map(([l, v]) => escapeHtml(l.name) + ' ' + Math.round((v / x.t) * 100) + '%')
					.join(
						', ',
					)}</p><p class="dim">${x.p.map((v) => v.toFixed(5)).join(', ')}</p><button class="b" data-ms="${escapeHtml(x.s.uid)}">Open sample</button>`,
		);
	}
	const ic = (p, few) => {
		const o = dotStyle(p, few, mx),
			z = Math.ceil(o.radius * 2 + 4);
		return `<svg width="${z}" height="${z}" aria-hidden="true"><circle cx="${z / 2}" cy="${z / 2}" r="${o.radius}" fill="${o.fillColor}" fill-opacity="${o.fillOpacity}" stroke="light-dark(#191a1c,#f0eee8)" stroke-width="${o.weight}" ${few ? 'stroke-dasharray="3 3"' : ''}/></svg>`;
	};
	const st = mx >= 20 ? [mx, mx / 2, mx / 8] : [mx, mx / 3];
	inMap('.lg').innerHTML =
		st.map((v) => `<span>${ic(v)}${f(v)}</span>`).join('') +
		(sh.some((x) => !x.n) ? `<span>${ic(0)}None found</span>` : '') +
		(sh.some((x) => x.t < FEW_PEBBLES) ? `<span>${ic(mx / 3, 1)}Fewer than ${FEW_PEBBLES} pebbles, so less certain</span>` : '');
}
sampleMap.el.addEventListener('change', (e) => {
	if (e.target.id === 'ml') {
		mapLithId = e.target.value;
		onMapLithologyChange();
		drawMap(...sampleMap.args);
	} else if (e.target.id === 'mb') {
		try {
			localStorage.setItem('pebble-map', e.target.value);
		} catch {}
		setBackground(e.target.value);
	}
});
const setMapFullScreen = (on) => {
	const E = sampleMap.el;
	if (on) {
		sampleMap.hold = document.createElement('div');
		sampleMap.hold.style.height = E.offsetHeight + 'px';
		E.replaceWith(sampleMap.hold);
		document.body.append(E);
	} else sampleMap.hold.replaceWith(E);
	E.classList.toggle('fs', on);
	{
		const b = inMap('#mf');
		b.innerHTML = on ? ICON_CLOSE : 'Full screen';
		b.classList.toggle('ib', on);
		b.setAttribute('aria-label', on ? 'Close full screen' : 'Full screen');
	}
	const m = sampleMap.m;
	inMap('#mc').classList.toggle('nodrag', !on && sampleMap.touch);
	if (sampleMap.touch) m.dragging[on ? 'enable' : 'disable']();
	m.scrollWheelZoom[on ? 'enable' : 'disable']();
	m.invalidateSize();
	inMap('#mf').focus();
};
sampleMap.el.addEventListener('click', (e) => {
	if (e.target.closest?.('#mf')) return setMapFullScreen(!sampleMap.el.classList.contains('fs'));
	const u = e.target.dataset?.ms;
	if (!u) return;
	if (sampleMap.el.classList.contains('fs')) setMapFullScreen(false);
	sampleMap.m.closePopup();
	state.cur = u;
	saveState();
	showView('count');
});
addEventListener(
	'keydown',
	(e) => {
		if (e.key === 'Escape' && sampleMap.el.classList.contains('fs')) {
			e.stopPropagation();
			setMapFullScreen(false);
		}
	},
	true,
);
addEventListener('online', () => {
	if (sampleMap.m && sampleMap.base === 'grid' && wantedBackground() !== 'grid') setBackground(wantedBackground());
});
