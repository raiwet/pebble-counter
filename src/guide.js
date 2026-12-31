// The Guide. Its words are all here.

const guideSections = () => [
	[
		'count',
		'Counting',
		`<ul class="hl"><li>Find the cell where the lithology and the shape meet. <b>On a phone,</b> each tap adds one pebble. <b>With a mouse,</b> a click selects the cell and a double-click adds one.</li><li><b>Fewer pebbles than the target?</b> Count what there is, then choose Mark as completed. The count becomes the full number for that sample, so it isn’t listed as unfinished. If you count more later, it goes up with them. Choose it again to undo it.</li><li><b>Delete a sample</b> with the trash can below Mark as completed. It asks first, and you can undo it.</li><li>Made a mistake? Use Undo, or choose −1 and do the same again. Choose +1 to keep counting.</li><li>Double-click a lithology’s name, or tap it on a phone, for its description and to add a comment. Red text under a name means a note is still needed.</li><li>Tap the word under “Lithology” to sort the rows.</li></ul>`,
	],
	['shape', 'Shapes', `<ul class="hl">${SHAPE_CODES.map((x, i) => `<li><b>${x}</b> ${SHAPE_NAMES[i].toLowerCase()}</li>`).join('')}</ul>`],
	[
		'proj',
		'Projects',
		`<ul class="hl"><li>Tap the project name at the top to switch. The sample list, Summary and printing then cover only that project.</li><li>To compare, tick two or more there and choose Show together, or pick All projects. Summary then puts them side by side.</li><li>Setup lists every project. Double-click one, or tap it on a phone, to change its name, prefix, target, default name and pebble size. The lithology list is shared by all of them.</li><li>Two projects can use the same sample numbers.</li><li>When a project is finished, tick it in the project list and choose Archive, or use Setup. That hides it but keeps every sample. In a Google Sheet, its rows move to the “Archived” tabs, so syncing stays quick.</li></ul>`,
	],
	[
		'move',
		'Moving between samples',
		`<ul class="hl"><li><b>On a computer:</b> pick a sample from the list on the left, or choose New sample at the top of it.</li><li><b>Order:</b> in Samples, sort the list or drag it into an order of your own. The list beside Count, or the sample menu on a phone, follows it.</li><li><b>Filter:</b> in Samples, choose Filter to pick one or more people, and a month, a year or any two dates. Count, Summary, printing and CSV downloads then cover only those samples, until you choose Clear filter.</li><li><b>Hide:</b> the eye in Samples takes a sample out of Count, Summary, printing and CSV downloads without deleting it. It stays in the Samples list, fainter, so you can bring it back the same way. Hiding only applies on this device.</li><li>Export to Excel, the Google Sheet and the workbook always have everything, filtered and hidden samples included.</li><li><b>Open a sample from Samples:</b> double-click it, or tap it on a phone.</li><li><b>On a phone:</b> tap the menu button beside Undo. Pick a sample from the list, use the arrows below it to go up or down one, or tap New sample.</li></ul>`,
	],
	[
		'nos',
		'New samples',
		`<ul class="hl"><li>In Setup, enter who’s logging, and every new sample in the project starts with that name. Leave it blank to copy the previous sample.</li><li>In Setup, set a prefix and new samples continue from it, such as TS-26-001, then TS-26-002.</li><li>Import samples, in Setup, adds many at once from pasted text, a range or a file. On a computer you can drop the file anywhere on the page.</li><li>An imported table can include coordinates, dates and more. Samples you already have keep their counts and only gain coordinates and collected dates.</li><li><b>Two dates:</b> Date collected usually comes from an import, and a column just called Date is read as that. Date logged fills in when you start counting. You can change either one on the Count page. Download sample file, in the same place, shows the columns.</li><li>To enter coordinates for one sample, ${wideScreen.matches ? 'choose the pin beside the sample number on the Count page' : 'open Details on the Count page'}. UTM and latitude and longitude both work. Latitude and longitude are simpler if your samples cross zones.</li></ul>`,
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
		`<p>Counts are kept on this device as you tap. That copy can be lost if the browser’s data is cleared, so also connect one of these, in Setup:</p><ul class="hl"><li><b>Google Sheet:</b> shares the same samples between your phone and laptop.</li><li><b>Excel file:</b> on a computer in Chrome or Edge, a workbook that saves as you count.</li></ul><p>Either one holds all your projects. Whichever you use, Export to Excel makes a copy of the projects you tick, in one file or a file each.</p><p>Each sheet in the workbook is an Excel table, so your own formulas can use names. This adds up all the granite: <code>=SUMIFS(Counts[Total],Counts[Lithology],"Granite")</code></p><p>The tables are Samples, Counts, LithologyCounts, LithologyPercent and Lithologies. To keep your own formulas, put them in an exported copy: a connected Excel file is written again each time it saves.</p><p>If two devices change the same sample before syncing, the newest version is kept. Pull down from the top to refresh.</p>`,
	],
	...(inClaude
		? []
		: [
				[
					'print',
					'Printing',
					`<ul class="hl"><li><b>Count:</b> asks what to print each time. <b>This sample</b> is one page. <b>All samples</b> is one page for each sample that has pebbles counted, in the order of the list. On a computer, pick several in the list on the left to print only those.</li><li><b>Samples and Summary:</b> print the list or the statistics.</li></ul><p>To save a PDF, choose Save as PDF in the print window.</p>`,
				],
			]),
	...(inClaude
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
					`<p>Do this once, on a computer. It takes about five minutes. Your other devices then only need the connection link.</p><p>Give this tool a sheet of its own, not one that another tool uses.</p>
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
		`<ul class="hl"><li><b>iPhone:</b> open ${shortUrl} in Safari, tap Share, then Add to Home Screen.</li><li><b>Android:</b> open it in Chrome, tap the menu, then Add to Home screen.</li></ul><p>It then works without a connection. On an iPhone, removing the app can erase the samples saved in it, so sync or download them first.</p>`,
	],
	[
		'keys',
		'Shortcuts',
		`<p>These are for a computer. Press ${keyCaps('?')} on any tab to see the ones for it, or use the keyboard button.</p>${shortcutList()}`,
	],
	[
		'tips',
		'Tips',
		`<ul class="hl"><li><b>Sort the pebbles first.</b> Put each lithology in its own pile, type its code once, then press only the shape number for each pebble.</li><li><b>Use your own codes.</b> Change any lithology’s code in Setup to whatever you’ll remember.</li><li><b>Not sure what it is?</b> Double-click the lithology’s name, or tap it on a phone, to see what it looks like and how to tell it from similar rocks.</li><li><b>Fill in Setup first.</b> Enter who’s logging, a sample prefix and the pebble size, and each new sample starts with them.</li><li><b>Have a list of samples already?</b> Use Import samples in Setup, so you never type a number.</li><li><b>Before you hand it in,</b> check Needs attention in Summary. It lists low counts, missing notes and duplicate numbers.</li><li><b>Looking for a trend?</b> Compare samples in Summary shows one lithology across every sample.</li><li><b>Keep a second copy.</b> Connect a Google Sheet, or download the Excel file at the end of each day.</li><li><b>Only need the numbers?</b> The download button beside Print, on the Count page, saves one sample or all of them as a CSV.</li></ul>`,
	],
];
function openGuide(to) {
	const s = guideSections();
	openDialog(
		`<div class="dh"><button id="gm" aria-label="Contents" aria-expanded="false" aria-controls="gt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><div><h2>Guide</h2></div><button id="hx" aria-label="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="gw"><div id="gt" role="navigation" aria-label="Contents">${s.map((x) => `<button data-g="${x[0]}">${x[1]}</button>`).join('')}</div><div class="db" tabindex="-1">${s.map((x) => `<h3 id="gd-${x[0]}">${x[1]}</h3>${markSigns(x[2])}`).join('')}</div></div>`,
		1,
	);
	dialog.classList.add('gu');
	const B = dialog.querySelector('.db'),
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
	$('hx').onclick = closeDialog;
	B.focus();
	to ? at(to) : mark(s[0][0]);
	if ($('g-cp'))
		fetch(sheetScriptUrl())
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
	openGuide();
};
