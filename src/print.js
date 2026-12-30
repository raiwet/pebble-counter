/* ---------- print: a page of its own for each view ---------- */
const printHeader = (t, sub) =>
	`<div class="ph">${$('ico').outerHTML.replace(' id="ico"', '')}<h1>${t}</h1><div><b>${escapeHtml(sub)}</b>Printed ${today()}</div></div>`;
const percentText = (v, t) => (t ? Math.round((v / t) * 100) + '%' : '');
function printSample(s) {
	const t = pebbleTotal(s),
		ht = heatScale(s),
		by = SHAPE_CODES.map((_, k) => Object.values(s.c).reduce((x, a) => x + a[k], 0)),
		rows = state.lith.filter((l) => l.name && (!l.off || sumCounts(s.c[l.id]))),
		mx = Math.max(1, ...rows.map((l) => sumCounts(s.c[l.id])));
	return `<section class="ps"><table class="pt ${rows.length > 25 ? 'tight' : ''}"><thead><tr class="hh"><td colspan="8">${printHeader('Pebble count', s.project || '')}<div class="pf"><div><span>Sample number</span><b>${escapeHtml(s.no || 'Not numbered')}</b></div><div><span>Date collected</span><b>${escapeHtml(s.coll || '–')}</b></div><div><span>Date logged</span><b>${escapeHtml(s.date || '–')}</b></div><div><span>Logged by</span><b>${escapeHtml(s.by || '–')}</b></div><div><span>Pebbles</span><b>${t}</b></div></div>${s.geo ? `<p style="margin:6pt 0 0">Coordinates: ${escapeHtml(coordinatesLabel(s.geo))}</p>` : ''}</td></tr><tr><th>Lithology</th>${SHAPE_CODES.map((x) => `<th class="n">${x}</th>`).join('')}<th class="t">Total</th><th class="p">Share</th></tr></thead><tbody>${rows
		.map((l) => {
			const a = s.c[l.id] || [],
				n = sumCounts(a);
			return `<tr class="${n ? '' : 'z'}"><th>${escapeHtml(l.name)}</th>${SHAPE_CODES.map((_, k) => `<td class="n ${a[k] ? 'on' : ''}" style="--h:${ht(a[k]) || '0%'}">${a[k] || ''}</td>`).join('')}<td class="t">${n || ''}</td><td class="p">${n ? `<i style="width:${(n / mx) * 130}pt"></i>${percentText(n, t)}` : ''}</td></tr>`;
		})
		.join('')}</tbody>
  <tfoot><tr><th>Total</th>${by.map((v) => `<td class="n">${v || ''}</td>`).join('')}<td class="t">${t}</td><td class="p"></td></tr><tr><td>Share of pebbles</td>${by.map((v) => `<td class="n">${v ? percentText(v, t) : ''}</td>`).join('')}<td class="t"></td><td class="p"></td></tr>${s.remarks ? `<tr class="rm2"><td colspan="8"><div class="pr2"><h3>Remarks</h3><p>${escapeHtml(s.remarks).replace(/\n/g, '<br>')}</p></div></td></tr>` : ''}</tfoot></table></section>`;
}
function printSampleList() {
	const a = visibleSamples(),
		n = a.reduce((x, s) => x + pebbleTotal(s), 0),
		many = shownProjects().length > 1;
	return `<section class="ps"><table class="psl"><thead><tr class="hh"><td colspan="6">${printHeader('Samples', scopeName() + (state.f ? ', ' + filterLabel() : ''))}<p>${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles</p></td></tr><tr><th>Sample number</th><th>Collected</th><th>Logged</th><th>Logged by</th><th class="r">Pebbles</th><th>Most common</th></tr></thead><tbody>${a
		.map((s) => {
			const t = pebbleTotal(s);
			return `<tr><th><b>${escapeHtml(s.no || 'Not numbered')}</b>${many ? `<br><span style="font-weight:400">${escapeHtml(s.project)}</span>` : ''}</th><td>${escapeHtml(s.coll)}</td><td>${escapeHtml(s.date)}</td><td>${escapeHtml(s.by)}</td><td class="r">${t}${targetOf(s) ? ' / ' + targetOf(s) : ''}</td><td>${
				topLithologies(s)
					.slice(0, 3)
					.map(([l, v]) => escapeHtml(l.name) + ' ' + percentText(v, t))
					.join(', ') || 'Not started'
			}</td></tr>`;
		})
		.join('')}</tbody></table></section>`;
}
function printSummary() {
	sampleMap.m?.closePopup();
	const v = $('sumv').cloneNode(true),
		mp = v.querySelector('#mc');
	if (mp && !mp.hidden) {
		const w = inMap('#mc').clientWidth,
			hh = inMap('#mc').clientHeight,
			z = 700 / w;
		mp.style.cssText = `position:relative;overflow:hidden;width:${w}px;height:${hh}px;zoom:${z}`;
	} else v.querySelector('#map')?.remove();
	const c = v.querySelector('#cl');
	if (c) {
		const x = v.querySelector('#cmp'),
			h3 = c.closest('label').previousElementSibling;
		h3.textContent = (findLithology(mapLithId)?.name || 'Lithology') + ' in each sample';
		c.closest('label').remove();
		x.previousElementSibling.classList.add('np');
	}
	v.querySelectorAll('.frw').forEach((x) => x.remove());
	v.querySelectorAll('p.dim').forEach((p) => /to open it\. What needs/.test(p.textContent) && p.remove());
	return `<section class="ps"><table class="pw1"><thead><tr class="hh"><td>${printHeader('Summary', scopeName() + (state.f ? ', ' + filterLabel() : ''))}</td></tr></thead><tbody><tr><td>${v.outerHTML}</td></tr></tbody></table></section>`;
}
let printReady = false;
const fillPrintArea = (h) => {
		$('print').innerHTML = h;
	},
	printPages = (h) => {
		fillPrintArea(h);
		printReady = true;
		window.print();
		setTimeout(() => (printReady = false), 1500);
	};
addEventListener('beforeprint', () => {
	if (!printReady)
		fillPrintArea(
			currentView === 'samples' ? printSampleList() : currentView === 'summary' ? printSummary() : printSample(currentSample()),
		);
}); // the browser's own Print
if (inClaude) document.querySelectorAll('.site').forEach((b) => b.remove());
else {
	$('ps').onclick = () => printPages(printSampleList());
	$('pv').onclick = () => printPages(printSummary());
	$('sdp').onclick = () =>
		printPages(
			state.samples
				.filter((s) => selectedIds.has(s.uid))
				.map(printSample)
				.join(''),
		);
	const ask = () => {
		const a = visibleSamples().filter(pebbleTotal),
			s = currentSample(),
			k = state.samples.filter((x) => selectedIds.has(x.uid)),
			n = (x) => (x === 1 ? '1 page' : x + ' pages');
		openDialog(
			`<h2>Print</h2><div class="po"><button class="b p" id="p1">This sample<small>${escapeHtml(s.no || 'No sample number')}, 1 page</small></button>${k.length > 1 ? `<button class="b" id="p4">The ${k.length} samples you picked<small>${n(k.length)}, one for each</small></button>` : ''}<button class="b" id="p2" ${a.length ? '' : 'disabled'}>${allSamplesLabel()}<small>${a.length ? `${state.f ? escapeHtml(filterLabel()) + ': ' : ''}${n(a.length)}, one for each sample with pebbles counted` : 'No samples have pebbles counted yet'}</small></button></div><div class="row"><button class="b" id="p3">Cancel</button></div>`,
		);
		const go2 = (x) => () => {
			closeDialog();
			printPages(x.map(printSample).join(''));
		};
		$('p1').onclick = go2([s]);
		$('p2').onclick = go2(a);
		$('p3').onclick = closeDialog;
		if ($('p4')) $('p4').onclick = go2(k);
	};
	$('pr').onclick = ask;
	addEventListener('keydown', (e) => {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && currentView === 'count' && !dialog.open) {
			e.preventDefault();
			ask();
		}
	});
}
