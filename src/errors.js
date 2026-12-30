// If something goes wrong that nothing else has dealt with: says so, says the counts are safe, and offers the
// details to pass on. If the tool can't even start, it gives a way to get the samples out.
let hasStarted = false,
	lastErrorShown = 0;

function reportProblem(problem) {
	const what = String(problem?.message || problem || '');
	// Not the tool's: a browser's note about resizing, and scripts added by an extension
	if (/ResizeObserver|^Script error/i.test(what) || /extension:\/\//.test(problem?.stack || '')) return;
	const details = [`Pebble counter ${VERSION}`, new Date().toISOString(), navigator.userAgent, what, problem?.stack || ''].join('\n');
	if (!hasStarted) return showRescue(details);
	if (Date.now() - lastErrorShown < 60000) return;
	lastErrorShown = Date.now();
	toast('Something went wrong. Your counts are saved. If it keeps happening, reload the page.', 'Copy details', () =>
		navigator.clipboard?.writeText(details).then(
			() => toast('Copied. Paste it to whoever looks after this tool.'),
			() => toast('Copying was blocked.'),
		),
	);
}
function showRescue(details) {
	document.documentElement.classList.add('ready');
	const saved = readLocal(),
		page = document.createElement('main');
	page.id = 'rescue';
	page.innerHTML = `<h1>The Pebble counter couldn’t start</h1><p>${saved ? 'Your samples are still on this device. Download a copy before trying anything else.' : 'Reloading the page may fix it.'}</p><p><button class="b p" id="rs1">Reload</button> ${saved ? '<button class="b" id="rs2">Download my samples</button>' : ''}</p><details><summary>Details, for whoever looks after this tool</summary><pre></pre></details>`;
	page.querySelector('pre').textContent = details;
	document.body.replaceChildren(page);
	$('rs1').onclick = () => location.reload();
	if (saved)
		$('rs2').onclick = () => {
			const a = document.createElement('a');
			a.href = URL.createObjectURL(new Blob([saved], { type: 'application/json' }));
			a.download = 'Pebble counter samples.json';
			a.click();
		};
}
addEventListener('error', (e) => reportProblem(e.error || e.message));
addEventListener('unhandledrejection', (e) => reportProblem(e.reason));
