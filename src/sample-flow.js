// Starting, checking, completing and numbering samples.

function nextSampleNumber() {
	const pre = currentProject().prefix || '',
		pool = samplesInProject(state.cp);
	let no;
	if (pre) {
		const m = pool
			.map((s) => s.no.match(new RegExp('^' + escapeRegExp(pre) + '(\\d+)$', 'i')))
			.filter(Boolean)
			.sort((a, b) => b[1] - a[1])[0];
		no = m ? nextNumber(m[0]) : pre + '001';
	} else no = nextNumber((currentSample().project === state.cp ? currentSample() : pool.filter((s) => s.no).at(-1))?.no || '');
	while (no && pool.some((s) => s.no.toLowerCase() === no.toLowerCase())) no = nextNumber(no);
	return no;
}
function startSample() {
	const p = currentSample(),
		no = nextSampleNumber();
	if (state.f && !matchesFilter({ by: currentProject().by || p.by, date: today(), coll: '' })) {
		state.f = null;
		toast('Filter cleared, because the new sample doesn’t match it.');
	}
	const e = state.samples.find((s) => !isUsed(s)),
		s = e || newSample();
	Object.assign(s, { no, project: state.cp, by: currentProject().by || p.by, auto: 1 });
	state.samples = state.samples.filter((x) => x !== s);
	state.samples.push(s);
	state.cur = s.uid;
	touchSample(s);
	setStep(1);
	lastLithId = null;
	showView('count');
	$('scr').scrollTop = 0;
	saveNow();
}
// A completed sample's own count is its full number. Nothing else moves: the arrows, the list and New go to another sample.
const sampleProblems = (s) => {
	const w = [];
	if (!s.no) w.push('No sample number');
	if (isDuplicate(s)) w.push('Another sample has the same number');
	if (!pebbleTotal(s)) w.push('No pebbles counted');
	missingNotes(s).forEach((l) => w.push(`${l.name}: ${l.ask.toLowerCase()} not noted`));
	return w;
};
const completeSample = (s, then) => {
	const t = pebbleTotal(s);
	setCompleted(s, 1);
	then();
	toast(`${s.no || 'This sample'} is completed, with ${t} pebble${t === 1 ? '' : 's'}.`, 'Undo', () => {
		setCompleted(s, 0);
		if (!inScope(s)) showProjects([s.project]);
		state.cur = s.uid;
		showView('count');
	});
};
const checkThenLeave = (done) => {
	const s = currentSample(),
		t = pebbleTotal(s),
		T = targetOf(s),
		w = sampleProblems(s);
	if (!w.length && !isShort(s)) return done();
	if (!w.length) {
		openDialog(
			`<h2>Is that every pebble?</h2><p>${escapeHtml(s.no || 'This sample')} has ${t} of ${T}.</p><div class="row"><button class="b p" id="gy">Yes, mark as completed</button><button class="b" id="ga">No, finish it later</button></div>`,
		);
		$('gy').onclick = () => {
			closeDialog();
			completeSample(s, done);
		};
		$('ga').onclick = () => {
			closeDialog();
			done();
		};
		return;
	}
	if (isShort(s)) w.push(`${t} of ${T} pebbles counted`);
	openDialog(
		`<h2>Before you move on</h2><ul>${w.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Continue anyway</button></div>`,
	);
	$('gb').onclick = closeDialog;
	$('ga').onclick = () => {
		closeDialog();
		done();
	};
};
$('next').onclick = () => {
	const s = currentSample();
	if (s.all) {
		setCompleted(s, 0);
		renderCells();
		return toast('No longer marked as completed.');
	}
	if (!pebbleTotal(s)) return;
	const w = sampleProblems(s);
	if (!w.length) return completeSample(s, renderCells);
	openDialog(
		`<h2>Before you mark it completed</h2><ul>${w.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul><div class="row"><button class="b p" id="gb">Go back and fix</button><button class="b" id="ga">Mark as completed anyway</button></div>`,
	);
	$('gb').onclick = closeDialog;
	$('ga').onclick = () => {
		closeDialog();
		completeSample(s, renderCells);
	};
};
