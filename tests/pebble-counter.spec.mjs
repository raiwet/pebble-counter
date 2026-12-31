// The Pebble counter's tests
import { test, expect, sheet } from './.site/tests/kit/common.mjs';

const KEY = 'pebble-counter-v1';
const samples = page => page.evaluate(k => (JSON.parse(localStorage.getItem(k)) ?? { samples: [] }).samples.filter(s => s.no).map(s => [s.no, s.c, s.n]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), KEY);
const open = async (page, hash = '') => { await page.goto('./' + hash); await page.waitForSelector('.lr'); };
const tap = (page, lithology, shape) => page.dblclick(`button[aria-label^="${lithology}, ${shape},"]`);
const link = key => `#connect=test.${key}`;
async function connect(page, key) {
	await page.goto('./' + link(key));
	await page.click('#ly');
	await expect(page.locator('#xls')).toHaveText('Synced to Google.', { timeout: 15000 });
}
async function syncNow(page) {
	await page.click('nav [data-v=setup]');
	await page.click('#g-s');
	await page.waitForTimeout(400);
	await expect(page.locator('#xls')).toHaveText('Synced to Google.', { timeout: 15000 });
	await page.click('nav [data-v=count]');
}
const table = async name => { const all = await sheet.dump(); return all[name]?.cells || all[name]; };

test('counts, undoes and searches, by tap and by keyboard', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'TS-1');
	await tap(page, 'Granite', 'Sub-rounded');
	await page.click('#hd > div:nth-child(3)');
	await page.keyboard.type('gra3');
	await page.keyboard.type('4');
	await expect(page.locator('#tot')).toContainText('3');
	await page.click('#undo');
	await expect(page.locator('#tot')).toContainText('2');
	expect(await samples(page)).toEqual([['TS-1', { L8: [0, 0, 2, 0, 0] }, {}]]);
	await page.fill('#q', 'zebra');
	await expect(page.locator('#none')).toContainText('No lithology matches');
});

test('a prefix, a pasted range and undoing a delete', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=setup]');
	await page.fill('#prefix', 'TS-26-');
	await page.press('#prefix', 'Tab');
	await page.click('#imp');
	await page.fill('#it', '001 to 012');
	await page.click('#ia');
	expect((await samples(page)).length).toBe(12);
	await page.click('[data-d] >> nth=4');
	await page.click('#dn');  // it asks first
	expect((await samples(page)).length).toBe(12);
	await page.click('[data-d] >> nth=4');
	await page.click('#dy');
	expect((await samples(page)).map(s => s[0])).not.toContain('TS-26-005');
	await page.click('#toast button');
	expect((await samples(page))[4][0]).toBe('TS-26-005');
	await page.click('#add');
	await expect(page.locator('#f-no')).toHaveValue('TS-26-013');
});

test('two devices share samples through the Sheet', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await open(page);
	await page.fill('#f-no', '007');  // stays text, not 7
	await page.click('nav [data-v=setup]');  // a link pasted in Setup works too
	await page.fill('#g-c', `https://raiwet.ca/pebble-counter/${link(key)}`);
	await page.click('#g-j');
	await expect(page.locator('#xls')).toHaveText('Synced to Google.', { timeout: 15000 });
	await page.click('nav [data-v=count]');
	await tap(page, 'Granite', 'Sub-rounded');
	await tap(page, 'Sandstone', 'Angular');
	await page.dblclick('[data-n="L21"]');
	await page.click('[data-w="Pink"]');
	await page.click('[data-w="Medium grained"]');
	await page.click('#nok');
	await syncNow(page);
	const other = await device();
	await connect(other, key);
	expect(await samples(other)).toEqual(await samples(page));
	expect((await samples(other))[0]).toEqual(['007', { L8: [0, 0, 1, 0, 0], L21: [1, 0, 0, 0, 0] }, { L21: 'Pink, medium grained' }]);
	// Each changes a different sample while the other isn't looking: both are kept
	await other.click('#sda');
	await other.fill('#f-no', '008');
	await tap(other, 'Diorite', 'Rounded');
	await tap(page, 'Granite', 'Rounded');
	await syncNow(other);
	await syncNow(page);
	await syncNow(other);
	expect(await samples(other)).toEqual(await samples(page));
	expect((await samples(page)).length).toBe(2);
	// Undoing back to nothing, and deleting, both travel
	await other.click('nav [data-v=samples]');
	await other.click('.sm:has-text("007") [data-d]');
	await other.click('#dy');
	await syncNow(other);
	await syncNow(page);
	expect((await samples(page)).map(s => s[0])).toEqual(['008']);
	const counts = JSON.stringify(await sheet.dump());
	expect(counts).not.toContain('Pink, medium grained');
	// Nothing changed: nothing is written
	const before = JSON.stringify(await sheet.dump());
	await syncNow(page);
	await syncNow(other);
	expect(JSON.stringify(await sheet.dump())).toBe(before);
});

test('a wrong key is refused and the samples stay', async ({ page }) => {
	await sheet.key();
	await page.goto('./' + link('wrong'));
	await page.click('#ly');
	await expect(page.locator('#toast')).toContainText('The key is wrong');
});

test('the script can be copied, with this tool named in it', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await open(page);
	await page.click('nav [data-v=setup]');
	await page.click('#g-h');  // goes to the right place in the Guide
	await expect(page.locator('#gt [aria-current=true]')).toHaveText('Setting up your Google Sheet');
	await page.click('#g-cp');
	expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("const TOOL = 'pebble-counter';");
});

test('an Excel file comes back in as it went out', async ({ page, device }) => {
	await open(page);
	await page.fill('#f-no', 'XL-1');
	await tap(page, 'Granite', 'Rounded');
	await page.click('nav [data-v=setup]');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#x-d').then(() => page.click('#ek'))]);
	const other = await device();
	await open(other);
	await other.setInputFiles('#lf', await file.path().then(async p => ({ name: 'x.xlsx', mimeType: '', buffer: await (await import('node:fs/promises')).readFile(p) })));
	await expect.poll(() => samples(other)).toEqual(await samples(page));
});

test('opens offline, and keeps samples if one copy is lost', async ({ page, context }) => {
	await open(page);
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload();
	await page.waitForSelector('.lr');
	await page.fill('#f-no', 'OFF-1');
	await tap(page, 'Granite', 'Rounded');
	await page.waitForTimeout(1500);
	await page.evaluate(() => localStorage.clear());
	await context.setOffline(true);
	await page.reload();
	await expect(page.locator('#f-no')).toHaveValue('OFF-1');
	await expect(page.locator('#tot')).toContainText('1');
	expect(await page.evaluate(() => !!window.ExcelJS)).toBe(true);
});

test('the summary adds up every sample and leaves out empty shapes', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');  // 15 made-up samples, 1,067 pebbles
	await page.click('nav [data-v=summary]');
	await expect(page.locator('#kf')).toContainText('1,067');
	const totals = await page.locator('#shp td:last-child').allInnerTexts();
	expect(totals.map(Number).reduce((a, b) => a + b, 0)).toBe(1067);
	await page.selectOption('#cl', 'L21');
	await page.click('#cmp button >> nth=1');
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-02');
	await page.click('nav [data-v=samples]');
	await page.click('#add');
	await tap(page, 'Granite', 'Rounded');
	await expect(page.locator('#sum')).toContainText('Rounded');
	await expect(page.locator('#sum')).not.toContainText('Angular');
});

test('Setup connects by link or by address and key', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=setup]');
	await expect(page.locator('#sv')).toContainText('Google Sheet');
	await expect(page.locator('#sv')).toContainText('Where samples are saved');
	await page.fill('#sv #g-c', 'nonsense');
	await page.click('#sv #g-j');
	await expect(page.locator('#toast')).toContainText('connection link');
	await page.click('#sv [data-w2=k]');
	await expect(page.locator('#sv #g-c')).toBeHidden();
	await page.fill('#sv #g-u', 'https://script.google.com/macros/s/test/exec');
	await page.fill('#sv #g-y', await sheet.key());
	await page.click('#sv #g-w');
	await expect(page.locator('#xls')).toHaveText('Synced to Google.', { timeout: 15000 });
});

test('dates are yyyy-mm-dd, and a long sample number shows its end', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await open(page);
	await page.fill('#f-no', 'Michael Raiwet_20260712_1423_north');
	await page.click('#more');
	await expect(page.locator('#nov')).toBeVisible();
	await page.click('#f-date');
	await page.keyboard.type('20260712');
	await expect(page.locator('#f-date')).toHaveValue('2026-07-12');
	await page.fill('#f-date', '2026-02-31');
	await page.press('#f-date', 'Tab');
	await expect(page.locator('#f-date')).toHaveValue('2026-07-12');
});

test('refreshing keeps the page in place unless the tool has changed', async ({ page }) => {
	await open(page);
	await page.evaluate(() => { window.same = true; });
	await page.click('nav [data-v=summary]');
	await page.waitForTimeout(2000);
	const pull = () => page.evaluate(() => { const c = document.getElementById('scr'), t = (type, y) => c.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: c, clientX: 200, clientY: y })] })); t('touchstart', 100); t('touchmove', 200); t('touchmove', 320); t('touchend', 320); });
	await pull();
	await expect(page.locator('#toast')).toContainText('Up to date');
	expect(await page.evaluate(() => window.same)).toBe(true);
	await page.route('**/lithologies.js', async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()) + '\n// new' }); });
	await page.context().route('**/lithologies.js', async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()) + '\n// new' }); });
	await pull();
	await expect.poll(() => page.evaluate(() => window.same).catch(() => true)).toBeUndefined();
	await expect(page.locator('#v-summary')).toBeVisible();
});

test('on a computer: the desktop list, shortcuts and calendar', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'D-1');
	await page.click('#hd > div:nth-child(3)');
	await page.keyboard.type('gra33');
	await page.keyboard.press('Shift+Digit3');
	await expect(page.locator('#tot')).toContainText('1');
	await tap(page, 'Diorite', 'Rounded');
	await page.click('button[aria-label^="Diorite, Rounded,"]', { button: 'right' });  // the first only selects
	expect((await samples(page))[0][1].L2).toEqual([0, 0, 0, 1, 0]);
	await page.click('button[aria-label^="Diorite, Rounded,"]', { button: 'right' });
	expect((await samples(page))[0][1]).toEqual({ L8: [0, 0, 1, 0, 0], L2: [0, 0, 0, 0, 0] });
	await page.fill('#q', 'd');
	await expect(page.locator('.lr.mt')).toHaveCount(2);  // diorite and dark fine-grained mafic
	await page.fill('#q', '');
	await page.click('#sda');
	await expect(page.locator('.sr')).toHaveCount(2);
	await expect(page.locator('#f-no')).toHaveValue('D-2');
	await page.click('.sr >> nth=0');
	await expect(page.locator('#f-no')).toHaveValue('D-1');
	await page.fill('#f-date', '2026-07-31');
	await page.click('.d-date .fcal');
	await page.keyboard.press('PageDown');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Enter');
	await expect(page.locator('#f-date')).toHaveValue('2026-09-01');
	await page.click('nav [data-v=setup]');
	await page.click('#home');
	await expect(page.locator('#v-count')).toBeVisible();
});

test('defaults in Setup fill new samples, and blanks copy the last one', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=setup]');
	await page.fill('#dp', 'North block');
	await page.fill('#db', 'MR');
	await page.press('#db', 'Tab');
	await page.click('#home');
	await expect(page.locator('#f-project')).toHaveValue('North block');  // not started, so it follows
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await page.fill('#f-by', 'JS');  // just this one
	await page.click('#sda');
	await expect(page.locator('#f-by')).toHaveValue('MR');
	await page.fill('#f-by', 'KL');
	await tap(page, 'Granite', 'Rounded');
	await page.click('nav [data-v=setup]');
	await page.fill('#db', '');
	await page.press('#db', 'Tab');
	await page.click('#home');
	await page.click('#sda');
	await expect(page.locator('#f-by')).toHaveValue('KL');
});

test('blank lithologies turn yellow once left, and unreadable form rows are gone', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'x');
	const old = await state(page);  // a list saved with the two blank rows: one unused, one counted
	old.lith.splice(4, 0, { id: 'L5', code: '', name: '', ask: '', off: false, cut: 5 });
	old.lith.splice(14, 0, { id: 'L15', code: '', name: '', ask: '', off: false, cut: 15 });
	old.samples[0].c.L15 = [1, 0, 0, 0, 0];
	old.t = Date.now() + 1e6;
	await page.addInitScript(([k, v]) => { if (!sessionStorage.old) { sessionStorage.old = 1; localStorage.setItem(k, v); } }, [KEY, JSON.stringify(old)]);
	await page.reload();
	await page.waitForSelector('.lr');
	await expect(page.locator('#ban')).toBeHidden();
	await page.fill('#f-remarks', 'x');
	expect((await state(page)).lith.filter(l => !l.name).map(l => l.id)).toEqual(['L15']);  // the counted one stays, to be named
	await page.click('nav [data-v=setup]');
	const rows = page.locator('#llist .ls[data-i]'), n = await rows.count();
	await expect(page.locator('#llist .gh')).toHaveCount(1);  // an empty row always waits at the end
	await page.click('#ladd');
	await expect(page.locator('#llist .gh [data-f=name]')).toBeFocused();
	await page.click('#target');
	await expect(rows).toHaveCount(n);  // looking isn't adding
	await page.click('#llist .gh [data-f=name]');
	await page.keyboard.type('Chert');
	await expect(rows).toHaveCount(n + 1);
	await expect(page.locator('#llist .gh')).toHaveCount(1);
	const row = rows.last();
	await expect(row.locator('.bl')).toHaveCount(0);  // still in the row
	await page.click('#target');
	await expect(row.locator('.bl')).toHaveCount(1);  // no code yet
	expect((await state(page)).lith.at(-1).name).toBe('Chert');
	await page.click('#llist .gh [data-f=code]');  // typed, then cleared again: nothing is added
	await page.keyboard.type('Q');
	await page.keyboard.press('Backspace');
	await page.click('#target');
	await expect(rows).toHaveCount(n + 1);
	await row.locator('[data-a=rm]').click();
	await expect(rows).toHaveCount(n);
});

test('on a computer the tabs stay put, centred, above the scroll bar', async ({ page }) => {
	await open(page);
	const at = () => page.evaluate(() => ['#home', '[data-v=setup]', '#help'].map(s => { const b = document.querySelector('header ' + s).getBoundingClientRect(); return [b.left, b.right]; }));
	const first = await at();
	expect(Math.abs((first[0][0] + first[1][1]) / 2 - 640)).toBeLessThan(2);
	for (const v of ['samples', 'summary', 'setup']) { await page.click(`nav [data-v=${v}]`); expect(await at()).toEqual(first); }
	expect(await page.evaluate(() => document.getElementById('scr').getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom)).toBe(true);
	await page.setViewportSize({ width: 390, height: 800 });  // on a phone it scrolls away with the page
	await expect.poll(() => page.evaluate(() => !!document.querySelector('#scr > header'))).toBe(true);
});

test('Shift-click does the opposite, and opening what needs attention highlights it', async ({ page }) => {
	await open(page);
	const cell = page.locator('button[aria-label^="Sandstone, Rounded,"]');
	await cell.click();  // a click only selects
	await expect(page.locator('#tot')).toContainText('0');
	await expect(cell).toBeFocused();
	await cell.dblclick();
	await cell.dblclick();
	await cell.click({ modifiers: ['Shift'] });
	await expect(page.locator('#tot')).toContainText('1');
	await page.click('[data-s="-1"]');
	await cell.click({ modifiers: ['Shift'] });
	await expect(page.locator('#tot')).toContainText('2');
	await page.click('nav [data-v=summary]');
	await page.dblclick('.fx');
	for (const s of ['#f-no', '#tot', '.lr[data-l=L21]']) await expect(page.locator(s)).toHaveClass(/att/);  // no number, too few, no colour noted
	await expect(page.locator('.att')).toHaveCount(0, { timeout: 6000 });
});

test('arrow keys move around the table, Enter counts, and Ctrl changes sample', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'K-1');
	await page.click('#hd > div:nth-child(3)');
	await page.keyboard.press('ArrowDown');  // lands on the first cell
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Enter');
	await page.keyboard.press('Enter');
	await page.keyboard.press('Shift+Enter');
	expect((await samples(page))[0][1]).toEqual({ L2: [0, 1, 0, 0, 0] });
	await expect(page.locator('#trow')).toContainText('Total');
	await expect(page.locator('#trow > div').nth(2)).toHaveText('1');
	await page.click('[data-s="-1"]');
	await page.click('#hd > div:nth-child(3)');
	await page.keyboard.press('?');
	await expect(page.locator('#dlg .kb').nth(1)).toContainText('Double-click−1 to a cellDouble right-click+1 to a cell');  // the list follows the switch
	await page.click('#kc');
	await page.click('button[aria-label^="Diorite, Sub-angular,"]', { button: 'right', clickCount: 2 });  // the opposite of -1
	expect((await samples(page))[0][1]).toEqual({ L2: [0, 2, 0, 0, 0] });
	await page.click('#sda');
	await page.keyboard.press('Control+ArrowUp');
	await expect(page.locator('#f-no')).toHaveValue('K-1');
	await page.keyboard.press('Control+ArrowDown');
	await expect(page.locator('#f-no')).toHaveValue('K-2');
});

test('several samples can be picked, deleted and brought back', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	await page.fill('#it', 'M-1 to M-6');
	await page.click('#ia');
	await page.click('#home');
	await page.click('.sr >> nth=1');
	await page.click('.sr >> nth=3', { modifiers: ['Shift'] });
	await page.click('.sr >> nth=5', { modifiers: ['Control'] });
	await expect(page.locator('#sdb')).toContainText('4 selected');
	await page.keyboard.press('Backspace');
	await expect(page.locator('#dlg')).toContainText('Delete 4 samples?');
	await page.click('#dy');
	expect((await samples(page)).map(s => s[0])).toEqual(['M-1', 'M-5']);
	await page.click('#toast button');
	expect(await page.locator('.sr bdi').allInnerTexts()).toEqual(['M-1', 'M-2', 'M-3', 'M-4', 'M-5', 'M-6']);
});

test('each view has its own print layout', async ({ page }) => {
	await page.addInitScript(() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; });
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await page.click('#ps');
	await expect(page.locator('#print tbody tr')).toHaveCount(15);
	await page.click('nav [data-v=summary]');
	await page.click('#pv');
	await expect(page.locator('#print #kf')).toContainText('1,067');
	await page.click('#home');
	await page.click('.sr >> nth=0');
	await page.click('#pr');
	await page.click('#p2');
	await expect(page.locator('#print .ps')).toHaveCount(15);
	expect(await page.evaluate(() => window.printed)).toBe(3);
	await page.emulateMedia({ media: 'print' });
	const pdf = await page.pdf({ preferCSSPageSize: true });
	await expect(page.locator('#print')).not.toContainText('Limestone');  // comments stay on screen
	expect(pdf.toString('latin1').match(/\/Type \/Page\b/g).length).toBe(15);  // a page each
});

test('on a phone one tap still counts', async ({ browser }) => {
	const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
	const page = await c.newPage();
	await open(page);
	const cell = page.locator('button[aria-label^="Diorite, Rounded,"]');
	await cell.tap();
	await cell.tap();
	await expect(page.locator('#tot')).toContainText('2');
	await c.close();
});

test('on a computer only the page scrolls, not the breakdown', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await page.click('#home');
	await page.click('.sr >> nth=0');
	expect(await page.evaluate(() => { const r = document.getElementById('rp'); return [getComputedStyle(r).overflowY, r.scrollWidth <= r.clientWidth]; })).toEqual(['visible', true]);
	await page.setViewportSize({ width: 1200, height: 700 });  // tight: codes in place of names
	await expect(page.locator('#sum .bar .lc').first()).toBeVisible();
	await expect(page.locator('#sum .bar .ln').first()).toBeHidden();
	await page.setViewportSize({ width: 1440, height: 700 });
	await expect(page.locator('#sum .bar .ln').first()).toBeVisible();
	expect(await page.evaluate(() => { const c = document.getElementById('scr'); c.scrollTop = 99999; return document.querySelector('#sum .bar:last-child').getBoundingClientRect().bottom <= innerHeight; })).toBe(true);  // the page is long enough for all of it
	await page.click('#ks');
	await page.click('#kg');
	await expect(page.locator('#gt [aria-current=true]')).toHaveText('Shortcuts');
	await expect(page.locator('#dlg')).toContainText('Sort the pebbles first');
});

test('counting never moves the page, and says so only when you cannot see it', async ({ page }) => {
	await page.setViewportSize({ width: 1200, height: 520 });
	await open(page);
	const y = () => page.locator('#hd').evaluate(e => e.getBoundingClientRect().top);
	const was = await y();
	await tap(page, 'Dark fine-grained mafic', 'Sub-angular');
	expect(await y()).toBe(was);
	await expect(page.locator('#toast')).toBeHidden();
	await page.click('#hd > div:nth-child(3)');
	await page.keyboard.type('wea3');  // Weathered is below the fold once the search clears
	await expect(page.locator('#toast')).toHaveText('Added Weathered/rotten, sub-rounded.');
	await page.click('#undo');
	await expect(page.locator('#toast')).toHaveText('Undid Weathered/rotten, sub-rounded.');
	expect(await y()).toBe(was);
});

test('the table is a heat map', async ({ page }) => {
	await open(page);
	const heat = name => page.locator(`button[aria-label^="${name}, Rounded,"]`).evaluate(b => b.style.getPropertyValue('--h'));
	await tap(page, 'Diorite', 'Rounded');
	expect(await heat('Diorite')).toBe('14%');
	await page.click('#hd > div:nth-child(3)');
	await page.keyboard.type('gra' + '4'.repeat(12));
	expect(await heat('Granite')).toBe('75%');  // the fullest cell
	expect(await heat('Diorite')).toBe('14%');
	expect(await heat('Gabbro')).toBe('');
});

const state = page => page.evaluate(k => new Promise(r => setTimeout(() => r(JSON.parse(localStorage.getItem(k))), 300)), KEY);
async function project(page, name, extra = {}) {
	await page.click('#pj');
	await page.click('#pjw');
	await page.fill('#n-n', name);
	for (const [id, v] of Object.entries(extra)) await page.fill('#n-' + id, v);
	await page.click('#n-k');
}
const pick = async (page, name) => { await page.click('#pj'); await page.click(`#pjl [data-p="${name}"]`); };

test('samples from before there were projects are sorted into them', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'x');
	const lith = (await state(page)).lith;
	const s = (uid, no, project) => ({ uid, no, project, date: '2026-10-01', by: 'MR', remarks: '', c: { L8: [0, 0, 5, 0, 0] }, n: {}, u: 5 });
	const old = { lith, target: 80, prefix: 'TS-', dp: 'North', db: 'MR', samples: [s('a', 'TS-1', 'North'), s('b', 'TS-2', 'north '), s('c', 'X-1', 'South'), s('d', 'X-2', '')], cur: 'c', del: {}, saved: 0, ch: 9e12, lu: 0, sort: 'form', t: Date.now() + 1e6 };
	await page.addInitScript(([k, v]) => { if (!sessionStorage.old) { sessionStorage.old = 1; localStorage.setItem(k, v); } }, [KEY, JSON.stringify(old)]);
	await page.reload();
	await expect(page.locator('#pjn')).toHaveText('South');  // the open sample stays open
	await expect(page.locator('#f-no')).toHaveValue('X-1');
	await page.fill('#f-remarks', 'Sandy');
	const n = await state(page);
	expect(n.projects.map(q => [q.name, q.target, q.prefix, q.by])).toEqual([['North', 80, 'TS-', 'MR'], ['South', 80, '', '']]);
	expect(n.samples.map(x => [x.no, x.project])).toEqual([['TS-1', 'North'], ['TS-2', 'North'], ['X-1', 'South'], ['X-2', 'North']]);
	expect(n.prefix).toBeUndefined();
});

test('projects keep their samples, numbers and settings apart', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await project(page, 'South block', { p: 'SB-', t: '50', b: 'KL', s: '10 to 30 mm' });
	await expect(page.locator('#f-no')).toHaveValue('SB-001');
	await expect(page.locator('#f-by')).toHaveValue('KL');
	await expect(page.locator('#tot')).toContainText('/ 50');
	await page.fill('#f-no', 'a-1');  // used in the other project, which is fine
	await expect(page.locator('#meta')).not.toContainText('already');
	await tap(page, 'Diorite', 'Angular');
	await expect(page.locator('#sdl button')).toHaveCount(1);
	await page.click('nav [data-v=samples]');
	await expect(page.locator('.sm')).toHaveCount(1);
	await pick(page, 'Recon Till Sampling Proj.');
	await expect(page.locator('.sm')).toContainText('A-1');
	// a second project with the same name can't be made
	await page.click('#pj'); await page.click('#pjw'); await page.fill('#n-n', 'SOUTH BLOCK'); await page.click('#n-k');
	await expect(page.locator('#dlg label:has(#n-n) .fe')).toContainText('already a project');  // right under the name
	await page.fill('#n-n', 'South block 2');
	await expect(page.locator('.fe')).toHaveCount(0);
	// any other message sits above an open pop-up, not behind it
	expect(await page.evaluate(() => { const t = document.getElementById('toast'); t.textContent = 'x'; t.hidden = false; t.hidePopover(); t.showPopover(); const b = t.getBoundingClientRect(); const top = t.matches(':popover-open'); t.hidden = true; return top && b.width > 0; })).toBe(true);
	await page.click('#n-x');
	await page.click('.dx');
	// moving a sample follows it, and can be undone
	await page.click('#home');
	await page.selectOption('#f-project', 'South block');
	await expect(page.locator('#pjn')).toHaveText('South block');
	await expect(page.locator('#sdl button')).toHaveCount(2);
	await page.click('#toast button');
	await expect(page.locator('#pjn')).toHaveText('Recon Till Sampling Proj.');
});

test('projects can be compared, archived and renamed', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'A-1');
	for (let i = 0; i < 3; i++) await tap(page, 'Granite', 'Rounded');
	await tap(page, 'Diorite', 'Angular');
	await project(page, 'South', { s: '10-30 mm' });
	await page.fill('#f-no', 'S-1');
	await tap(page, 'Diorite', 'Angular');
	await page.click('nav [data-v=summary]');
	await expect(page.locator('.vs')).toHaveCount(0);
	await page.click('#pj');
	await page.click('#pjl [data-all]');
	await expect(page.locator('#pjn')).toHaveText('All projects');
	await expect(page.locator('.vs tr:has-text("Granite") td')).toHaveText(['75%', '']);
	await expect(page.locator('.vs tr:has-text("Diorite") td').first()).toHaveText('25%');
	await expect(page.locator('#v-summary')).toContainText('Pebble size isn’t recorded for Recon Till');
	await pick(page, 'South');
	await page.click('nav [data-v=setup]');
	await page.fill('#dp', 'South 2026');
	await page.press('#dp', 'Tab');
	await expect(page.locator('#pjn')).toHaveText('South 2026');
	expect((await state(page)).samples.map(s => s.project)).toEqual(['Recon Till Sampling Proj.', 'South 2026']);
	await page.click('#parc');
	await page.check('[data-k="South 2026"]');
	await page.click('#kk');
	await expect(page.locator('#pjn')).toHaveText('Recon Till Sampling Proj.');
	await page.click('#pj');
	await expect(page.locator('#pjl summary')).toHaveText('Archived (1)');
	await page.click('.dx');
	expect((await samples(page)).length).toBe(2);
});

test('projects travel through the Sheet, renamed ones too', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await project(page, 'South', { t: '60', s: '10-30 mm' });
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Diorite', 'Angular');
	await syncNow(page);
	const other = await device();
	await connect(other, key);
	const pj = async p => (await state(p)).projects.map(({ u, ...q }) => q).sort((a, b) => (a.name < b.name ? -1 : 1));
	expect((await pj(other)).map(q => [q.name, q.target, q.size])).toEqual([['Recon Till Sampling Proj.', 100, ''], ['South', 60, '10-30 mm']]);
	expect((await state(other)).samples.length).toBe(2);
	await pick(other, 'South');
	await other.click('nav [data-v=setup]');
	await other.fill('#dp', 'South A');
	await other.press('#dp', 'Tab');
	await syncNow(other);
	await syncNow(page);
	expect(await pj(page)).toEqual(await pj(other));
	await expect(page.locator('#pjn')).toHaveText(/South A/);
	const before = JSON.stringify(await sheet.dump());
	await syncNow(other);
	await syncNow(page);
	expect(JSON.stringify(await sheet.dump())).toBe(before);
});

test('Excel can hold one project, each separately, or all of them', async ({ page, device }) => {
	await open(page);
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await project(page, 'South/East');
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Diorite', 'Angular');
	await tap(page, 'Diorite', 'Angular');
	await page.click('nav [data-v=setup]');
	const { readFile, copyFile } = await import('node:fs/promises');
	const save = async (names, separate) => {
		const got = [], on = d => got.push(d);
		page.on('download', on);
		await page.click('#x-d');
		for (const box of await page.locator('[data-k]').all()) await box.setChecked(names.includes(await box.getAttribute('data-k')));
		if (separate) await page.click('[name=em][value=""]');
		await page.click('#ek');
		await expect.poll(() => got.length, { timeout: 15000 }).toBe(separate ? names.length : 1);
		page.off('download', on);
		return got;
	};
	const A = 'Recon Till Sampling Proj.', B = 'South/East', name = d => d.suggestedFilename();
	expect((await save([B])).map(name)).toEqual(['Pebble counts - South East.xlsx']);
	expect((await save([A, B], true)).map(name)).toEqual(['Pebble counts - Recon Till Sampling Proj.xlsx', 'Pebble counts - South East.xlsx']);
	const [all] = await save([A, B]);
	expect(name(all)).toBe('Pebble counts - all projects.xlsx');
	const path = await all.path();
	if (process.env.KEEP) await copyFile(path, process.env.KEEP);
	const other = await device();
	await open(other);
	await other.setInputFiles('#lf', { name: 'x.xlsx', mimeType: '', buffer: await readFile(path) });
	await expect.poll(async () => (await state(other))?.samples.filter(s => s.no).map(s => [s.no, s.project]).sort()).toEqual([['A-1', 'Recon Till Sampling Proj.'], ['A-1', 'South/East']]);
});

test('archived projects move to their own tabs, which a sync then leaves alone', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	const pulls = [], writes = [];
	const watch = p => p.on('request', q => { try { const b = JSON.parse(q.postData()); if (b.pull) pulls.push(b.pull.join()); if (b.ops) writes.push(b.ops.map(o => o.action + ' ' + o.table).join()); } catch {} });
	watch(page);
	const rows = async name => ((await sheet.dump())[name]?.cells || (await sheet.dump())[name] || []).slice(1).filter(r => r.some(c => c !== '')).length;
	const setArchived = async (p, name) => { await p.click('#pj'); if (await p.locator('#pjl summary').count()) await p.click('#pjl summary'); await p.click(`#pjl [data-p="${name}"]`); await p.click('#pj'); await p.click('#pja'); await p.click(`.ck:has([data-k="${name}"])`); await p.click('#kk'); };
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await project(page, 'Old');
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Diorite', 'Angular');
	await syncNow(page);
	expect(pulls.join()).not.toContain('Archived');  // never archived anything, so never looked for
	expect(await rows('Samples')).toBe(2);
	const other = await device();
	watch(other);
	await connect(other, key);

	await setArchived(page, 'Old');
	await syncNow(page);
	expect([await rows('Samples'), await rows('Counts'), await rows('Archived samples'), await rows('Archived counts')]).toEqual([1, 1, 1, 1]);
	await syncNow(other);
	expect((await state(other)).projects.find(q => q.name === 'Old').archived).toBe(true);
	expect((await samples(other)).length).toBe(2);

	// from here an ordinary count never opens the archived tabs, on either device
	pulls.length = 0; writes.length = 0;
	await tap(page, 'Granite', 'Rounded');
	await syncNow(page);
	await syncNow(other);
	expect(pulls.length).toBeGreaterThan(1);
	expect(pulls.join() + writes.join()).not.toContain('Archived');

	// a new device still gets everything
	const third = await device();
	await connect(third, key);
	expect(await samples(third)).toEqual(await samples(page));

	// a change to an archived sample made on one device reaches the others
	await other.click('#pj');
	await other.click('#pjl summary');
	await other.click('#pjl [data-p="Old"]');
	await tap(other, 'Diorite', 'Angular');
	await syncNow(other);
	await syncNow(page);
	expect((await state(page)).samples.find(s => s.project === 'Old').c.L2[0]).toBe(2);
	expect([await rows('Samples'), await rows('Archived samples')]).toEqual([1, 1]);

	// brought back, and then archived again while another device has added to it
	await setArchived(page, 'Old');
	await syncNow(page);
	expect([await rows('Samples'), await rows('Counts'), await rows('Archived samples'), await rows('Archived counts')]).toEqual([2, 2, 0, 0]);
	await syncNow(other);
	await other.click('#sda');
	await other.fill('#f-no', 'A-2');
	await tap(other, 'Diorite', 'Angular');
	await setArchived(page, 'Old');
	await syncNow(page);
	await syncNow(other);
	await syncNow(page);
	expect(await samples(page)).toEqual(await samples(other));
	expect((await samples(page)).length).toBe(3);
	expect([await rows('Samples'), await rows('Archived samples')]).toEqual([1, 2]);

	// a move cut short halfway (counts gone, sample row still there) loses nothing
	const before = JSON.stringify(await sheet.dump());
	await syncNow(page);
	await syncNow(other);
	expect(JSON.stringify(await sheet.dump())).toBe(before);
	const uid = (await state(page)).samples.find(s => s.project !== 'Old').uid;
	await page.evaluate(([url, body]) => fetch(url, { method: 'POST', body }), [await page.evaluate(k => JSON.parse(localStorage.getItem(k)).sh.url, KEY), JSON.stringify({ key, ops: [{ action: 'delete', table: 'Counts', id: 'Sample ID', ids: [uid] }] })]);
	expect(await rows('Counts')).toBe(0);
	await syncNow(page);
	expect((await samples(page)).find(s => s[1].L8)[1].L8[3]).toBe(2);
	expect(await rows('Counts')).toBe(1);
});

test('coordinates: typed for one sample, or imported for many, and carried to the Sheet and Excel', async ({ page, device }) => {
	const { readFile } = await import('node:fs/promises');
	const geo = async (p, no) => (await state(p)).samples.find(s => s.no === no)?.geo;
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'T-1');
	await tap(page, 'Granite', 'Rounded');
	await page.click('#geo');
	await expect(page.locator('#gx')).toBeVisible();
	await expect(page.locator('#ga')).toBeHidden();  // one kind at a time
	expect(await page.evaluate(() => { const a = [...document.querySelectorAll('[id]')].map(x => x.id); return a.filter((x, i) => a.indexOf(x) !== i); })).toEqual([]);
	await page.fill('#gx', '512,345'); await page.fill('#gy', '6112345');
	await page.click('#gk');
	await expect(page.locator('#ge')).toContainText('Enter a zone');
	await page.fill('#gz', '13'); await page.click('#gk');
	expect(await geo(page, 'T-1')).toEqual({ x: '512345', y: '6112345', z: '13N', d: 'NAD83' });
	await page.click('#sda');
	await page.fill('#f-no', 'T-2');
	await page.click('#geo');
	await expect(page.locator('#gz')).toHaveValue('13N');  // carried on from the last one
	await page.click('[data-gk=""]');
	await expect(page.locator('#gx')).toBeHidden();
	await page.fill('#ga', '155.1'); await page.fill('#go', '-105.2'); await page.click('#gk');
	await expect(page.locator('#ge')).toContainText('Latitude');
	await page.fill('#ga', '55.1'); await page.click('#gk');
	expect(await geo(page, 'T-2')).toEqual({ x: '-105.2', y: '55.1', z: '', d: 'NAD83' });

	// a table: new samples are added, and ones already here keep their counts and gain coordinates
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	const csv = 'Station,UTM E,Notes,Easting,Northing\nT-1,x,near the road,500001,6100001\nT-3,x,,500002,6100002\nT-4,x,,12,6100002\n';
	await page.setInputFiles('#lf', { name: 'sites.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
	await expect(page.locator('#in')).toContainText('1 with coordinates that don’t look right');
	await expect(page.locator('#in')).toContainText('Coordinates for 1 sample already here');
	await page.click('#ia');
	expect(await geo(page, 'T-1')).toMatchObject({ x: '500001', z: '13N' });
	expect(await geo(page, 'T-3')).toMatchObject({ x: '500002' });
	expect(await geo(page, 'T-4')).toBeUndefined();
	expect((await state(page)).samples.find(s => s.no === 'T-1').c.L8[3]).toBe(1);
	await page.click('#toast button');
	expect(await geo(page, 'T-1')).toMatchObject({ x: '512345' });
	expect(await geo(page, 'T-3')).toBeUndefined();

	await syncNow(page);
	const other = await device();
	await connect(other, key);
	expect([await geo(other, 'T-1'), await geo(other, 'T-2')]).toEqual([await geo(page, 'T-1'), await geo(page, 'T-2')]);
	await page.click('nav [data-v=setup]');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#x-d').then(() => page.click('#ek'))]);
	const third = await device();
	await open(third);
	await third.setInputFiles('#lf', { name: 'x.xlsx', mimeType: '', buffer: await readFile(await file.path()) });
	await expect.poll(() => geo(third, 'T-2')).toEqual(await geo(page, 'T-2'));
	expect(await geo(third, 'T-1')).toEqual(await geo(page, 'T-1'));

	// the sample file can be filled in and comes straight back
	await third.click('nav [data-v=setup]');
	await third.click('#imp');
	const [sample] = await Promise.all([third.waitForEvent('download'), third.click('#is')]);
	expect(sample.suggestedFilename()).toBe('Pebble counter sample list.xlsx');
	await third.setInputFiles('#lf', { name: 's.xlsx', mimeType: '', buffer: await readFile(await sample.path()) });
	await expect(third.locator('#toast')).toContainText('no samples yet');
});

test('Setup manages every project: edit, archive and delete, with undo', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await project(page, 'North');
	await page.fill('#f-no', 'N-1');
	await project(page, 'South');
	await page.click('nav [data-v=setup]');
	await expect(page.locator('#plist .pe')).toHaveCount(3);
	await page.dblclick('[data-pe="North"] .dim');  // one that isn't open
	await page.fill('#target', '60');
	await page.fill('#dp', 'North 26');
	await page.press('#dp', 'Tab');
	await page.fill('#psz', '10 to 30 mm');
	await page.press('#psz', 'Tab');
	const q = (await state(page)).projects.find(x => x.name === 'North 26');
	expect([q.target, q.size]).toEqual([60, '10 to 30 mm']);
	expect((await state(page)).samples.find(s => s.no === 'N-1').project).toBe('North 26');
	await expect(page.locator('#pjn')).toHaveText('South');
	await page.click('#pdel');
	await page.check('[data-k="North 26"]');
	await page.check('[data-k="South"]');
	await page.click('#kk');
	await expect(page.locator('#dlg')).toContainText('the 1 sample');
	await page.click('#ky');
	expect((await state(page)).projects.map(x => x.name)).toEqual(['Recon Till Sampling Proj.']);
	expect((await samples(page)).map(s => s[0])).toEqual(['A-1']);
	await page.click('#toast button');
	expect((await state(page)).projects.map(x => x.name).sort()).toEqual(['North 26', 'Recon Till Sampling Proj.', 'South']);
	expect((await samples(page)).map(s => s[0])).toEqual(['A-1', 'N-1']);
	await page.click('#parc');
	for (const b of await page.locator('[data-k]').all()) await b.check();
	await expect(page.locator('#kk')).toBeDisabled();  // one has to stay
});

test('samples save to a Sheet or an Excel file, and connecting one replaces the other', async ({ page }) => {
	await sheet.reset();
	const key = await sheet.key();
	await page.addInitScript(() => { window.showSaveFilePicker = async () => (await navigator.storage.getDirectory()).getFileHandle('counts.xlsx', { create: true }); });
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Granite', 'Rounded');
	await page.click('nav [data-v=setup]');
	await page.click('[data-pn=x]');
	await expect(page.locator('#sv')).toContainText('replaces it');
	await page.click('#x-n');
	await expect(page.locator('#xls')).toHaveText('Saved in counts.xlsx.', { timeout: 15000 });
	expect((await state(page)).sh).toBeFalsy();
	expect(await page.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('counts.xlsx')).getFile()).size)).toBeGreaterThan(5000);
	await page.click('[data-pn=g]');
	await expect(page.locator('#sv')).toContainText('counts.xlsx');
	await page.fill('#g-c', `https://raiwet.ca/pebble-counter/${link(key)}`);
	await page.click('#g-j');
	await expect(page.locator('#xls')).toHaveText('Synced to Google.', { timeout: 15000 });
	await page.reload();  // and the file stays let go
	await expect(page.locator('#v-setup')).toBeVisible();
	await page.click('nav [data-v=setup]');
	await page.click('[data-pn=x]');
	await expect(page.locator('#x-n')).toBeVisible();
	expect((await samples(page)).map(s => s[0])).toEqual(['A-1']);
});

test('lithologies move by their handles, several at once, in the order picked', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=setup]');
	const names = () => page.locator('#llist [data-f=name]').evaluateAll(a => a.map(x => x.value));
	const first = await names();
	const grip = n => page.locator('#llist .ls[data-i] .hd').nth(first.indexOf(n));
	const drag = async (from, to, below) => {
		await page.evaluate(() => document.querySelector('#llist').scrollIntoView());  // clear of the edges, where dragging scrolls
		await page.evaluate(() => { document.querySelector('#scr').scrollTop -= 150; });
		const a = await from.boundingBox(), b = await to.boundingBox();
		await page.mouse.move(a.x + 10, a.y + 10);
		await page.mouse.down();
		await page.mouse.move(a.x + 14, a.y + 30, { steps: 3 });
		await page.mouse.move(b.x + 14, b.y + (below ? b.height - 3 : 3), { steps: 5 });
		await page.waitForTimeout(80);
		await page.mouse.up();
	};
	await expect(page.locator('#llist [data-a=up]').first()).toBeHidden();
	await grip(first[3]).click();
	await grip(first[0]).click({ modifiers: ['Control'] });
	await page.locator('#llist [data-f=name]').nth(5).click({ modifiers: ['Control'] });  // anywhere on the row
	await expect(page.locator('.lsel .hd i')).toHaveText(['2', '1', '3']);
	await drag(grip(first[0]), grip(first[7]), true);  // any picked handle takes them all
	const pick = [first[3], first[0], first[5]], rest = first.filter(n => !pick.includes(n));
	const want = [...rest.slice(0, 5), ...pick, ...rest.slice(5)];
	expect(await names()).toEqual(want);
	await page.click('#toast button');
	expect(await names()).toEqual(first);
	await page.keyboard.press('Escape');
	await grip(first[1]).click();
	await grip(first[3]).click({ modifiers: ['Shift'] });
	await expect(page.locator('.lsel')).toHaveCount(3);
	await drag(grip(first[2]), grip(first[0]));
	expect((await names()).slice(0, 5)).toEqual([first[1], first[2], first[3], first[0], first[4]]);
	await page.click('h2:has-text("Setup")');
	await expect(page.locator('.lsel')).toHaveCount(0);
	await page.locator('#llist .hd[aria-pressed]').first().focus();  // and from the keyboard
	await page.keyboard.press('ArrowDown');
	expect((await names()).slice(0, 2)).toEqual([first[2], first[1]]);
});

test('projects are listed A to Z, and can be edited from the popup', async ({ page }) => {
	await open(page);
	await project(page, 'Zinc 10');
	await project(page, 'zinc 9');
	await project(page, 'Alder');
	await page.click('#pj');
	await expect(page.locator('#pjl .pjr b')).toHaveText(['Alder', 'Recon Till Sampling Proj.', 'zinc 9', 'Zinc 10', 'All projects']);
	await expect(page.locator('#pjl .pjr:has(.act) b')).toHaveText('Alder');
	await page.click('#pjl [data-all]');
	await page.click('#pj');
	await expect(page.locator('#pjl .act')).toHaveText(['Active', 'Active', 'Active', 'Active']);  // one for each that's showing
	await page.click('[data-p="Alder"]');
	await page.click('#pj');
	await page.dblclick('[data-p="zinc 9"]');
	await page.fill('#dlg #target', '75');
	await page.fill('#dlg #dp', 'Beta');
	await page.click('#ez');
	await page.click('.dx');  // the project menu it came from
	expect((await state(page)).projects.find(q => q.name === 'Beta').target).toBe(75);
	await expect(page.locator('#pjn')).toHaveText('Alder');
	await page.click('nav [data-v=setup]');
	await expect(page.locator('#plist .pr1 b')).toHaveText(['Alder', 'Beta', 'Recon Till Sampling Proj.', 'Zinc 10']);
	await expect(page.locator('#plist .act')).toHaveCount(1);
});

test('new default lithologies reach lists saved before them, on the device and from the Sheet', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'A-1');
	await tap(page, 'Weathered/rotten', 'Rounded');
	const now = await state(page);
	expect(now.lith.map(l => l.name)).toEqual([...new Set(now.lith.map(l => l.name))]);
	expect(new Set(now.lith.map(l => l.code)).size).toBe(now.lith.length);
	const old = structuredClone(now);  // a list from before, reordered, with one of the new names already added by hand
	old.lith = old.lith.filter(l => +l.id.slice(1) < 25).reverse();
	old.lith.find(l => l.id === 'L24').name = 'Weathered';
	old.lith.push({ id: 'Xmine', code: 'GN', name: 'gneiss', ask: '', off: false });
	old.lu = Date.now() + 1e6;
	old.t = Date.now() + 1e6;
	await page.addInitScript(([k, v]) => { if (!sessionStorage.old) { sessionStorage.old = 1; localStorage.setItem(k, v); } }, [KEY, JSON.stringify(old)]);
	await page.reload();
	await page.waitForSelector('.lr');
	await page.fill('#f-remarks', 'x');
	const got = (await state(page)).lith, names = got.map(l => l.name);
	expect(names).toHaveLength(now.lith.length);
	expect(names.filter(n => /^gneiss$/i.test(n))).toEqual(['gneiss']);
	expect(names).toContain('Weathered/rotten');
	expect(got[got.findIndex(l => l.id === 'L4') + 1].name).toBe('Felsic volcanic');
	await syncNow(page);
	const other = await device();
	await connect(other, key);
	expect((await state(other)).lith.map(l => l.name)).toEqual(names);
	expect((await samples(other))[0][1].L24[3]).toBe(1);
});

test('shortcuts are the ones for the open tab, and the version matches the change list', async ({ page }) => {
	const { readFile } = await import('node:fs/promises');
	await open(page);
	const heads = () => page.locator('.kbs h4').allInnerTexts();
	await page.click('#ks');
	expect(await heads()).toEqual(['Counting', 'Mouse', 'Moving around', 'Sample list', 'On every tab']);
	await page.click('#kc');
	await page.click('nav [data-v=setup]');
	await page.keyboard.press('?');
	expect(await heads()).toEqual(['Lithology order', 'On every tab']);
	await expect(page.locator('#dlg')).toContainText('in the order you picked them');
	await page.click('#kc');
	const top = (await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8')).match(/^## (\S+)/m)[1];
	await expect(page.locator('#ver')).toHaveText('Version ' + top);
	expect(await page.locator('#ver').getAttribute('target')).toBe('_blank');
	for (const v of ['samples', 'summary']) { await page.click(`nav [data-v=${v}]`); await page.locator('.ksb:visible').click(); expect(await heads()).toEqual(v === 'samples' ? ['Sample order', 'On every tab'] : ['On every tab']); await page.click('#kc'); }
});

test('Rusted becomes Oxidized with its counts, and an unused Mafic volcanic goes', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'x');
	const old = await state(page);
	old.lith.find(l => l.id === 'L31').name = 'Rusted';
	old.lith.find(l => l.id === 'L31').code = 'RUS';
	old.lith.push({ id: 'L28', code: 'MVO', name: 'Mafic volcanic', ask: '', off: false });
	old.samples[0].c.L31 = [0, 2, 0, 0, 0];
	old.t = Date.now() + 1e6;
	await page.addInitScript(([k, v]) => { if (!sessionStorage.old) { sessionStorage.old = 1; localStorage.setItem(k, v); } }, [KEY, JSON.stringify(old)]);
	await page.reload();
	await page.waitForSelector('.lr');
	await expect(page.locator('[data-c="L31.1"]')).toHaveText('2');
	await page.fill('#f-remarks', 'x');
	const names = (await state(page)).lith.map(l => l.name);
	expect(names.slice(names.indexOf('Mylonite'), names.indexOf('Mylonite') + 2)).toEqual(['Mylonite', 'Oxidized']);
	expect(names).not.toContain('Mafic volcanic');
	expect(names).not.toContain('Rusted');
});

test('clicking outside a pop-up closes it, and keeps a comment', async ({ page }) => {
	await open(page);
	const dlg = page.locator('#dlg');
	await page.click('#pj');
	await page.click('#dlg h2'); // inside, and its empty edge, leave it open
	const box = await dlg.boundingBox();
	await page.mouse.click(box.x + 6, box.y + 6);
	await expect(dlg).toBeVisible();
	await page.mouse.click(box.x - 40, box.y + 40);
	await expect(dlg).toBeHidden();
	await page.click('#pj');
	await page.click('#pjw');
	await page.fill('#n-n', 'Half typed');
	const name = await page.locator('#n-n').boundingBox();
	await page.mouse.move(name.x + 60, name.y + 10); // selecting text and letting go outside isn't a click outside
	await page.mouse.down();
	await page.mouse.move(5, name.y + 10);
	await page.mouse.up();
	await expect(dlg).toBeVisible();
	await page.mouse.click(5, 400);
	await expect(dlg).toBeHidden();
	expect(await page.locator('#pjn').innerText()).not.toContain('Half');
	await page.dblclick('.nm:has-text("Granite")');
	await page.fill('#nt', 'pink');
	await page.mouse.click(5, 400);
	await expect(dlg).toBeHidden();
	await page.fill('#f-no', 'A-1');
	expect((await state(page)).samples[0].n.L8).toBe('pink');
});

test('coordinates as other programs export them: zones in the datum column, both kinds, and degrees and minutes', async ({ page }) => {
	await open(page);
	const load = async text => {
		await page.click('nav [data-v=setup]');
		await page.click('#imp');
		await page.setInputFiles('#lf', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
		await expect(page.locator('#ia')).toBeEnabled();
	};
	const geo = async no => { const g = (await state(page)).samples.find(s => s.no === no).geo; return g && [g.x, g.y, g.z, g.d].join(' '); };
	await load('Sample,Easting,Northing,Datum\nA-1,512345,6112345,13V\nA-2,612345,6212345,12V\nA-3,512345,5412345,13U\nA-4,512345,5412345,NAD83 / UTM zone 13N\nA-5,512345,5412345,WGS84 13U\n');
	await expect(page.locator('#izz')).toBeHidden(); // every row says its zone
	await expect(page.locator('#izd')).toBeVisible(); // but not its datum
	await page.click('#ia');
	expect([await geo('A-1'), await geo('A-2'), await geo('A-3'), await geo('A-4'), await geo('A-5')]).toEqual(['512345 6112345 13N NAD83', '612345 6212345 12N NAD83', '512345 5412345 13N NAD83', '512345 5412345 13N NAD83', '512345 5412345 13N WGS84']);
	await load('Sample,Easting,Northing,Datum,Lat,Long\nB-1,512345,6112345,13V,55.15512,-104.80633\n');
	await expect(page.locator('#in')).toContainText('latitude and longitude are used');
	await page.click('#ia');
	expect(await geo('B-1')).toBe('-104.80633 55.15512  NAD83');
	await load('Sample,Easting,Northing,Datum,Lat,Long\nB-2,512345,6112345,13V,55.2,-104.8\n');
	await expect(page.locator('#in')).toContainText('rounded');
	await page.click('#ia');
	expect(await geo('B-2')).toBe('512345 6112345 13N NAD83');
	await load('Sample,Lat,Long\nC-1,"55° 30\' 36"" N","105° 15\' 0"" W"\nC-2,55 30.6,-105 15\nC-3,55.12345,105.12345\n');
	await expect(page.locator('#in')).toContainText('1 has a longitude east of zero');
	await page.click('#ia');
	expect([await geo('C-1'), await geo('C-2')]).toEqual(['-105.25 55.51  NAD83', '-105.25 55.51  NAD83']);
	await page.click('#home');
	await page.click('#geo');
	await page.click('[data-gk="1"]');
	await page.fill('#gx', '512345');
	await page.fill('#gy', '6112345');
	await page.fill('#gz', '13V');
	await page.click('#gk');
	expect((await state(page)).samples.some(s => s.geo?.z === '13N')).toBe(true);
});

test('headings and buttons stay put from tab to tab', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 800 });
		const at = [];
		for (const v of ['samples', 'summary', 'setup']) {
			await page.click(`nav [data-v=${v}]`);
			at.push(await page.evaluate(v => { const m = document.getElementById('v-' + v), y = x => { const b = x.getBoundingClientRect(); return Math.round(b.top + b.height / 2); }; const s = [...m.querySelectorAll('.vh > *')].filter(x => x.offsetParent); return [...new Set(s.map(y))].concat(Math.round(s.at(-1).getBoundingClientRect().right), Math.round(m.querySelector('.vh').nextElementSibling.getBoundingClientRect().top)); }, v));
		}
		expect(at[1]).toEqual(at[0]);
		expect(at[2]).toEqual(at[0]);
	}
});

test('samples can be sorted or dragged into order, and the list beside Count and other devices follow', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	await page.fill('#it', 'S-10\nS-9\nS-2\nS-1\nS-30');
	await page.click('#ia');
	const list = p => p.locator('#slist .sm > div:nth-child(2) > b').allInnerTexts(), side = p => p.locator('.sr bdi').allInnerTexts();
	expect(await list(page)).toEqual(['S-10', 'S-9', 'S-2', 'S-1', 'S-30']);
	await page.selectOption('#ssel', 'no');
	expect(await list(page)).toEqual(['S-1', 'S-2', 'S-9', 'S-10', 'S-30']);
	expect(await side(page)).toEqual(['S-1', 'S-2', 'S-9', 'S-10', 'S-30']);
	const grip = n => page.locator(`#slist .sm:has(b:text-is("${n}")) .hd`);
	await grip('S-30').click();
	await grip('S-2').click({ modifiers: ['Control'] });
	const a = await grip('S-2').boundingBox(), b = await grip('S-1').boundingBox();
	await page.mouse.move(a.x + 10, a.y + 10);
	await page.mouse.down();
	await page.mouse.move(b.x + 10, b.y + 20, { steps: 4 });
	await page.mouse.move(b.x + 10, b.y + 3, { steps: 4 });
	await page.waitForTimeout(80);
	await page.mouse.up();
	const want = ['S-30', 'S-2', 'S-1', 'S-9', 'S-10'];
	expect(await list(page)).toEqual(want);
	await expect(page.locator('#ssel')).toHaveValue('mine');
	await page.click('#toast button');
	expect(await list(page)).toEqual(['S-1', 'S-2', 'S-9', 'S-10', 'S-30']);
	await page.selectOption('#ssel', 'za');
	await grip('S-1').focus();
	await page.keyboard.press('ArrowUp');
	expect(await list(page)).toEqual(['S-30', 'S-10', 'S-9', 'S-1', 'S-2']);
	await page.click('nav [data-v=count]');
	await page.click('.sr >> nth=0');
	await page.keyboard.press('Control+ArrowDown');
	await expect(page.locator('#f-no')).toHaveValue('S-10');
	await syncNow(page);
	const other = await device();
	await connect(other, key);
	await other.click('nav [data-v=samples]');
	expect(await list(other)).toEqual(['S-30', 'S-10', 'S-9', 'S-1', 'S-2']);
	expect(await side(other)).toEqual(['S-30', 'S-10', 'S-9', 'S-1', 'S-2']);
});

test('the sides can be resized, remembered and reset', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 800 });
	await open(page);
	const wide = () => page.evaluate(() => ['side', 'rp'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().width)));
	const first = await wide();
	expect(first).toEqual([256, 325]);
	const drag = async (id, by) => {
		const b = await page.locator(id).boundingBox();
		await page.mouse.move(b.x + 5, 400);
		await page.mouse.down();
		await page.mouse.move(b.x + 5 + by, 400, { steps: 4 });
		await page.mouse.up();
	};
	await drag('#gL', 80);
	await drag('#gR', -60);
	expect(await wide()).toEqual([336, 385]);
	await page.reload();
	await page.waitForSelector('.lr');
	expect(await wide()).toEqual([336, 385]);
	await page.locator('#gL').dblclick({ position: { x: 5, y: 300 } });
	await page.locator('#gR').dblclick({ position: { x: 5, y: 300 } });
	expect(await wide()).toEqual(first);
	await page.click('#pj');
	await page.click('#pjd');
	await expect(page.locator('#dlg h2')).toHaveText('Delete projects');
});

test('on a phone samples are dragged by touch, and tapping handles picks several', async ({ browser }) => {
	const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), page = await c.newPage();
	await open(page);
	await page.tap('nav [data-v=samples]');
	await page.tap('[data-ex]');
	const list = () => page.locator('#slist .sm > div:nth-child(2) > b').allInnerTexts(), first = await list(), grip = i => page.locator('#slist .hd').nth(i);
	await grip(2).tap();
	await grip(0).tap();
	await expect(page.locator('#slist .hd i')).toHaveText(['2', '', '1', ...Array(12).fill('')]);
	const cdp = await c.newCDPSession(page), a = await grip(2).boundingBox(), b = await page.locator('#slist .sm').nth(1).boundingBox(), x = a.x + 15;
	const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
	await touch('touchStart', a.y + 20);
	for (let i = 1; i <= 8; i++) await touch('touchMove', a.y + 20 + ((b.y + b.height - 4 - a.y - 20) * i) / 8);
	await page.waitForTimeout(80);
	await touch('touchEnd');
	expect(await list()).toEqual([first[1], first[2], first[0], ...first.slice(3)]);
	await c.close();
});

test('a sample with fewer pebbles than the target can be marked as completed', async ({ page, device }) => {
	const { readFile } = await import('node:fs/promises');
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'F-1');
	await expect(page.locator('#next')).toBeDisabled();
	await tap(page, 'Granite', 'Rounded');
	await tap(page, 'Diorite', 'Rounded');
	await page.click('#next');
	await expect(page.locator('#tot')).toHaveText('2 / 2');
	await tap(page, 'Diorite', 'Rounded');  // one more turned up
	await expect(page.locator('#tot')).toHaveText('3 / 3');
	await page.click('#next');
	await expect(page.locator('#tot')).toHaveText('3 / 100');
	await page.click('#next');  // it stays on the same sample
	await expect(page.locator('#dlg')).toBeHidden();
	await expect(page.locator('#next')).toContainText('Completed');
	await expect(page.locator('#f-no')).toHaveValue('F-1');
	await expect(page.locator('#toast')).toContainText('F-1 is completed, with 3 pebbles');
	await page.click('#sda');  // New, at the top of the list
	await expect(page.locator('#f-no')).toHaveValue('F-2');
	await tap(page, 'Granite', 'Rounded');
	await page.click('#toast button');  // Undo goes back to it
	await expect(page.locator('#tot')).toHaveText('3 / 100');
	await page.click('#next');
	await syncNow(page);
	const other = await device();
	await connect(other, key);
	const all = async p => Object.fromEntries((await state(p)).samples.filter(s => s.no).map(s => [s.no, !!s.all]));
	expect(await all(other)).toMatchObject({ 'F-1': true, 'F-2': false });
	await other.click('nav [data-v=summary]');
	await expect(other.locator('#sumv')).toContainText('1 of 100 pebbles');  // only F-2 needs attention
	await expect(other.locator('#sumv')).not.toContainText('3 of 100');
	await other.click('nav [data-v=count]');  // and unmarking it goes back the other way
	await other.click('.sr:has-text("F-1")');
	await other.click('#next');
	await syncNow(other);
	await syncNow(page);
	expect(await all(page)).toMatchObject({ 'F-1': false, 'F-2': false });
	await page.click('.sr:has-text("F-1")');
	await page.click('#next');
	await page.click('nav [data-v=setup]');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#x-d').then(() => page.click('#ek'))]);
	const third = await device();
	await open(third);
	await third.setInputFiles('#lf', { name: 'x.xlsx', mimeType: '', buffer: await readFile(await file.path()) });
	await expect.poll(() => all(third)).toMatchObject({ 'F-1': true, 'F-2': false });
});

test('ticked projects are archived or deleted without a second list', async ({ page }) => {
	await open(page);
	for (const n of ['A', 'B', 'C']) await project(page, n);
	await page.fill('#f-no', 'C-1');
	const tick = async (...n) => { await page.click('#pj'); for (const b of await page.locator('[data-t]').all()) await b.setChecked(n.includes(await b.getAttribute('data-t'))); };
	const names = async () => (await state(page)).projects.map(q => q.name + (q.archived ? '*' : '')).sort();
	await tick('A', 'B');
	await expect(page.locator('#pja')).toHaveAttribute('aria-label', 'Archive 2');
	await page.click('#pja');
	await expect(page.locator('#dlg')).toBeHidden();
	expect(await names()).toEqual(['A*', 'B*', 'C', 'Recon Till Sampling Proj.']);
	await page.click('#pj');
	await page.click('#pjl summary');
	await page.check('[data-t="A"]');
	await expect(page.locator('#pja')).toHaveAttribute('aria-label', 'Bring back 1');
	await page.click('#pja');
	expect(await names()).toEqual(['A', 'B*', 'C', 'Recon Till Sampling Proj.']);
	await tick('A', 'C');
	await page.click('#pjd');
	await expect(page.locator('#dlg h2')).toHaveText('Delete 2 projects?');  // C has a sample, so it asks once
	await page.click('#ky');
	expect(await names()).toEqual(['B*', 'Recon Till Sampling Proj.']);
	await page.click('#pj');
	await page.click('#pjd');  // nothing ticked: the list
	await expect(page.locator('#ckl')).toBeVisible();
});

test('the Samples table has headings that stay in view and sort', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	await page.fill('#it', 'H-1 to H-40');
	await page.click('#ia');
	const at = () => page.evaluate(() => { const y = e => Math.round(e.getBoundingClientRect().top); return [y(document.querySelector('.smh')), y(document.getElementById('scr'))]; });
	await page.evaluate(() => { document.getElementById('scr').scrollTop = 600; });
	const [head, top] = await at();
	expect(head).toBe(top);
	await expect(page.locator('.smh > span:visible')).toContainText(['Sample', 'Collected', 'Logged', 'Pebbles', 'Most common']);
	const x = await page.evaluate(() => { const v = s => [...document.querySelector(s).children].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().left)); return [v('.smh'), v('.sm')]; });
	expect(x[0]).toEqual(x[1]);  // lined up with the rows
	await page.click('[data-st=no]');
	await page.click('[data-st=za]');
	await expect(page.locator('#slist .sm b').first()).toHaveText('H-40');
	await expect(page.locator('#ssel')).toHaveValue('za');
	await page.setViewportSize({ width: 390, height: 800 });
	await page.evaluate(() => { document.getElementById('scr').scrollTop = 900; });
	const [h2, t2] = await at();
	expect(h2).toBe(t2);
	await expect(page.locator('.smh > span:visible')).toHaveText(['Sample↓', 'Pebbles']);
});

// map backgrounds never come from the real servers in a test
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkmPn/PwAF9gKqFjWb2QAAAABJRU5ErkJggg==', 'base64');
async function mapped(page, answer) {
	const asked = [];
	await page.route(/tile\.openstreetmap\.org|maps\.geogratis\.gc\.ca/, r => { asked.push(r.request()); return answer(r.request().url()) ? r.fulfill({ contentType: 'image/png', body: PNG }) : r.abort(); });
	await open(page);
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	await page.setInputFiles('#lf', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('Sample,Easting,Northing,Zone,Datum\nM-1,512345,6112345,13V,NAD83\nM-2,522345,6122345,13V,NAD83\nM-3,612345,6112345,12V,NAD83\nM-4,,,,\n') });
	await page.click('#ia');
	for (const [i, k] of [[0, 3], [1, 1]]) { await page.click('nav [data-v=count]'); await page.click(`.sr >> nth=${i}`); for (let n = 0; n < k; n++) await tap(page, 'Granite', 'Rounded'); await tap(page, 'Diorite', 'Rounded'); }
	await page.click('.sr >> nth=2');
	await tap(page, 'Diorite', 'Rounded');
	await page.click('nav [data-v=summary]');
	await expect(page.locator('#mc path.leaflet-interactive')).toHaveCount(3);
	return asked;
}

test('the map shows samples by lithology, opens them, and prints', async ({ page }) => {
	const asked = await mapped(page, () => true);
	await expect.poll(() => asked.length).toBeGreaterThan(3);
	expect(asked.every(q => q.url().startsWith('https://tile.openstreetmap.org/'))).toBe(true);
	expect((await asked[0].allHeaders()).referer).toBeTruthy();  // their rules ask for it
	await expect(page.locator('#mc .leaflet-control-attribution')).toContainText('OpenStreetMap');
	await expect(page.locator('#map .miss')).toHaveText('1 sample has no coordinates: M-4.');
	await page.selectOption('#ml', { label: 'Granite' });
	await expect(page.locator('#map .mt')).toContainText('Granite');
	await expect(page.locator('#cl')).toHaveValue('L8');  // the comparison below follows
	const size = () => page.locator('#mc path.leaflet-interactive').evaluateAll(a => a.map(x => Math.round(x.getBBox().width)));
	const s = await size();  // biggest share first
	expect(s[0]).toBeGreaterThan(s[1]);
	expect(s[1]).toBeGreaterThan(s[2]);
	await page.locator('#mc path.leaflet-interactive').first().click();
	const pop = page.locator('.leaflet-popup-content');
	await expect(pop).toContainText('M-1');
	await expect(pop).toContainText('75% (3 of 4)');
	await expect(pop).toContainText('55.15759, -104.80625');  // checked against a survey library
	await page.evaluate(() => { window.print = () => {}; });
	await page.click('#pv');
	await expect(page.locator('#print #mc path.leaflet-interactive')).toHaveCount(3);
	await page.click('main #mf');
	await expect(page.locator('body > #map.fs')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('main #map')).toBeVisible();
	await page.locator('main #mc path.leaflet-interactive').first().click();
	await page.click('#sumv .leaflet-popup-content button');
	await expect(page.locator('#f-no')).toHaveValue('M-1');
});

test('a background that will not load gives way to the next, then to a plain grid', async ({ page }) => {
	const asked = await mapped(page, u => u.includes('openstreetmap'));
	await page.selectOption('#mb', 'topo');
	await expect(page.locator('#map .mn')).toContainText('so this is the street map');
	expect(asked.some(q => q.url().includes('toporama'))).toBe(true);
	await page.unroute(/tile\.openstreetmap\.org|maps\.geogratis\.gc\.ca/);
	await page.route(/tile\.openstreetmap\.org/, r => r.abort());
	await page.click('.leaflet-control-zoom-in');  // tiles it hasn't seen yet
	await page.selectOption('#mb', 'grid');
	await page.selectOption('#mb', 'osm');
	await expect(page.locator('#map .mn')).toContainText('so this is a plain grid');
	await expect(page.locator('#mc .gl').first()).toContainText('°');
	await expect(page.locator('#mc path.leaflet-interactive')).toHaveCount(3);
	await page.context().setOffline(true);
	await page.selectOption('#mb', 'osm');
	await expect(page.locator('#map .mn')).toContainText('no internet connection');
	await page.context().setOffline(false);
});

test('samples filter by who logged them and by date, everywhere they are listed', async ({ page }) => {
	const { readFile } = await import('node:fs/promises');
	await open(page);
	const load = async text => { await page.setInputFiles('#lf', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(text) }); await page.click('#ia'); };
	await load('Sample,Date,Logged by\nA-1,2026-07-01,Ann\nA-2,2026-07-02,Bo\nA-3,2026-08-03,Ann\nA-4,2025-07-04,ann\nA-5,2026-07-05,Ann\n');
	const inList = () => page.locator('#slist .sm > div:nth-child(2) > b').allInnerTexts();
	const filter = async f => {
		await page.click('#fbt');
		for (const n of f.people || []) await page.locator('#fpl label', { hasText: n }).locator('input').check();
		if (f.month) await page.selectOption('#fq', { label: f.month });
		if (f.from) await page.fill('#fa', f.from);
		if (f.to) await page.fill('#fb', f.to);
		await page.click('#fok');
	};
	await filter({ people: ['Ann', 'Bo'], from: '2026-07-02', to: '2026-08-03' });  // several people, between two dates
	expect(await inList()).toEqual(['A-2', 'A-3', 'A-5']);
	await expect(page.locator('#fs')).toContainText('Ann, Bo, collected 2026-07-02 to 2026-08-03: 3 of 5');
	await page.click('#fs [data-cf]');
	await filter({ people: ['Ann'] });
	expect(await inList()).toEqual(['A-1', 'A-3', 'A-4', 'A-5']);
	await filter({ month: '2026' });
	expect(await inList()).toEqual(['A-1', 'A-3', 'A-5']);
	await filter({ month: 'July 2026' });
	await expect(page.locator('#fs')).toContainText('2 of 5');
	// dragging in a filtered list leaves the hidden samples where they are
	await page.locator('.sm[data-u] .hd').nth(1).focus();
	await page.keyboard.press('ArrowUp');
	expect(await inList()).toEqual(['A-5', 'A-1']);
	await page.click('nav [data-v=count]');
	await expect(page.locator('.sr')).toHaveCount(2);
	await expect(page.locator('#sdf')).toContainText('Filtered: Ann, collected July 2026');
	await page.click('.sr:has-text("A-1")');
	await tap(page, 'Granite', 'Rounded');
	await page.reload();
	await expect(page.locator('.sr')).toHaveCount(2);  // still on after a reload, and still shown
	await page.click('nav [data-v=summary]');
	await expect(page.locator('#sumv')).toContainText('1 of 2');
	await page.click('nav [data-v=count]');
	await page.fill('#f-by', 'Cy');  // no longer matches, but it is open, so it stays until you leave it
	await expect(page.locator('.sr')).toHaveCount(2);
	await page.click('.sr:has-text("A-5")');
	await expect(page.locator('.sr')).toHaveCount(1);
	await page.click('#dlc');
	await expect(page.locator('#p2')).toBeDisabled();
	await page.click('#p3');
	await page.click('#sdf button');
	await expect(page.locator('.sr')).toHaveCount(5);
	await expect(page.locator('#sdf')).toBeEmpty();
	await page.click('nav [data-v=samples]');
	expect(await inList()).toEqual(['A-5', 'A-2', 'A-3', 'A-4', 'A-1']);
	await filter({ month: '2025' });
	await page.click('#add');  // a new sample is never hidden
	await expect(page.locator('#toast')).toContainText('Filter cleared');
	await expect(page.locator('.sr')).toHaveCount(6);
	// CSV
	await page.click('.sr:has-text("A-1")');
	await page.fill('#f-remarks', 'Wet, "sticky"');
	await page.click('#dlc');
	const [one] = await Promise.all([page.waitForEvent('download'), page.click('#p1')]);
	expect(one.suggestedFilename()).toBe('Pebble counts - A-1.csv');
	const rows = (await readFile(await one.path(), 'utf8')).trim().split('\r\n');
	expect(rows).toHaveLength(2);
	const today = (await state(page)).samples.find(s => s.no === 'A-1').date;  // logged when counting began
	expect(today).toMatch(/^\d{4}-\d\d-\d\d$/);
	expect(rows[1]).toContain('A-1,Recon Till Sampling Proj.,2026-07-01,' + today + ',Cy,GRA,Granite,0,0,0,1,0,1,100,,1,');
	expect(rows[1]).toContain('"Wet, ""sticky"""');
});

test('only text worth copying can be selected', async ({ page }) => {
	await open(page);
	const can = q => page.locator(q).first().evaluate(e => getComputedStyle(e).userSelect);
	expect(await can('#v-count label')).toBe('none');
	expect(await can('#f-no')).toBe('text');
	expect(await can('.nm')).toBe('none');
	await page.click('.nm');
	await expect(page.locator('#dlg')).toBeHidden();  // one click only selects it
	await expect(page.locator('.nm').first()).toBeFocused();
	await page.dblclick('.nm');
	expect(await can('#dlg .db p')).toBe('text');
	expect(await can('#dlg button')).toBe('none');
});

test('the date collected and the date logged are kept apart, through the Sheet, Excel and imports', async ({ page, device }) => {
	const { readFile } = await import('node:fs/promises');
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	const load = async (p, text) => { await p.setInputFiles('#lf', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(text) }); await expect(p.locator('#ia')).toBeEnabled(); };
	await load(page, 'Sample,Date logged,Sample date\nT-1,2026-10-02,2026-07-01\nT-2,,2026-07-02\n');
	await page.click('#ia');
	await load(page, 'Sample,Date collected\nT-2,2026-07-09\n');  // already here: gains the date
	await expect(page.locator('#in')).toContainText('Collected dates for 1 sample already here');
	await page.click('#ia');
	const dates = async p => (await state(p)).samples.filter(s => s.no).map(s => [s.no, s.coll, s.date]);
	const want = [['T-1', '2026-07-01', '2026-10-02'], ['T-2', '2026-07-09', '']];
	expect(await dates(page)).toEqual(want);
	await syncNow(page);
	const other = await device();
	await connect(other, key);
	expect(await dates(other)).toEqual(want);
	await page.click('nav [data-v=setup]');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#x-d').then(() => page.click('#ek'))]);
	const third = await device();
	await open(third);
	await third.setInputFiles('#lf', { name: 'x.xlsx', mimeType: '', buffer: await readFile(await file.path()) });
	await expect.poll(() => dates(third)).toEqual(want);
	await page.click('nav [data-v=count]');
	await page.click('.sr:has-text("T-1")');
	await page.click('.d-coll .fcal');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Enter');
	expect((await dates(page))[0]).toEqual(['T-1', '2026-07-02', '2026-10-02']);
});

test('importing reads the date collected from the sample number when the file has none', async ({ page }) => {
	await open(page);
	const load = async text => { await page.setInputFiles('#lf', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(text) }); await expect(page.locator('#in')).not.toBeEmpty(); };
	const dates = async () => Object.fromEntries((await state(page)).samples.filter(s => s.no).map(s => [s.no, s.coll]));
	const rows = [
		['Person Name_2026_07_13_1442', '', '2026-07-13'],
		['Person Name_20260823_1213', '', '2026-08-23'],
		['Person Name_202608241213', '', '2026-08-24'],
		['20260825', '', '2026-08-25'],
		['Person Name_20260826_1213', '2026-08-01', '2026-08-01'],  // the file's own date comes first
		['TS_20261345_1', '', ''],  // no 13th month
		['TS_2026_0713', '', ''],
		['TS_20990101', '', ''],  // hasn't happened yet
		['TS-120260713', '', ''],  // part of a longer number
		['TS-26-001', '', ''],
	];
	await load('Sample,Date collected\n' + rows.map(r => r.slice(0, 2).join(',')).join('\n'));
	await expect(page.locator('#idnl')).toContainText('(4 samples)');
	await expect(page.locator('#pv0')).toContainText('2026-07-13');
	await page.uncheck('#idn');
	await expect(page.locator('#pv0')).not.toContainText('2026-07-13');
	await page.check('#idn');
	await page.click('#ia');
	expect(await dates()).toEqual(Object.fromEntries(rows.map(r => [r[0], r[2]])));

	// pasted, with it turned off; then again with it on, which fills in only what's missing
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	await page.fill('#it', 'TS-26-001');
	await expect(page.locator('#idnl')).toBeHidden();
	await page.fill('#it', 'Another_20260901_0900');
	await page.uncheck('#idn');
	await page.click('#ia');
	expect((await dates())['Another_20260901_0900']).toBe('');
	await page.click('nav [data-v=setup]');
	await page.click('#imp');
	await page.fill('#it', 'Another_20260901_0900\nPerson Name_20260826_1213');
	await page.click('#ia');
	expect((await dates())['Another_20260901_0900']).toBe('2026-09-01');
	expect((await dates())['Person Name_20260826_1213']).toBe('2026-08-01');
});

test('samples can be hidden and shown again, and open with a double-click', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await expect(page.locator('#ban')).toContainText('for demonstration purposes');
	await page.click('#bz');
	await expect(page.locator('#ban')).toBeHidden();
	await page.click('[aria-label="Hide EXAMPLE-02"]');
	await expect(page.locator('#slist .sm')).toHaveCount(15);  // still listed, fainter
	await expect(page.locator('#slist .hdn')).toHaveCount(1);
	await page.dblclick('.sm:has-text("EXAMPLE-04") .tp');
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-04');
	await expect(page.locator('.sr')).toHaveCount(14);
	await expect(page.locator('#sdf')).toContainText('1 sample hidden');
	await page.click('nav [data-v=summary]');
	await expect(page.locator('#kf')).toContainText('1,003');
	await page.reload();
	await expect(page.locator('#ban')).toBeHidden();
	await page.click('nav [data-v=samples]');
	await page.click('[aria-label="Show EXAMPLE-02"]');
	await expect(page.locator('#slist .hdn')).toHaveCount(0);
	await expect(page.locator('#slist .sm')).toHaveCount(15);
});

test('printing leaves out the header and footer the browser adds', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await page.evaluate(() => { window.print = () => {}; });
	await page.click('#ps');
	const size = async (o = {}) => (await page.pdf({ preferCSSPageSize: true, ...o })).length;
	expect(Math.abs(await size({ displayHeaderFooter: true }) - await size())).toBeLessThan(200);  // asking for them adds nothing
});

test('every pop-up has an X in the corner', async ({ page }) => {
	await open(page);
	for (const b of ['#pj', '#geo', '#pr', '#dlc', '.nm', '#ks', '#help']) {
		await page.locator(b).first()[b === '.nm' ? 'dblclick' : 'click']();
		const x = page.locator('#dlg [aria-label^=Close]');
		await expect(x).toHaveCount(1);
		await x.click();
		await expect(page.locator('#dlg')).toBeHidden();
	}
});

test('a button that is only an icon says what it does', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	for (const v of ['count', 'samples', 'summary', 'setup']) {
		await page.click(`nav [data-v=${v}]`);
		expect(await page.evaluate(() => [...document.querySelectorAll('button.ib')].filter(b => b.offsetParent && !(b.getAttribute('aria-label') && b.title)).map(b => b.outerHTML.slice(0, 80)))).toEqual([]);
	}
	// Setup: double-click a project to open its settings and to close them, or use its X
	const recon = page.locator('.pe[data-pe="Recon Till Sampling Proj."]');
	await recon.locator('.dim').first().dblclick();
	await expect(recon.locator('#dp')).toBeVisible();
	await recon.locator('#dp').dblclick();  // picks a word in the box, and leaves it open
	await expect(recon.locator('#dp')).toBeVisible();
	await recon.locator('.pr1 .dim').dblclick();
	await expect(page.locator('#plist #dp')).toHaveCount(0);
	await recon.locator('.pr1 .dim').dblclick();
	await recon.locator('.wx').click();
	await expect(page.locator('#plist #dp')).toHaveCount(0);
	await expect(page.locator('#pjn')).toHaveText('Example project');  // it doesn't switch projects
	await page.click('[aria-label="Hide Diorite"]');
	await expect(page.locator('[aria-label="Show Diorite"]')).toBeVisible();
	await page.click('nav [data-v=summary]');
});

test('a shared link has a picture', async ({ page }) => {
	await open(page);
	const meta = p => page.locator(`meta[property="og:${p}"]`).getAttribute('content');
	const img = await page.request.get(new URL('assets/png/' + (await meta('image')).split('/').pop(), page.url()).href);
	expect(img.ok()).toBe(true);
	const b = await img.body();
	expect([b.readUInt32BE(16), b.readUInt32BE(20)].map(String)).toEqual([await meta('image:width'), await meta('image:height')]);
});

test('a sample can be deleted from the Count page', async ({ page }) => {
	await open(page);
	await expect(page.locator('#sdel')).toBeDisabled();  // nothing to delete yet
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await page.click('nav [data-v=count]');
	await page.click('.sr:has-text("EXAMPLE-04")');
	await page.click('#sdel');
	await expect(page.locator('#dlg h2')).toHaveText('Delete EXAMPLE-04?');
	await page.click('#dy');
	await expect(page.locator('.sr')).toHaveCount(14);
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-05');  // the next one opens
	await page.click('#toast button');
	await expect(page.locator('.sr')).toHaveCount(15);
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-04');
	for (const width of [1920, 1280, 1120, 900, 390]) {  // the icons share a row, all the same width
		await page.setViewportSize({ width, height: 800 });
		const b = await page.evaluate(() => [...document.querySelectorAll('.tri .b')].filter(x => x.offsetParent).map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width)]; }));
		expect(new Set(b.map(x => x[0])).size).toBe(1);
		expect(Math.max(...b.map(x => x[1])) - Math.min(...b.map(x => x[1]))).toBeLessThanOrEqual(1);
		expect(b[0][1]).toBeGreaterThanOrEqual(46);
	}
});

test('opening a pop-up on a phone: no button is outlined', async ({ browser }) => {
	const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
	const page = await c.newPage();
	await open(page);
	for (const b of ['#pj', '#pick', '#help']) {
		await page.tap(b);
		await expect(page.locator('#dlg')).toBeVisible();
		expect(await page.evaluate(() => [...document.querySelectorAll('#dlg button:focus')].length)).toBe(0);
		await page.locator('#dlg [aria-label^=Close]').tap();
	}
	await c.close();
});

test('closing something opened from the project menu goes back to it', async ({ page }) => {
	await open(page);
	await project(page, 'B');
	const title = page.locator('#dlg h2'), back = async () => { await expect(title).toHaveText('Projects'); };
	await page.click('#pj');
	for (const [b, t] of [['#pjw', 'New project'], ['#pja', 'Archive projects'], ['#pjd', 'Delete projects']]) {
		await page.click(b);
		await expect(title).toHaveText(t);
		await page.click('.dx');
		await back();
		await page.click(b);
		await page.click('#dlg button:has-text("Cancel")');
		await back();
		await page.click(b);
		await expect(title).toHaveText(t);
		await page.keyboard.press('Escape');
		await back();
	}
	await page.dblclick('[data-p="B"]');
	await expect(title).toHaveText('Edit project');
	await page.click('#ez');
	await back();
	await page.keyboard.press('Escape');  // and from the menu itself, back to the page
	await expect(page.locator('#dlg')).toBeHidden();
	await page.fill('#f-no', 'B-1');
	await page.click('#pj');
	await page.check('[data-t="B"]');
	await page.click('#pjd');
	await page.click('#kz');  // keep it: what was ticked still is
	await back();
	await expect(page.locator('[data-t="B"]')).toBeChecked();
	await page.click('.dx');
	await page.click('nav [data-v=setup]');  // the same pop-ups opened from Setup close to Setup
	await page.click('#pnew');
	await page.click('.dx');
	await expect(page.locator('#dlg')).toBeHidden();
	await page.click('#pj');
	await page.click('#pjw');
	await page.fill('#n-n', 'C');
	await page.click('#n-k');
	await expect(page.locator('#dlg')).toBeHidden();
	await expect(page.locator('#pjn')).toHaveText('C');
});

test('on a phone the pages line up, and the sample pop-up looks like the list beside Count', async ({ browser }) => {
	const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
	const page = await c.newPage();
	await open(page);
	await page.tap('nav [data-v=samples]');
	await page.tap('[data-ex]');
	await page.tap('#bz');
	const edges = q => page.locator(q).first().evaluate(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
	const list = await edges('.smh');
	await page.tap('#home');
	expect(await edges('#hd')).toEqual(list);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
	await page.tap('#pick');
	await expect(page.locator('#dlg h2')).toHaveText('Samples');
	await expect(page.locator('#pl .sr i')).toHaveCount(15);
	const rows = await page.locator('#pl .sr').evaluateAll(a => a.slice(0, 3).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.width]; }));
	expect(new Set(rows.map(String)).size).toBe(1);  // one under another, the full width
	expect(rows[0][1]).toBe(await page.locator('#dlg').evaluate(e => e.clientWidth));
	for (const x of ['#px', '#qx']) expect(await page.locator(x + ' svg').evaluate(e => getComputedStyle(e).stroke)).not.toBe('none');  // the X can be seen
	await page.fill('#pq', '-07');
	await page.tap('#pl .sr');
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-07');
	await page.tap('#pick');
	const top = () => page.locator('#pl').evaluate(l => Math.round(l.querySelector('[aria-current]').getBoundingClientRect().top - l.getBoundingClientRect().top - l.clientTop));
	expect(await top()).toBe(0);  // the current sample is the first one showing
	await page.tap('#pd');
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-08');
	await expect(page.locator('#pl [aria-current]')).toContainText('EXAMPLE-08');
	expect(await top()).toBeGreaterThan(20);  // the list stays put
	await page.tap('#pu');
	await page.tap('#pu');
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-06');
	expect(await top()).toBe(0);
	await page.fill('#pq', '-15');  // a search that leaves the current one out
	await page.tap('#pd');
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-15');
	await expect(page.locator('#pd')).toBeDisabled();
	const [button, box] = [await page.locator('#pn').boundingBox(), await page.locator('dialog[open]').boundingBox()];  // in the lower right
	expect(box.x + box.width - button.x - button.width).toBeLessThan(20);
	expect(box.y + box.height - button.y - button.height).toBeLessThan(20);
	await page.tap('#pn');
	if (await page.locator('#ga').isVisible()) await page.tap('#ga');  // the last one was short
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-16');
	await c.close();
});

test('on a phone the page reaches the bottom edge, and its end clears the home indicator', async ({ browser }) => {
	const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
	const page = await c.newPage();
	const cdp = await c.newCDPSession(page);
	await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
	await open(page);
	const bottom = q => page.locator(q).evaluate(e => Math.round(e.getBoundingClientRect().bottom));
	expect(await bottom('#scr')).toBe(800);
	await page.locator('#scr').evaluate(e => e.scrollTo(0, e.scrollHeight));
	expect(await bottom('#sdel')).toBeLessThanOrEqual(800 - 34);
	await c.close();
});

test('the Excel file uses tables, with a heading of its own for every column', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'TS-1');
	await tap(page, 'Granite', 'Rounded');
	await expect.poll(async () => (await state(page)).samples.some(s => s.no === 'TS-1' && Object.keys(s.c).length)).toBe(true);
	await page.evaluate(k => {  // names Excel could trip over, and a number used twice
		const s = JSON.parse(localStorage[k]), one = s.samples.find(x => x.no === 'TS-1');
		["Joe's [odd] #1", '>25% mafic', 'Total', 'granite'].forEach((name, i) => { s.lith.push({ id: 'Odd' + i, code: '', name, ask: '', off: false }); one.c['Odd' + i] = [i + 1, 0, 0, 0, 0]; });
		s.samples.push({ ...one, uid: 'again' });
		s.t = 9e12;
		localStorage[k] = JSON.stringify(s);
	}, KEY);
	await page.reload();
	await page.click('nav [data-v=setup]');
	await page.click('#x-d');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#ek')]);
	const book = await page.evaluate(async data => {
		const wb = new ExcelJS.Workbook();
		await wb.xlsx.load(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);
		return wb.worksheets.map(w => ({
			name: w.name,
			tables: w.getTables().map(t => (t.table || t[0].table)).map(t => ({ name: t.name, columns: t.columns.map(c => c.name) })),
			heads: w.getRow(1).values.slice(1).map(String),
			formulas: w.getSheetValues().slice(2).flat().filter(v => v?.formula).map(v => v.formula),
			labels: w.name === 'Samples' ? w.getColumn(14).values.slice(2) : [],
		}));
	}, (await (await import('node:fs/promises')).readFile(await file.path())).toString('base64'));
	expect(book.flatMap(w => w.tables.map(t => t.name))).toEqual(['Samples', 'Counts', 'LithologyCounts', 'LithologyPercent', 'Lithologies']);
	for (const w of book) for (const t of w.tables) {
		expect(t.columns).toEqual(w.heads);
		expect(new Set(t.columns.map(c => c.toLowerCase())).size).toBe(t.columns.length);
	}
	const all = book.flatMap(w => w.formulas);
	expect(all.length).toBeGreaterThan(100);
	expect(all.filter(f => /!\$?[A-Z]/.test(f))).toEqual([]);  // no addresses on other sheets
	expect(all.some(f => f.includes("[Joe''s '[odd'] '#1]"))).toBe(true);
	expect(book.find(w => w.name === 'Samples').labels).toEqual(['TS-1', 'TS-1 (2)']);
});

test('a reload comes back to where you were', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await page.click('#bz');
	const top = () => page.evaluate(() => Math.round(document.getElementById('scr').scrollTop));
	for (const v of ['samples', 'summary', 'setup', 'count']) {
		await page.click(`nav [data-v=${v}]`);
		if (v === 'count') await page.click('.sr:has-text("EXAMPLE-12")');
		await page.evaluate(() => { document.getElementById('scr').scrollTop = 240; });
		const was = await top();
		expect(was).toBeGreaterThan(100);
		await page.reload();
		await expect(page.locator('#v-' + v)).toBeVisible();
		await expect.poll(top).toBe(was);
	}
	await expect(page.locator('#f-no')).toHaveValue('EXAMPLE-12');
	await page.click('nav [data-v=setup]');  // a project's settings that were open or closed stay so
	await page.dblclick('.pe[data-pe="Recon Till Sampling Proj."] .dim');
	await page.reload();
	await expect(page.locator('.pe[data-pe="Recon Till Sampling Proj."] #dp')).toBeVisible();
	const later = await page.context().newPage();  // opened again within the day
	await later.goto(page.url());
	await expect(later.locator('#v-setup')).toBeVisible();
	const next = await page.context().newPage();  // the next day starts on Count
	await next.addInitScript(() => { for (const s of [localStorage, sessionStorage]) s.setItem('pebble-place', JSON.stringify({ v: 'setup', y: 0, t: Date.now() - 864e5 })); });
	await next.goto(page.url());
	await expect(next.locator('#v-count')).toBeVisible();
});

test('the sidebar button says New sample, or just New when the sidebar is narrow', async ({ page }) => {
	await open(page);
	await page.click('nav [data-v=samples]');
	await page.click('[data-ex]');
	await page.click('#home');
	await expect(page.locator('#sda')).toHaveText('New sample', { useInnerText: true });
	const g = await page.locator('#gL').boundingBox();
	await page.mouse.move(g.x + 5, 300);
	await page.mouse.down();
	await page.mouse.move(100, 300);
	await page.mouse.up();
	await expect(page.locator('#sda')).toHaveText('New', { useInnerText: true });
	await page.locator('#gL').dblclick({ position: { x: 5, y: 300 } });
	await expect(page.locator('#sda')).toHaveText('New sample', { useInnerText: true });
});

test('the sample fields take two rows before they get cramped', async ({ page }) => {
	await open(page);
	const rows = () => page.evaluate(() => new Set(['f-no', 'f-project', 'f-coll', 'f-date', 'f-by'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().top))).size);
	for (const [width, want] of [[1600, 1], [1400, 1], [1300, 2], [1150, 2], [920, 2], [700, 2]]) {
		await page.setViewportSize({ width, height: 800 });
		expect([width, await rows()]).toEqual([width, want]);
		for (const f of ['#f-no', '#f-project']) expect((await page.locator(f).boundingBox()).width).toBeGreaterThan(220);
	}
});

test('a message keeps its button beside the words, however long', async ({ page }) => {
	await open(page);
	await page.fill('#f-no', 'Michael Raiwet_20260712_1423_north');
	await tap(page, 'Granite', 'Rounded');
	for (const width of [1280, 390, 320]) {
		await page.setViewportSize({ width, height: 800 });
		await page.click('#next');
		const [t, w, b] = await page.evaluate(() => ['#toast', '#toast span', '#toast button'].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, m: (r.top + r.bottom) / 2 }; }));
		expect(b.l).toBeGreaterThanOrEqual(w.r);
		expect(Math.abs(b.m - w.m)).toBeLessThanOrEqual(1.5);
		expect(b.t > t.t && b.b < t.b && b.r < t.r && t.l >= 0 && t.r <= width).toBe(true);
		await page.click('#toast button');
		await expect(page.locator('#toast')).toBeHidden();
	}
});

test('app.js is what src/ makes', async () => {
	const { build } = await import('../tools/build.mjs');
	const { readFile } = await import('node:fs/promises');
	expect(await readFile('../docs/assets/js/app.js', 'utf8'), 'run: node tools/build.mjs').toBe(build());
});

test('open in two tabs, each keeps what the other does', async ({ page, context }) => {
	await open(page);
	await page.fill('#f-no', 'T-1');
	await tap(page, 'Granite', 'Rounded');
	const second = await context.newPage();
	await open(second);
	await second.click('#sda');
	await second.fill('#f-no', 'T-2');
	await tap(second, 'Diorite', 'Rounded');
	await tap(page, 'Granite', 'Rounded');  // the first tab saves again
	await expect(page.locator('.sr')).toHaveCount(2);
	const all = [['T-1', { L8: [0, 0, 0, 2, 0] }, {}], ['T-2', { L2: [0, 0, 0, 1, 0] }, {}]];
	await expect.poll(() => samples(second)).toEqual(all);
	await second.click('.sr:has-text("T-1")');  // a deletion reaches the other one too, and stays deleted
	await second.click('#sdel');
	await second.click('#dy');
	await expect(page.locator('.sr')).toHaveCount(1);
	await page.click('.sr:has-text("T-2")');
	await tap(page, 'Granite', 'Rounded');
	await second.reload();
	expect((await samples(second)).map(s => s[0])).toEqual(['T-2']);
	expect((await samples(second))[0][1]).toEqual({ L2: [0, 0, 0, 1, 0], L8: [0, 0, 0, 1, 0] });
});

test('two tabs that save at the same moment lose nothing', async ({ page, context }) => {
	await open(page);
	await page.fill('#f-no', 'S-1');
	const second = await context.newPage();
	await open(second);
	await second.click('#sda');
	await second.fill('#f-no', 'S-2');
	const go = (p, l) => p.evaluate(async l => { for (let i = 0; i < 12; i++) { document.querySelector(`button[aria-label^="${l}, Rounded,"]`).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await new Promise(r => setTimeout(r, 7)); } }, l);
	const before = await samples(page);
	expect(before.map(s => s[0])).toEqual(['S-1', 'S-2']);
	await page.bringToFront();
	for (let i = 0; i < 5; i++) await Promise.all([tap(page, 'Granite', 'Rounded'), second.evaluate(() => { document.activeElement?.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z' })); })]);
	await expect.poll(async () => (await samples(page)).find(s => s[0] === 'S-1')?.[1].L8?.[3]).toBe(5);
	expect((await samples(page)).map(s => s[0])).toEqual(['S-1', 'S-2']);
});

test('damaged data can’t stop it from opening', async ({ page, context }) => {
	await open(page);
	await page.fill('#f-no', 'D-1');
	await tap(page, 'Granite', 'Rounded');
	await page.waitForTimeout(500);
	const spoil = change => page.evaluate(([k, change]) => { const s = JSON.parse(localStorage.getItem(k)); s.t = Date.now() + 1e6; new Function('s', change)(s); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, change]);
	// parts of the wrong kind: the good samples stay
	await spoil('s.samples.push(null, { uid: "bad", no: 7, project: s.cp, c: { L8: "x", L2: [1, -4, "2"] }, n: null, geo: { x: "?" }, date: "soon" }); s.projects.push({}, null); s.sc = 5; s.lith.push({ name: "No id" }); s.del = null');
	await page.reload();
	await page.waitForSelector('.lr');
	await expect(page.locator('.sr')).toHaveCount(2);
	await page.fill('#f-by', 'Me');  // it saves again, now without the damage
	expect(await samples(page)).toEqual(expect.arrayContaining([['D-1', { L8: [0, 0, 0, 1, 0] }, {}]]));
	expect((await samples(page)).find(s => s[0] === '7')?.[1].L2).toEqual([1, 0, 2, 0, 0]);
	// one copy unreadable: the other one is used
	await page.waitForTimeout(500);
	await page.evaluate(k => localStorage.setItem(k, '{"samples":[{"no":'), KEY);
	await page.reload();
	await page.waitForSelector('.lr');
	await expect.poll(() => page.evaluate(() => document.querySelectorAll('.sr').length)).toBe(2);
	// both: it says so, and gives back what was there
	const other = await context.newPage();
	await other.addInitScript(k => { if (!sessionStorage.getItem('done')) { sessionStorage.setItem('done', 1); localStorage.setItem(k, 'not samples at all'); indexedDB.deleteDatabase('pebble-counter'); } }, KEY);
	await page.close();
	await other.goto('./');
	await expect(other.locator('#dlg h2')).toContainText('couldn’t be opened');
	const { readFile } = await import('node:fs/promises');
	const [file] = await Promise.all([other.waitForEvent('download'), other.click('#dmg')]);
	expect(await readFile(await file.path(), 'utf8')).toBe('not samples at all');
	await other.click('.dx');
	await other.fill('#f-no', 'After');
	await tap(other, 'Granite', 'Rounded');
	expect((await samples(other)).map(s => s[0])).toEqual(['After']);
});

test('an unexpected error says the counts are safe, and if it can’t start, it gives them back', async ({ browser }) => {
	const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
	const page = await c.newPage();
	await open(page);
	await page.fill('#f-no', 'E-1');
	await tap(page, 'Granite', 'Rounded');
	await page.waitForTimeout(800);
	await page.evaluate(() => { setTimeout(() => { throw new Error('made up for the test'); }); });
	await expect(page.locator('#toast')).toContainText('Your counts are saved');
	await page.click('#toast button');
	await expect(page.locator('#toast')).toContainText('Copied');
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied).toContain('made up for the test');
	expect(copied).toContain('Pebble counter 1.');
	await page.route('**/lithologies.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));  // half the page missing
	await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); });
	await page.reload();
	await expect(page.locator('#rescue')).toContainText('couldn’t start');
	const { readFile } = await import('node:fs/promises');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#rs2')]);
	expect(JSON.parse(await readFile(await file.path(), 'utf8')).samples[0].no).toBe('E-1');
	await c.close();
});

test('a sync that never answers lets go, and text that looks like a formula stays text', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await connect(page, key);
	await page.click('nav [data-v=count]');
	await page.fill('#f-no', 'F-1');
	await page.fill('#f-remarks', '=10 clasts');
	await tap(page, 'Granite', 'Rounded');
	await syncNow(page);
	expect(JSON.stringify(await table('Samples'))).toContain('" =10 clasts"');
	const other = await device();
	await connect(other, key);
	expect((await state(other)).samples.find(s => s.no === 'F-1').remarks.trim()).toBe('=10 clasts');
	await page.click('#dlc');
	const { readFile } = await import('node:fs/promises');
	const [file] = await Promise.all([page.waitForEvent('download'), page.click('#p1')]);
	expect(await readFile(await file.path(), 'utf8')).not.toMatch(/,=/);
	await page.addInitScript(() => { const wait = AbortSignal.timeout.bind(AbortSignal); AbortSignal.timeout = ms => wait(ms > 60000 ? 300 : ms); });
	await page.route('https://script.google.com/**', () => {});  // no answer, ever
	await page.goto('./');
	await expect(page.locator('#xls')).toContainText('Google took too long');
});

test('a wrong date in a workbook doesn’t stop the rest', async ({ page }) => {
	await open(page);
	await page.setInputFiles('#lf', { name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('Sample,Date\nW-1,2026-13-45\nW-2,2026-07-02\nW-3,soon 9\n') });
	await page.click('#ia');
	expect((await state(page)).samples.map(s => [s.no, s.coll])).toEqual([['W-1', ''], ['W-2', '2026-07-02'], ['W-3', '']]);
});
