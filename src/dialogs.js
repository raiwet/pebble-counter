// Pop-ups, and the date boxes with their calendar.

const setDate = (k, v) => {
	const s = currentSample();
	if (s[k] !== v) {
		s[k] = v;
		touchSample(s);
		renderSampleBar();
	}
};
// a box that takes a typed date, or opens the calendar (a mouse) or the phone's own picker
const setUpDateBox = (x, get, set) => {
	const w = x.parentNode,
		p = w.querySelector('.fdp');
	x.oninput = (e) => {
		if (x.selectionStart === x.value.length && !/^delete/.test(e.inputType || '')) {
			const d = x.value.replace(/\D/g, '').slice(0, 8);
			x.value = d.length > 6 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
		}
		if (!x.value || isDate(x.value)) set(x.value);
	};
	x.onblur = () => {
		if (x.value && !isDate(x.value)) {
			toast('The date should look like 2026-07-12.');
			x.value = get();
		}
	};
	p.onclick = () => {
		p.value = get();
		try {
			p.showPicker();
		} catch {}
	};
	p.onchange = () => {
		if (p.value) {
			x.value = p.value;
			set(p.value);
		}
	};
	w.querySelector('.fcal').onclick = () => openCalendar(w, x, get, set);
};
/* calendar for a mouse and keyboard; phones use their own. There is one, and it moves to the box that opened it. */
let openCalendar;
{
	const C = document.createElement('span');
	C.id = 'cal';
	C.hidden = true;
	C.setAttribute('role', 'dialog');
	C.setAttribute('aria-label', 'Choose a date');
	let Fw, Fx, Fget, Fset;
	const FB = () => Fw.querySelector('.fcal'),
		Z = (v) => new Date(v + 'T00:00:00Z'),
		I = (d) => d.toISOString().slice(0, 10),
		add = (v, n) => {
			const d = Z(v);
			d.setUTCDate(d.getUTCDate() + n);
			return I(d);
		},
		mon = (v, n) => {
			const d = Z(v),
				k = d.getUTCDate();
			d.setUTCDate(1);
			d.setUTCMonth(d.getUTCMonth() + n);
			d.setUTCDate(Math.min(k, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
			return I(d);
		};
	let at;
	const close = (f) => {
			if (C.hidden) return;
			C.hidden = true;
			FB().setAttribute('aria-expanded', false);
			if (f) FB().focus();
		},
		choose = (v) => {
			Fx.value = v;
			Fset(v);
			close(1);
		};
	const draw = () => {
		const m = at.slice(0, 7),
			f = Z(m + '-01'),
			s = add(m + '-01', -f.getUTCDay()),
			sel = Fget(),
			t = today();
		C.innerHTML = `<header><button data-m="-1" aria-label="Previous month">‹</button><b>${f.toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button data-m="1" aria-label="Next month">›</button></header><div class="cg">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((x) => `<span>${x}</span>`).join('')}${Array.from(
			{ length: 42 },
			(_, i) => add(s, i),
		)
			.map(
				(v) =>
					`<button data-v="${v}" class="${v.slice(0, 7) === m ? '' : 'o'}" tabindex="${v === at ? 0 : -1}" aria-selected="${v === sel}" ${v === t ? 'aria-current="date"' : ''}>${+v.slice(8)}</button>`,
			)
			.join('')}</div><footer><button data-v="${t}">Today</button><button data-v="">Clear</button></footer>`;
		C.querySelector(`.cg [data-v="${at}"]`).focus();
	};
	openCalendar = (w, x, get, set) => {
		if (!C.hidden) {
			const same = w === Fw && C.isConnected;
			close(same);
			if (same) return;
		}
		Fw = w;
		Fx = x;
		Fget = get;
		Fset = set;
		w.append(C);
		at = get() || today();
		C.hidden = false;
		FB().setAttribute('aria-expanded', true);
		draw();
	};
	for (const k of ['coll', 'date'])
		setUpDateBox(
			$('f-' + k),
			() => currentSample()[k] || '',
			(v) => setDate(k, v),
		);
	C.onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.m) {
			at = mon(at, +b.dataset.m);
			draw();
		} else choose(b.dataset.v);
	};
	C.onkeydown = (e) => {
		const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
		e.stopPropagation();
		if (n) at = add(at, n);
		else if (e.key === 'PageUp' || e.key === 'PageDown') at = mon(at, e.key === 'PageUp' ? -1 : 1);
		else {
			if (e.key === 'Escape') {
				e.preventDefault();
				close(1);
			}
			return;
		}
		e.preventDefault();
		draw();
	};
	document.addEventListener('pointerdown', (e) => {
		if (!e.target.closest('#cal,.fcal')) close();
	});
}
/* ---------- dialogs ---------- */
const dialog = $('dlg'),
	openDialog = (h, lg) => {
		dialog.innerHTML =
			h +
			(h.includes('class="dh"')
				? ''
				: '<button class="dx" aria-label="Close" title="Close"><svg class="xg" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>');
		const X = dialog.querySelector('.dx');
		if (X)
			X.onclick = () => {
				const b = $('nok') || $('ez');
				b ? b.click() : leaveDialog();
			};
		dialog.onclick = dialog.onchange = null;
		dialog.className = lg ? 'lg' : '';
		const f = [...dialog.querySelectorAll('input,textarea,select')].filter((x) => !x.disabled);
		f.forEach((x) => (x.disabled = true));
		if (!dialog.open) dialog.showModal();
		f.forEach((x) => (x.disabled = false));
		if (matchMedia('(pointer:coarse)').matches) dialog.focus();
	},
	closeDialog = () => {
		backTo = null;
		dialog.close();
	},
	leaveDialog = () => {
		const b = backTo;
		if (!b) return closeDialog();
		backTo = null;
		b();
	};
let backTo = null; // where closing a pop-up goes, if it was opened from another one
dialog.addEventListener('close', () => {
	if (!dialog.open) backTo = null;
});
dialog.addEventListener('keydown', (e) => {
	if (e.key === 'Escape' && backTo && !e.defaultPrevented) {
		e.preventDefault();
		leaveDialog();
	}
});
dialog.addEventListener('cancel', (e) => {
	if (backTo) {
		e.preventDefault();
		leaveDialog();
	}
});
