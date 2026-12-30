const $ = (i) => document.getElementById(i),
	escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const mouseDesktop = matchMedia('(min-width:900px) and (pointer:fine)'),
	wideScreen = matchMedia('(min-width:900px)'),
	sidePanelScreen = matchMedia('(min-width:1120px)'); // desktop: sample list on the left; then the breakdown on the right
// a message about one field goes right under it, until the field is changed
const fieldError = (f, m) => {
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
let toastTimer;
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
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => (T.hidden = true), lab ? 12000 : 5000);
};
const signKey = (n) => `<span class="pm">${n < 0 ? '−' : '+'}1</span>`,
	markSigns = (t) => t.replace(/[−+]1(?!\d)/g, (x) => signKey(x === '+1' ? 1 : -1));
const IS_MAC = /Mac/.test(navigator.platform),
	MOD_KEY = IS_MAC ? 'Cmd' : 'Ctrl',
	keyCaps = (...k) => k.map((x) => (x === ' ' ? ' ' : `<kbd class="k">${x}</kbd>`)).join('');
// says what each shortcut does right now, with −1 or +1 chosen
const KEYS_OR = ' <span class="kor">or</span> ';
/* date: typed as yyyy-mm-dd, or picked from the calendar */
const isDate = (v) =>
	/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(new Date(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const iconSvg = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const nextNumber = (n) => {
	const m = n.match(/^(.*?)(\d+)(\D*)$/);
	return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') + m[3] : '';
};
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ICON_TRASH =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4h5v3M6.500 7l.8 13h9.400l.8-13M10.300 11v5.500M13.700 11v5.500" stroke-linecap="round"/></svg>',
	ICON_HIDE =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M9.500 5.800A9 9 0 0 1 12 5.500c5 0 8 4 9 6.500a12 12 0 0 1-2.500 3.700M6.300 7.600A12 12 0 0 0 3 12c1 2.500 4 6.500 9 6.500a9 9 0 0 0 4-1M10 10.200a2.800 2.800 0 0 0 3.900 3.900" stroke-linecap="round"/></svg>',
	ICON_SHOW =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c1-2.500 4-6.500 9-6.500s8 4 9 6.500c-1 2.500-4 6.500-9 6.500S4 14.500 3 12zM12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z" stroke-linecap="round"/></svg>',
	ICON_ARCHIVE =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 4.500h17V9h-17zM5 9v10.500h14V9M10 13h4" stroke-linecap="round"/></svg>',
	ICON_UNDO =
		'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5L4 9.500 8.500 14M4.500 9.500H14a5 5 0 0 1 0 10h-3.500" stroke-linecap="round"/></svg>',
	ICON_CLOSE = '<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/></svg>';
const parseCsv = (t) => {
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
const toIsoDate = (v) =>
	v instanceof Date
		? v.toISOString().slice(0, 10)
		: /^\d{4}-\d\d-\d\d/.test(v)
			? String(v).slice(0, 10)
			: v && /\d/.test(v) && !isNaN(new Date(v))
				? new Date(new Date(v) + ' UTC').toISOString().slice(0, 10)
				: '';
const safeFileName = (n) =>
	n
		.replace(/[^\p{L}\p{N} ._-]+/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/\.+$/, '');
const ICON_PENCIL =
	'<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/></svg>';
/* ---------- Excel: Samples + Counts are the data; the other sheets are formulas on top ---------- */
const columnLetter = (n) => {
	let s = '';
	for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
	return s;
};
