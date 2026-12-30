// The part of Setup for connecting a Google Sheet or an Excel file.

const sheetIdFrom = (t) => (t.match(/\/d\/([\w-]{25,})/) || t.match(/^\s*([\w-]{25,})\s*$/) || [])[1];
let lastSaveSettingsKey = '',
	connectMethod = 'l';
let savePane = '';
function renderSaveSettings() {
	const def = document.querySelector('meta[name=pebble-sheet]')?.content,
		xl = !!window.ExcelJS || document.readyState !== 'complete';
	const xp = canLinkFile && (savePane || (linkedFile && !state.sh ? 'x' : 'g')) === 'x',
		other = xp
			? state.sh && 'You’re connected to a Google Sheet. Connecting a workbook replaces it. Your samples stay in both.'
			: linkedFile &&
				!state.sh &&
				`You’re saving to ${escapeHtml(linkedFile.name)}. Connecting a Google Sheet replaces it. Your samples stay in both.`;
	const H1 =
		`<div class="sec"><h3>Where samples are saved</h3><p class="dim">Every sample is on this device. Connect ${canLinkFile ? 'a Google Sheet or an Excel file' : 'a Google Sheet'} so all your projects are also kept somewhere safe.${canLinkFile || inClaude ? '' : ' On a computer, Chrome and Edge can save to an Excel file instead.'}</p>
  ${canLinkFile ? `<div class="sg" role="group" aria-label="Where to save"><button data-pn="g" aria-pressed="${!xp}">Google Sheet</button><button data-pn="x" aria-pressed="${xp}">Excel file</button></div>` : ''}${other ? `<p>${other}</p>` : ''}` +
		(xp
			? ''
			: `${
					state.sh
						? `<p>Connected. Samples sync a few seconds after you pause, when you open the tool, and when you pull down to refresh.${sheetError ? ` <b style="color:var(--red)">${escapeHtml(sheetError)}.</b>` : ''}</p>${state.sh.id ? `<p><a style="color:inherit" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/${escapeHtml(state.sh.id)}/edit">Open the sheet</a></p>` : ''}<div class="row"><button class="b p" id="g-s">Sync now</button>${state.sh.url ? '<button class="b" id="g-k">Copy connection link</button>' : ''}<button class="b" id="g-x">Disconnect</button></div>`
						: inClaude
							? `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="row">${def ? '<button class="b p" id="g-d">Connect my Pebble counts sheet</button>' : ''}</div><details><summary>Use a different sheet</summary><label>Google Sheet link<input id="g-l" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/…"></label><div class="row"><button class="b" id="g-j">Connect this sheet</button><button class="b" id="g-n">Create a new sheet</button></div></details>`
							: `<p>Use the same sheet on your phone and laptop and they share the same samples.</p><div class="sg" role="group" aria-label="How to connect"><button data-w2="l" aria-pressed="${connectMethod !== 'k'}">Connection link</button><button data-w2="k" aria-pressed="${connectMethod === 'k'}">Address and key</button></div>
      <div id="wl" ${connectMethod === 'k' ? 'hidden' : ''}><label>Connection link<input id="g-c" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${TOOL_URL}#connect=…"></label><p class="dim">One link with the address and key already in it. It’s in the sheet’s Connect tab.</p><div class="row"><button class="b p" id="g-j">Connect</button></div></div>
      <div id="wk" ${connectMethod === 'k' ? '' : 'hidden'}><label>Script address<input id="g-u" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label><label style="margin-top:8px">Key<input id="g-y" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="dim">The same details as the link, entered separately.</p><div class="row"><button class="b p" id="g-w">Connect</button></div></div>
      <button class="mr" id="g-h">How to set up a sheet</button>`
				}`) +
		(!xp
			? '</div>'
			: `${
					!xl
						? '<p>The Excel part did not load. Check your connection and reopen the tool.</p>'
						: `${linkedFile && filePermitted ? `<p>Connected to <b>${escapeHtml(linkedFile.name)}</b>.${fileError ? ' <b style="color:var(--red)">' + escapeHtml(fileError) + '.</b>' : ''}</p>` : '<p>Every sample saves into one workbook on this computer as you go. It isn’t shared with your phone.</p>'}
  <div class="row">${linkedFile ? `${filePermitted ? '<button class="b p" id="x-s">Save now</button>' : `<button class="b p" id="x-r">Reconnect ${escapeHtml(linkedFile.name)}</button>`}<button class="b" id="x-z">Disconnect</button>` : '<button class="b p" id="x-n">Create new file</button><button class="b" id="x-e">Connect existing file</button>'}</div>`
				}</div>`);
	$('sv').innerHTML = H1;
	lastSaveSettingsKey = saveSettingsKey();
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
				closeDialog();
				await linkFile(h);
				if (!fileError && state.sh) {
					state.sh = null;
					sheetError = '';
					clearTimeout(sheetTimer);
					saveState();
					renderStatus();
				}
				renderSaveSettings();
			} catch (e) {
				if (e.name !== 'AbortError') {
					console.warn(e);
					toast('Could not connect that file.');
				}
			}
		},
		types = [{ description: 'Excel workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }];
	on('x-r', async () => {
		try {
			filePermitted = (await linkedFile.requestPermission({ mode: 'readwrite' })) === 'granted';
		} catch {}
		renderStatus();
		if (filePermitted) {
			state.ch = Date.now();
			fileError = '';
			saveNow();
		}
	});
	document.querySelectorAll('[data-pn]').forEach(
		(b) =>
			(b.onclick = () => {
				savePane = b.dataset.pn;
				renderSaveSettings();
				document.querySelector(`[data-pn=${savePane}]`).focus();
			}),
	);
	on('x-z', () => {
		unlinkFile();
		renderStatus();
		renderSaveSettings();
		toast('Disconnected. Your samples are still on this device and in the file.');
	});
	on('x-s', () => {
		state.ch = Date.now();
		closeDialog();
		saveNow();
	});
	on('x-n', () => pick(() => showSaveFilePicker({ suggestedName: workbookName(), types })));
	on('x-e', () =>
		pick(async () => {
			const [h] = await showOpenFilePicker({ types });
			if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new DOMException('', 'AbortError');
			return h;
		}),
	);
	on('g-s', () => {
		closeDialog();
		syncSheet();
	});
	on('g-x', () => {
		state.sh = null;
		sheetError = '';
		clearTimeout(sheetTimer);
		saveState();
		renderStatus();
		closeDialog();
		toast('Disconnected. Your samples are still on this device and in the sheet.');
	});
	on('g-k', () =>
		copy(
			TOOL_URL + '#connect=' + state.sh.url.split('/').at(-2) + '.' + state.sh.key,
			'Link copied. Open it on your other device, or paste it into Setup there.',
		),
	);
	on('g-d', () => {
		closeDialog();
		toast('Connecting…');
		connectSheet({ id: def });
	});
	on('g-n', () => {
		closeDialog();
		toast('Creating the sheet…');
		const sh = { id: 'new' };
		connectSheet(sh, async () => {
			const id = deepFind(
				await callClaudeTool('Google Drive', 'create_file', {
					title: 'Pebble counts',
					contentMimeType: 'application/vnd.google-apps.spreadsheet',
				}),
				'id',
			);
			if (!id) throw Error('no id');
			sh.id = id;
			await claudeSheet.tabs(id, true);
		});
	});
	if (inClaude)
		on('g-j', () => {
			const id = sheetIdFrom($('g-l').value);
			if (!id) return toast('That is not a Google Sheet link.');
			closeDialog();
			toast('Connecting…');
			connectSheet({ id });
		});
	document.querySelectorAll('[data-w2]').forEach(
		(b) =>
			(b.onclick = () => {
				connectMethod = b.dataset.w2;
				document.querySelectorAll('[data-w2]').forEach((x) => x.setAttribute('aria-pressed', x === b));
				$('wl').hidden = connectMethod === 'k';
				$('wk').hidden = connectMethod !== 'k';
			}),
	);
	on('g-h', () => openGuide('g-setup'));
	if (!inClaude) {
		const go2 = (l) => {
			closeDialog();
			toast('Connecting…');
			connectSheet(l);
		};
		on('g-j', () => {
			const l = parseConnectionLink($('g-c').value.trim());
			if (!l) return toast('That does not look like a connection link. It has #connect= in it.');
			go2(l);
		});
		on('g-w', () => {
			const url = $('g-u').value.trim(),
				key = $('g-y').value.trim();
			if (!isScriptUrl(url)) return toast('The address should start with https://script.google.com/macros/s/ and end in /exec.');
			if (!key) return toast('Enter the key too. It is in the sheet’s Connect tab.');
			go2({ url, key });
		});
	}
}
