// Switching tabs, refreshing, remembering where you were, and starting up. This goes last.

function showView(v) {
	$('pjn').textContent = scopeName();
	currentView = v;
	if (v !== 'setup') $('sv').innerHTML = '';
	for (const x of ['count', 'samples', 'summary', 'setup']) $('v-' + x).hidden = x !== v;
	$('nav').hidden = v !== 'count';
	document
		.querySelectorAll('nav button')
		.forEach((b) => (b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
	({ count: renderCount, samples: renderSamples, summary: renderSummary, setup: renderSetup })[v]();
}
$('home').onclick = () => {
	showView('count');
	$('scr').scrollTop = 0;
};
document.querySelector('nav').onclick = (e) => {
	const v = e.target.dataset.v;
	if (!v) return;
	const same = v === currentView;
	showView(v);
	if (!same) $('scr').scrollTop = 0;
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
			await refreshPage();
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
const isSite = !inClaude && /^http/.test(location.protocol);
const PAGE_FILES = ['./', 'assets/js/app.js', 'assets/js/lithologies.js', 'assets/css/style.css'];
let lastCode = null;
const fetchCode = () =>
	Promise.all(PAGE_FILES.map((f) => fetch(f, { cache: 'no-cache' }).then((x) => (x.ok ? x.text() : Promise.reject())))).then((t) =>
		t.join(),
	);
if (isSite)
	addEventListener('load', () =>
		setTimeout(
			() =>
				fetchCode().then(
					(t) => (lastCode = t),
					() => {},
				),
			1500,
		),
	);
async function refreshPage() {
	const t0 = Date.now();
	if (state.sh) await syncSheet();
	if (isSite && navigator.onLine)
		try {
			const t = await fetchCode();
			if (lastCode && t !== lastCode) {
				savePlace();
				return location.reload();
			}
			lastCode = t;
		} catch {}
	await new Promise((r) => setTimeout(r, Math.max(0, 400 - (Date.now() - t0))));
	showView(currentView);
	renderStatus();
	toast(state.sh ? (sheetError ? sheetError + '.' : 'Synced with Google.') : 'Up to date.');
}
// where you were: the tab, how far down, and what was open. This tab's own memory comes first. The device's covers a phone
// closing the app in the background, and is let go after half a day so a new day starts on Count.
const PLACE_KEY = 'pebble-place',
	savePlace = () => {
		if (!state) return;
		const t = JSON.stringify({
			v: currentView,
			y: $('scr').scrollTop,
			l: $('sdl').scrollTop,
			ed: openProjectName,
			pk: mapLithId,
			mo: $('meta').classList.contains('open'),
			t: Date.now(),
		});
		for (const s of [() => sessionStorage, () => localStorage])
			try {
				s().setItem(PLACE_KEY, t);
			} catch {}
	};
function restorePlace() {
	let p;
	for (const s of [() => sessionStorage, () => localStorage])
		try {
			p ||= JSON.parse(s().getItem(PLACE_KEY));
		} catch {}
	if (!p || Date.now() - p.t > 432e5 || !VIEW_NAMES[p.v]) return;
	if (p.ed === null || findProject(p.ed)) openProjectName = p.ed;
	if (findLithology(p.pk)) mapLithId = p.pk;
	$('meta').classList.toggle('open', !!p.mo);
	showView(p.v);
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
					if (currentView === p.v && C.scrollTop === at) put();
				}),
			{ once: true },
		);
} // once fonts and the map are in, unless you've moved
addEventListener('pagehide', savePlace);
document.addEventListener('visibilitychange', () => {
	if (document.hidden) savePlace();
});
async function startTool(fallback) {
	const damaged = await openSaved(fallback);
	settleState();
	placePanels();
	setStep(1);
	showView('count');
	renderStatus();
	syncIfVisible();
	if (canLinkFile)
		databaseRequest('readonly', (s) => s.get('x'))
			.then(async (h) => {
				if (!h) return;
				linkedFile = h;
				filePermitted = (await h.queryPermission({ mode: 'readwrite' })) === 'granted';
				renderStatus();
				if (filePermitted && hasUnsavedChanges()) saveNow();
			})
			.catch(() => {});
	restorePlace();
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
	hasStarted = true;
	if (damaged) sayDamaged(damaged);
	offerConnectionLink();
}
// Inside Claude the page can be swapped for a new version while it's open, and this carries the samples over
window.claude?.hot?.snapshot(() => state);
if (window.claude?.hot?.ready) window.claude.hot.ready(startTool);
else startTool(window.claude?.hot?.data);
