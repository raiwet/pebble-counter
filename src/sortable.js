// Lists whose rows can be dragged into order, or moved with the keyboard.

/* Handles: click, Ctrl-click and Shift-click pick rows, and dragging any picked one moves them all, in the order they were picked.
   o: view, row (selector), id (of a row), ids (all, in order), name (of one), many (word for several), move(gap, picked, say) */
function makeSortable(B, o) {
	let ls = [],
		la = '',
		ld = null;
	const line = document.createElement('div'),
		tag = document.createElement('div');
	line.className = 'lline';
	tag.className = 'ltag';
	const rows = () => [...B.querySelectorAll(o.row)],
		mark = () => {
			const all = o.ids();
			ls = ls.filter((x) => all.includes(x));
			rows().forEach((x) => {
				const n = ls.indexOf(o.id(x));
				x.classList.toggle('lsel', n >= 0);
				x.querySelector('.hd').setAttribute('aria-pressed', n >= 0);
				x.querySelector('.hd i').textContent = n >= 0 && ls.length > 1 ? n + 1 : '';
			});
		};
	const pick = (id, e) => {
		const ids = o.ids(),
			add = e.ctrlKey || e.metaKey || e.pointerType === 'touch';
		if (e.shiftKey && ids.includes(la)) {
			const a = ids.indexOf(la),
				b = ids.indexOf(id),
				g = ids.slice(Math.min(a, b), Math.max(a, b) + 1);
			ls = add ? [...ls, ...g.filter((x) => !ls.includes(x))] : g;
		} else {
			la = id;
			ls = add ? (ls.includes(id) ? ls.filter((x) => x !== id) : [...ls, id]) : [id];
		}
		mark();
	};
	const end = (drop) => {
		const d = ld;
		ld = null;
		if (!d) return;
		cancelAnimationFrame(d.f);
		line.remove();
		tag.remove();
		document.body.classList.remove('ldr');
		B.querySelectorAll('.mv').forEach((x) => x.classList.remove('mv'));
		if (drop && d.on) o.move(d.at, ls, true);
	};
	const aim = () => {
		const d = ld;
		if (!d?.on) return;
		const s = $('scr'),
			b = s.getBoundingClientRect(),
			up = b.top + 60 - d.y,
			dn = d.y - (b.bottom - 60);
		if (up > 0) s.scrollTop -= Math.min(12, up / 4);
		else if (dn > 0) s.scrollTop += Math.min(12, dn / 4);
		const rs = rows();
		d.at = rs.filter((x) => {
			const q = x.getBoundingClientRect();
			return d.y > q.top + q.height / 2;
		}).length;
		const q = (rs[d.at] || rs.at(-1)).getBoundingClientRect(),
			z = B.getBoundingClientRect();
		line.style.top = (rs[d.at] ? q.top : q.bottom) - z.top - 2 + 'px';
		tag.style.transform = `translate(${d.x + 16}px,${d.y + 10}px)`;
		d.f = requestAnimationFrame(aim);
	};
	B.addEventListener('pointerdown', (e) => {
		const x = e.target.closest(o.row);
		if (!x || e.button || !e.target.closest('.hd')) return;
		ld = { id: o.id(x), x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
		B.setPointerCapture?.(e.pointerId);
	});
	B.addEventListener('pointermove', (e) => {
		const d = ld;
		if (!d) return;
		d.x = e.clientX;
		d.y = e.clientY;
		if (d.on || Math.hypot(d.x - d.sx, d.y - d.sy) < 5) return;
		d.on = true;
		if (!ls.includes(d.id)) {
			ls = [d.id];
			la = d.id;
			mark();
		}
		rows().forEach((x) => x.classList.toggle('mv', ls.includes(o.id(x))));
		tag.textContent = ls.length > 1 ? ls.length + ' ' + o.many : o.name(d.id);
		document.body.append(tag);
		B.append(line);
		document.body.classList.add('ldr');
		aim();
	});
	B.addEventListener('pointerup', (e) => {
		const d = ld;
		if (!d) return;
		if (!d.on) pick(d.id, e);
		end(true);
	});
	B.addEventListener('pointercancel', () => end());
	addEventListener('keydown', (e) => {
		if (e.key !== 'Escape' || currentView !== o.view || dialog.open) return;
		if (ld) end();
		else if (ls.length) {
			ls = [];
			mark();
		}
	});
	// Ctrl or Shift works anywhere on a row; an ordinary click elsewhere lets go
	B.addEventListener('mousedown', (e) => {
		const x = e.target.closest(o.row);
		if (!x || e.target.closest('.hd') || e.button || !mouseDesktop.matches) return;
		if ((e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest('button') && e.target !== document.activeElement) {
			e.preventDefault();
			pick(o.id(x), e);
		}
	});
	addEventListener('mousedown', (e) => {
		if (ls.length && currentView === o.view && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.target.closest?.('.hd,#toast')) {
			ls = [];
			mark();
		}
	});
	B.addEventListener('keydown', (e) => {
		const x = e.target.closest('.hd')?.closest(o.row);
		if (!x) return;
		const id = o.id(x);
		if (e.key === ' ' || e.key === 'Enter') {
			e.preventDefault();
			pick(id, { ctrlKey: e.ctrlKey || e.metaKey || e.key === ' ', shiftKey: e.shiftKey });
		} else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			e.preventDefault();
			if (!ls.includes(id)) {
				ls = [id];
				la = id;
			}
			const all = o.ids(),
				p = ls.map((y) => all.indexOf(y));
			o.move(e.key === 'ArrowUp' ? Math.max(0, Math.min(...p) - 1) : Math.min(all.length, Math.max(...p) + 2), ls, false);
			mark();
			rows()
				.find((y) => o.id(y) === id)
				?.querySelector('.hd')
				.focus();
		}
	});
	return mark;
}
const dragHandle = (n) =>
	`<button class="hd" aria-label="Move ${escapeHtml(n)}" title="Drag to move"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg><i></i></button>`;
// ids with the picked ones moved into the gap at `at`, together and in the order picked
const moveIds = (ids, at, p) => {
	const r = ids.filter((x) => !p.includes(x));
	r.splice(ids.slice(0, at).filter((x) => !p.includes(x)).length, 0, ...p);
	return r;
};
