// The project menu, and making, archiving and deleting projects.

/* a list of projects to tick, used by archive, delete and export */
const projectTicks = (list, on) =>
		`<div id="ckl">${list.map((q) => `<label class="ck"><input type="checkbox" data-k="${escapeHtml(q.name)}" ${on(q) ? 'checked' : ''}><span><b>${escapeHtml(q.name)}</b><span class="dim">${projectSummary(q)}${q.archived ? ', archived' : ''}</span></span></label>`).join('')}</div>`,
	tickedProjects = () => [...dialog.querySelectorAll('[data-k]:checked')].map((x) => findProject(x.dataset.k));
const projectNames = (a) => (a.length === 1 ? a[0].name : a.length + ' projects');
function openArchive() {
	openDialog(
		`<h2>Archive projects</h2><p class="dim">Tick the finished ones. They’re hidden, but every sample is kept. Untick one to bring it back.</p>${projectTicks(projectsAZ(), (q) => q.archived)}<p id="ke" role="status" style="font-weight:600"></p><div class="row"><button class="b p" id="kk">Save</button><button class="b" id="kx">Cancel</button></div>`,
	);
	const upd = () => {
		const t = tickedProjects(),
			none = t.length === state.projects.length,
			same = state.projects.every((q) => q.archived === t.includes(q));
		$('ke').textContent = none ? 'Keep at least one project unarchived.' : '';
		$('kk').disabled = none || same;
	};
	upd();
	$('ckl').onchange = upd;
	$('kx').onclick = leaveDialog;
	$('kk').onclick = () => {
		const t = tickedProjects();
		toggleArchived(state.projects.filter((q) => q.archived !== t.includes(q)));
	};
}
// archives each of these, or brings it back if it was archived
function toggleArchived(ch) {
	{
		const sc = state.sc,
			cp = state.cp;
		const flip = () =>
			ch.forEach((q) => {
				q.archived = !q.archived;
				touchProject(q);
			});
		closeDialog();
		flip();
		const keep = sc && sc.filter((n) => !findProject(n).archived);
		state.cp = findProject(cp).archived ? state.projects.find((q) => !q.archived).name : cp;
		showProjects(sc === null ? null : keep.length ? keep : [state.cp]);
		const a = ch.filter((q) => q.archived),
			b = ch.filter((q) => !q.archived);
		toast(
			[a.length && `Archived ${projectNames(a)}.`, b.length && `Brought back ${projectNames(b)}.`].filter(Boolean).join(' '),
			'Undo',
			() => {
				flip();
				state.cp = cp;
				showProjects(sc);
			},
		);
	}
}
function openDeleteProjects(pre) {
	if (!pre)
		openDialog(
			`<h2>Delete projects</h2><p class="dim">Deleting removes a project and its samples from every device${state.sh ? ' and the Google Sheet' : ''}. To hide a finished one instead, archive it.</p>${projectTicks(projectsAZ(), () => false)}<div class="row"><button class="b p" id="kk" disabled>Delete</button><button class="b" id="kx">Cancel</button></div>`,
		);
	const count = (t) => t.reduce((x, q) => x + samplesInProject(q.name).filter(isUsed).length, 0);
	if (!pre) {
		$('kx').onclick = leaveDialog;
		$('ckl').onchange = () => {
			const t = tickedProjects();
			$('kk').disabled = !t.length;
			$('kk').textContent = t.length ? 'Delete ' + (t.length === 1 ? '1 project' : t.length + ' projects') : 'Delete';
		};
	}
	const go2 = (t) => {
		const mine = state.samples.filter((s) => t.includes(findProject(s.project))),
			sc = state.sc,
			cp = state.cp;
		closeDialog();
		state.projects = state.projects.filter((q) => !t.includes(q));
		t.forEach((q) => (state.del['p:' + q.name.toLowerCase()] = Math.max(Date.now(), q.u + 1)));
		if (!state.projects.some((q) => !q.archived))
			state.projects.push(
				newProjectRecord(findProject(DEFAULT_PROJECT) || t.some((q) => q.name === DEFAULT_PROJECT) ? 'New project' : DEFAULT_PROJECT, {
					u: Date.now(),
				}),
			);
		if (!findProject(state.cp) || currentProject().archived) state.cp = state.projects.find((q) => !q.archived).name;
		if (state.sc) state.sc = state.sc.filter(findProject);
		deleteSamples(mine);
		showProjects(state.sc === null ? null : state.sc.length ? state.sc : [state.cp]);
		toast(`Deleted ${projectNames(t)}.`, 'Undo', () => {
			t.forEach((q) => {
				const k = 'p:' + q.name.toLowerCase();
				q.u = Math.max(Date.now(), (state.del[k] || 0) + 1);
				delete state.del[k];
				if (!findProject(q.name)) state.projects.push(q);
			});
			mine.filter(isUsed).forEach((s) => {
				s.u = Math.max(Date.now(), (state.del[s.uid] || 0) + 1);
				delete state.del[s.uid];
				state.samples.push(s);
			});
			state.cp = cp;
			state.ch = Date.now();
			saveState();
			renderStatus();
			queueSave();
			showProjects(sc);
		});
	};
	const sure = (t) => {
		const n = count(t);
		if (!n) return go2(t);
		openDialog(
			`<h2>Delete ${escapeHtml(t.length === 1 ? t[0].name : t.length + ' projects')}?</h2><p>This also deletes ${n === 1 ? 'the 1 sample' : `all ${n} samples`} in ${t.length === 1 ? 'it' : 'them'}.${t.length > 1 ? ' ' + escapeHtml(t.map((q) => q.name).join(', ')) + '.' : ''}</p><div class="row"><button class="b p" id="ky">Delete ${n === 1 ? 'project and sample' : (t.length === 1 ? 'project' : 'projects') + ' and samples'}</button><button class="b" id="kz">Keep ${t.length === 1 ? 'it' : 'them'}</button></div>`,
		);
		$('ky').onclick = () => go2(t);
		$('kz').onclick = leaveDialog;
	};
	if (pre) sure(pre);
	else $('kk').onclick = () => sure(tickedProjects());
}
/* the switcher */
let projectClickTimer;
function openProjects(was) {
	backTo = null;
	const row = (q) => {
		const a = samplesInProject(q.name).filter(isUsed),
			n = a.reduce((x, s) => x + pebbleTotal(s), 0),
			on = isOnlyProject(q);
		return `<div class="pjr ${on ? 'on' : ''}"><input type="checkbox" data-t="${escapeHtml(q.name)}" aria-label="Tick ${escapeHtml(q.name)} to compare" ${(was || (state.sc?.length > 1 ? state.sc : [])).includes(q.name) ? 'checked' : ''}><button data-p="${escapeHtml(q.name)}" ${on ? 'aria-current="true"' : ''}><b>${escapeHtml(q.name)}</b>${activeLabel(q)}<span class="dim">${a.length ? `${a.length} sample${a.length === 1 ? '' : 's'}, ${n.toLocaleString('en-CA')} pebbles` : 'No samples yet'}</span></button></div>`;
	};
	const live = projectsAZ().filter((q) => !q.archived),
		old = projectsAZ().filter((q) => q.archived);
	openDialog(
		`<h2>Projects</h2><p class="dim">Choose one to work in${wideScreen.matches ? ', or double-click it to change its settings' : ''}. Tick some to compare, archive or delete them.</p><div id="pjl">${live.map(row).join('')}${live.length > 1 ? `<div class="pjr ${state.sc === null ? 'on' : ''}"><i></i><button data-all="1"><b>All projects</b><span class="dim">Everything that isn’t archived</span></button></div>` : ''}${old.length ? `<details ${state.sc?.some((x) => findProject(x)?.archived) ? 'open' : ''}><summary>Archived (${old.length})</summary>${old.map(row).join('')}</details>` : ''}</div><div class="row"><button class="b p" id="pjs" hidden></button><button class="b" id="pjw">New project</button><button class="b ib" id="pja"></button><button class="b ib" id="pjd"></button></div>`,
	);
	const ticks = () => [...dialog.querySelectorAll('[data-t]:checked')].map((x) => x.dataset.t),
		sub = (f) => {
			const t = ticks();
			backTo = () => openProjects(t);
			f();
		},
		upd = () => {
			const n = ticks().length;
			$('pjs').hidden = n < 2;
			$('pjs').textContent = `Show these ${n} together`;
			const t = ticks().map(findProject);
			const ib = (b, i, w) => {
				b.innerHTML = i + (n ? ` <span class="ct">${n}</span>` : '');
				b.title = w;
				b.setAttribute('aria-label', w + (n ? ' ' + n : ''));
			};
			ib($('pja'), ICON_ARCHIVE, n && t.every((q) => q.archived) ? 'Bring back' : 'Archive');
			ib($('pjd'), ICON_TRASH, 'Delete');
		};
	upd();
	$('pjl').onchange = upd;
	$('pjl').onclick = (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		const to = () => {
			closeDialog();
			showProjects(b.dataset.all ? null : [b.dataset.p]);
		};
		clearTimeout(projectClickTimer);
		if (b.dataset.all || !e.detail || !matchMedia('(hover:hover) and (pointer:fine)').matches) return to();
		if (e.detail > 1) return sub(() => openEditProject(findProject(b.dataset.p)));
		projectClickTimer = setTimeout(() => {
			if (b.isConnected && dialog.open) to();
		}, 230);
	}; /* waits a moment in case it is a double-click */
	$('pjs').onclick = () => {
		const t = ticks();
		closeDialog();
		showProjects(t);
	};
	$('pjw').onclick = () => sub(openNewProject);
	$('pja').onclick = () => {
		const t = ticks().map(findProject),
			l = t.filter((q) => !q.archived);
		if (!t.length) return sub(openArchive);
		if (l.length && l.length === live.length) return toast('Keep at least one project unarchived.');
		toggleArchived(l.length ? l : t);
	};
	$('pjd').onclick = () => {
		const t = ticks().map(findProject);
		sub(() => openDeleteProjects(t.length ? t : null));
	};
}
function openEditProject(q) {
	if (currentView === 'setup') {
		openProjectName = null;
		renderProjectList();
	}
	openDialog(
		`<h2>Edit project</h2><div class="pe" style="border:0;margin-top:10px">${projectFields(q)}</div><div class="row"><button class="b p" id="ez">Done</button></div>`,
	);
	dialog.onchange = (e) => {
		projectFieldHandlers[e.target.id]?.(e);
		if (currentView === 'setup') renderProjectList();
	};
	$('ez').onclick = () => {
		const b = backTo;
		closeDialog();
		showView(currentView);
		b?.();
	};
}
function openNewProject() {
	const c = currentProject();
	openDialog(
		`<h2>New project</h2><div class="fg" style="margin-top:12px"><label>Project name<input id="n-n" autocomplete="off"></label><label>Logged by<input id="n-b" autocomplete="off" value="${escapeHtml(c.by)}"></label><label>Sample prefix<input id="n-p" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="For example TS-27-"></label><label>Pebbles per sample<input id="n-t" type="number" min="0" inputmode="numeric" value="${c.target || ''}"></label><label>Pebble size counted<input id="n-s" autocomplete="off" value="${escapeHtml(c.size)}" placeholder="For example 10 to 30 mm"></label></div><p class="dim">Your other projects stay as they are. The lithology list is shared by all of them, so results can be compared.</p><div class="row"><button class="b p" id="n-k">Create project</button><button class="b" id="n-x">Cancel</button></div>`,
	);
	if (matchMedia('(pointer:fine)').matches) $('n-n').focus();
	$('n-x').onclick = leaveDialog;
	const go2 = () => {
		const n = $('n-n').value.trim();
		if (!n) return fieldError($('n-n'), 'Give the project a name.');
		if (findProject(n)) return fieldError($('n-n'), `${findProject(n).name} is already a project. Choose another name.`);
		delete state.del['p:' + n.toLowerCase()];
		const q = newProjectRecord(n, {
			by: $('n-b').value.trim(),
			prefix: $('n-p').value.trim(),
			target: Math.max(0, parseInt($('n-t').value) || 0),
			size: $('n-s').value.trim(),
		});
		state.projects.push(q);
		touchProject(q);
		closeDialog();
		showProjects([n], 'count');
		const s = currentSample();
		if (q.prefix && !isUsed(s)) {
			s.no = nextSampleNumber();
			s.auto = 1;
			touchSample(s);
			renderCount();
		}
		toast(`${n} is ready.`);
	};
	$('n-k').onclick = go2;
	$('n-n').onkeydown = (e) => {
		if (e.key === 'Enter') go2();
	};
}
$('pj').onclick = () => openProjects();
