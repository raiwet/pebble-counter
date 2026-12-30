/* ---------- file link (Chrome and Edge, when opened as a file or site of its own) ---------- */
let linkedFile = null,
	filePermitted = false,
	fileModified = 0,
	fileBusy = false,
	fileAgain = false,
	fileError = '',
	fileTimer;
const canLinkFile = self === topWindow() && 'showSaveFilePicker' in window;
function topWindow() {
	try {
		return window.top;
	} catch {
		return null;
	}
}
const databaseRequest = (m, f) =>
	new Promise((y, n) => {
		const r = indexedDB.open('pebble-counter', 1);
		r.onupgradeneeded = () => r.result.createObjectStore('h');
		r.onerror = () => n(r.error);
		r.onsuccess = () => {
			try {
				const q = f(r.result.transaction('h', m).objectStore('h'));
				q.onsuccess = () => y(q.result);
				q.onerror = () => n(q.error);
			} catch (e) {
				n(e);
			}
		};
	});
const hasUnsavedChanges = () => state.ch > state.saved && state.samples.some(isUsed);
const saveSettingsKey = () => JSON.stringify([state.sh, sheetError, linkedFile?.name, filePermitted, fileError]);
function renderStatus() {
	let t;
	if (
		currentView === 'setup' &&
		!dialog.open &&
		$('sv').innerHTML &&
		saveSettingsKey() !== lastSaveSettingsKey &&
		!$('sv').contains(document.activeElement?.matches('input') ? document.activeElement : null)
	)
		renderSaveSettings();
	if (state.sh) t = sheetError ? sheetError : sheetBusy ? 'Syncing…' : state.sa >= state.ch ? 'Synced to Google' : 'Syncing soon';
	else
		t =
			linkedFile && !filePermitted
				? 'Reconnect ' + linkedFile.name
				: fileBusy
					? 'Saving…'
					: fileError
						? fileError
						: hasUnsavedChanges()
							? linkedFile
								? 'Saving soon'
								: 'Saved on this device only'
							: state.saved
								? linkedFile
									? 'Saved in ' + linkedFile.name
									: 'Up to date'
								: 'Nothing to save yet';
	$('xls').textContent = t + '.';
	const bad = state.sh ? sheetError : fileError || (linkedFile && !filePermitted);
	document.querySelector('nav [data-v=setup]').classList.toggle('al', !!bad);
}
function queueSave() {
	clearTimeout(sheetTimer);
	if (state.sh) sheetTimer = setTimeout(syncSheet, sheetError ? 30000 : 8000);
	clearTimeout(fileTimer);
	if (linkedFile && filePermitted) fileTimer = setTimeout(saveNow, fileError ? 10000 : 6000);
}
async function saveNow() {
	if (state.sh) syncSheet();
	if (!linkedFile || !filePermitted || (!hasUnsavedChanges() && !fileError)) return;
	if (fileBusy) {
		fileAgain = true;
		return;
	}
	clearTimeout(fileTimer);
	fileBusy = true;
	renderStatus();
	try {
		await excelReady();
		const f = await linkedFile.getFile();
		if (f.size && f.lastModified !== fileModified) {
			await mergeWorkbook(await f.arrayBuffer());
			if (currentView !== 'count') showView(currentView);
			else if (document.activeElement?.id?.startsWith('f-')) renderCells();
			else renderCount();
		}
		const at = state.ch,
			buf = await buildWorkbook().xlsx.writeBuffer(),
			w = await linkedFile.createWritable();
		await w.write(buf);
		await w.close();
		fileModified = (await linkedFile.getFile()).lastModified;
		state.saved = at;
		fileError = '';
		saveState();
	} catch (e) {
		console.warn(e);
		fileError = !linkedFile ? '' : e.message === 'not-ours' ? 'That file is not a pebble workbook' : 'Close the file in Excel to save';
	}
	fileBusy = false;
	renderStatus();
	if (fileAgain) {
		fileAgain = false;
		saveNow();
	} else if (fileError || hasUnsavedChanges()) queueSave();
}
async function linkFile(h) {
	linkedFile = h;
	filePermitted = true;
	fileModified = 0;
	fileError = '';
	state.ch = Date.now();
	try {
		await databaseRequest('readwrite', (s) => s.put(h, 'x'));
	} catch {}
	await saveNow();
	if (!fileError) toast('Connected. Counts now save to ' + h.name + ' by themselves.');
	else toast(fileError);
}
const unlinkFile = () => {
	linkedFile = null;
	filePermitted = false;
	fileError = '';
	clearTimeout(fileTimer);
	databaseRequest('readwrite', (s) => s.delete('x')).catch(() => {});
};
