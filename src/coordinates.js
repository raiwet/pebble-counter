// Coordinates: reading them however they were typed, and turning them into latitude and longitude for the map.

/* coordinates, kept as they were typed: x is easting or longitude, y is northing or latitude, z is the UTM zone (blank for latitude and longitude), d the datum */
const DATUMS = ['NAD83', 'WGS84', 'NAD27'],
	parseCoordinate = (v) => {
		let t = String(v ?? '')
				.trim()
				.replace(/[\s,°]|m$/gi, ''),
			g = /[WS]$/i.test(t);
		t = t.replace(/[NSEW]$/i, '').replace('−', '-');
		return t && !isNaN(t) ? (g ? '-' + t.replace('-', '') : t) : null;
	};
// 13, 13N and 13V are all zone 13 north. The letters C to M, and S, are the southern half.
const parseZone = (v) => {
	const m = String(v ?? '')
		.trim()
		.toUpperCase()
		.match(/(\d{1,2})\s*([A-Z]?)/);
	return m && +m[1] > 0 && +m[1] < 61 ? +m[1] + (/[C-MS]/.test(m[2]) ? 'S' : 'N') : '';
};
// Some exports put the zone in the datum column: 13V, NAD83 13V, WGS84 UTM Zone 13N
const splitDatum = (v) => {
	const t = String(v ?? '').trim(),
		m =
			t.match(/^(?:(.*?)[\s,/]+)??(?:utm\s*)?(?:zone\s*)?(\d{1,2})\s*([C-HJ-NP-X])$/i) ||
			t.match(/^(?:(.*?)[\s,/]+)??(?:utm\s*)?zone\s*(\d{1,2})()$/i) ||
			t.match(/^()(\d{1,2})()$/);
	return m && parseZone(m[2] + m[3]) ? [(m[1] || '').replace(/[\s,/]*\butm$/i, '').trim(), m[2] + m[3]] : [t, ''];
};
// latitude or longitude as decimal degrees, or degrees, minutes and seconds
const parseDegrees = (v) => {
	const t = String(v ?? '')
			.trim()
			.replace('−', '-'),
		p = t.match(
			/^([NSEW])?\s*(-?\d{1,3})\s*[°ºd\s:]\s*(\d{1,2}(?:\.\d+)?)\s*(?:['′’m:\s]\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:["″”s]|'')?)?)?\s*([NSEW])?$/i,
		);
	if (!p || +p[3] >= 60 || +(p[4] || 0) >= 60) return parseCoordinate(v);
	const n = Math.abs(+p[2]) + p[3] / 60 + (p[4] || 0) / 3600;
	return (p[2][0] === '-' || /[SW]/i.test(p[1] || p[5] || '') ? '-' : '') + String(+n.toFixed(6));
};
function makeCoordinates(x, y, z, d) {
	const f = z === undefined ? parseDegrees : parseCoordinate,
		a = f(x),
		b = f(y);
	if (a === null || b === null) return null;
	d = String(d || '').trim() || 'NAD83';
	if (z !== undefined) {
		const k = parseZone(z);
		return k && +a >= 1e5 && +a <= 9e5 && +b >= 0 && +b <= 1e7 ? { x: a, y: b, z: k, d } : null;
	}
	return Math.abs(b) <= 90 && Math.abs(a) <= 180 ? { x: a, y: b, z: '', d } : null;
}
const coordinatesLabel = (g) => (g ? (g.z ? `${g.x} E, ${g.y} N, zone ${g.z}, ${g.d}` : `${g.y}, ${g.x}, ${g.d}`) : '');
const coordinateSystem = (g) => (g ? (g.z ? `${g.d} UTM ${g.z}` : `${g.d} latitude/longitude`) : ''),
	fromCoordinateSystem = (x, y, t) => {
		const m = String(t || '').match(/^(.*?)\s*(?:UTM\s*(\d+\s*[NS]?)|lat.*)$/i);
		return m ? makeCoordinates(x, y, m[2], m[1]) : undefined;
	};
const lastCoordinates = (p, not, z) =>
	state.samples.filter((s) => s.geo && (!z || s.geo.z) && s !== not && s.project === p).sort((a, b) => b.u - a.u)[0]?.geo;
function openCoordinates() {
	const s = currentSample(),
		g = s.geo,
		b = g || lastCoordinates(s.project, s);
	let utm = b ? !!b.z : true;
	openDialog(`<h2>Coordinates</h2><p class="dim">${escapeHtml(s.no || 'This sample')}. To add many at once, import a list in Setup.</p><div class="sg" role="group" aria-label="Kind of coordinates"><button data-gk="1">UTM</button><button data-gk="">Latitude, longitude</button></div>
  <div class="fg" id="gu"><label>Easting (m)<input id="gx" inputmode="decimal" autocomplete="off" value="${g?.z ? escapeHtml(g.x) : ''}"></label><label>Northing (m)<input id="gy" inputmode="decimal" autocomplete="off" value="${g?.z ? escapeHtml(g.y) : ''}"></label><label>Zone<input id="gz" autocomplete="off" placeholder="For example 13V" value="${escapeHtml(b?.z || lastCoordinates(s.project, s, 1)?.z || '')}"></label></div>
  <div class="fg" id="gl"><label>Latitude<input id="ga" autocomplete="off" placeholder="For example 55.1234" value="${g && !g.z ? escapeHtml(g.y) : ''}"></label><label>Longitude<input id="go" autocomplete="off" placeholder="For example -105.1234" value="${g && !g.z ? escapeHtml(g.x) : ''}"></label></div>
  <label style="margin-top:12px">Datum<select id="gd">${[...new Set([...DATUMS, b?.d].filter(Boolean))].map((d) => `<option ${d === (b?.d || 'NAD83') ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}</select></label><p id="ge" role="status" style="color:var(--red);font-weight:600"></p>
  <div class="row"><button class="b p" id="gk">Save</button>${g ? '<button class="b" id="gr">Remove</button>' : ''}<button class="b" id="gc">Cancel</button></div>`);
	const kind = () => {
		$('gu').hidden = !utm;
		$('gl').hidden = utm;
		dialog.querySelectorAll('[data-gk]').forEach((x) => x.setAttribute('aria-pressed', !!x.dataset.gk === utm));
	};
	kind();
	dialog.querySelectorAll('[data-gk]').forEach(
		(x) =>
			(x.onclick = () => {
				utm = !!x.dataset.gk;
				$('ge').textContent = '';
				kind();
			}),
	);
	$('gc').onclick = closeDialog;
	const put = (v) => {
		const was = s.geo;
		if (v) s.geo = v;
		else delete s.geo;
		touchSample(s);
		closeDialog();
		renderSampleBar();
		toast(v ? 'Coordinates saved.' : 'Coordinates removed.', 'Undo', () => {
			if (was) s.geo = was;
			else delete s.geo;
			touchSample(s);
			renderSampleBar();
		});
	};
	if ($('gr')) $('gr').onclick = () => put(null);
	$('gk').onclick = () => {
		const v = utm
			? makeCoordinates($('gx').value, $('gy').value, $('gz').value, $('gd').value)
			: makeCoordinates($('go').value, $('ga').value, undefined, $('gd').value);
		if (v) return put(v);
		$('ge').textContent = utm
			? !parseZone($('gz').value)
				? 'Enter a zone from 1 to 60.'
				: 'Check the numbers. An easting is usually 6 digits and a northing 7.'
			: 'Check the numbers. Latitude goes from -90 to 90 and longitude from -180 to 180. West is negative.';
	};
	if (matchMedia('(pointer:fine)').matches) $(utm ? 'gx' : 'ga').focus();
}
$('geo').onclick = $('geo2').onclick = openCoordinates;
/* where a sample is, as latitude and longitude on WGS84. UTM is worked back from its zone, and NAD27 is shifted with
   Canada's average values, which is good to about 20 m. NAD83 and WGS84 are within a metre or two, so they're treated alike. */
function toLatLon(g) {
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
