// The list of keyboard and mouse shortcuts.

const shortcutList = (v) => {
	const a = signKey(stepSize),
		b = signKey(-stepSize),
		pr = inClaude ? [] : [[keyCaps(MOD_KEY, 'P'), 'Print']];
	return [
		[
			'count',
			'Counting',
			[
				[keyCaps('G', 'R', 'A', ' ', '3'), a + ' by name or code, then shape'],
				[keyCaps('3'), a + ' to the same lithology again'],
				[keyCaps('Shift', '3'), b + ' instead'],
				[keyCaps('Enter'), a + ' to the selected cell'],
				[keyCaps('Shift', 'Enter'), b + ' to the selected cell'],
				[keyCaps(MOD_KEY, 'Z'), 'Undo'],
			],
		],
		[
			'count',
			'Mouse',
			[
				['Double-click', a + ' to a cell'],
				['Double right-click', b + ' to a cell'],
				['Double-click a name', 'Its description and comment'],
				['Drag a side line', 'Resize that side. Double-click resets it'],
				[keyCaps('Shift') + ' click', b + ' to a cell'],
			],
		],
		[
			'count',
			'Moving around',
			[
				[keyCaps('←', '↑', '↓', '→'), 'Move around the table'],
				[keyCaps(MOD_KEY, '↑', ' ', MOD_KEY, '↓').replace('</kbd> <', '</kbd>' + KEYS_OR + '<'), 'Change sample'],
				[keyCaps(MOD_KEY, 'Enter'), 'Mark as completed, or undo that'],
				[keyCaps('Esc'), 'Leave the table, or clear the search'],
			],
		],
		[
			'count',
			'Sample list',
			[
				[keyCaps('Shift') + KEYS_OR + keyCaps(MOD_KEY) + ' click', 'Pick several samples'],
				[keyCaps(MOD_KEY, 'A'), 'Pick them all'],
				[keyCaps('Delete'), 'Delete the ones picked'],
			],
		],
		[
			'setup',
			v ? 'Lithology order' : 'Lithology order, in Setup',
			[
				['Drag a handle', 'Move that lithology, or all the picked ones'],
				[keyCaps(MOD_KEY) + ' click', 'Pick several. They drop in the order you picked them'],
				[keyCaps('Shift') + ' click', 'Pick everything in between'],
				[keyCaps('↑') + KEYS_OR + keyCaps('↓'), 'Move it with the keyboard, from its handle'],
				[keyCaps('Space'), 'Pick it with the keyboard, from its handle'],
				[keyCaps('Esc'), 'Let go of the picked ones, or cancel a drag'],
			],
		],
		[
			'samples',
			v ? 'Sample order' : 'Sample order, in Samples',
			[
				['Drag a handle', 'Move that sample, or all the picked ones'],
				[keyCaps(MOD_KEY) + ' click', 'Pick several. They drop in the order you picked them'],
				[keyCaps('Shift') + ' click', 'Pick everything in between'],
				[keyCaps('↑') + KEYS_OR + keyCaps('↓'), 'Move it with the keyboard, from its handle'],
				[keyCaps('Space'), 'Pick it with the keyboard, from its handle'],
				[keyCaps('Esc'), 'Let go of the picked ones, or cancel a drag'],
			],
		],
		[
			'',
			v ? 'On every tab' : 'Everywhere',
			[['Drop a file', 'Import samples from it'], ...pr, [keyCaps('?'), 'Show shortcuts for the tab you’re on']],
		],
	]
		.filter((x) => !v || !x[0] || x[0] === v)
		.map(
			([, t, x]) => `<div class="ks1"><h4>${t}</h4><dl class="kb">${x.map((y) => `<dt>${y[0]}</dt><dd>${y[1]}</dd>`).join('')}</dl></div>`,
		)
		.join('');
};
const VIEW_NAMES = { count: 'Count', samples: 'Samples', summary: 'Summary', setup: 'Setup' };
const openShortcuts = () => {
	openDialog(
		`<div class="dh"><div><h2>Shortcuts</h2><p class="dim" style="margin:0">${VIEW_NAMES[currentView]}</p></div><button id="kx" aria-label="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="db kbs ${currentView === 'count' ? '' : 'one'}" tabindex="-1">${shortcutList(currentView)}</div><div class="df"><button class="b" id="kg">View all shortcuts</button><button class="b p" id="kc">Done</button></div>`,
		1,
	);
	dialog.classList.toggle('wd', currentView === 'count');
	dialog.querySelector('.db').focus();
	$('kx').onclick = $('kc').onclick = closeDialog;
	$('kg').onclick = () => openGuide('keys');
};
document.addEventListener(
	'keydown',
	(e) => {
		if (e.key !== '?' || dialog.open || (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !(e.target === $('q') && !$('q').value))) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		openShortcuts();
	},
	true,
);
document.querySelectorAll('.ksb').forEach((b) => (b.onclick = openShortcuts));
