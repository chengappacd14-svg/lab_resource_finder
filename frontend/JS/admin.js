const pages = {};
const reqTable = (rows, withActions) => rows.length
  ? `<table><thead><tr><th>Student</th><th>USN</th><th>Equipment</th><th>Qty</th><th>Borrow date</th><th>Return date</th><th>Status</th>${withActions ? '<th></th>' : ''}</tr></thead><tbody>${rows.map((r) =>
    `<tr class="${r.overdue ? 'overdue' : ''}"><td>${esc(r.student?.name)}</td><td>${esc(r.student?.usn)}</td><td>${esc(r.equipment?.name)}</td><td>${r.quantity}</td><td>${fmtDate(r.borrowDate)}</td><td>${fmtDate(r.returnDate)}</td>
    <td>${badge(reqStatus(r))}${r.status === 'Rejected' ? `<div class="hint">${esc(r.rejectReason)}</div>` : ''}</td>${withActions ? `<td class="actions">${withActions(r)}</td>` : ''}</tr>`).join('')}</tbody></table>`
  : empty('No requests found', 'Requests will be listed here.');

pages.dashboard = async () => {
  const [d, reqs] = await Promise.all([api('/dashboard/admin'), api('/requests')]);
  $('#cards').innerHTML = [['Total equipment', d.totalEquipment], ['Pending requests', d.pending], ['Issued items', d.issued], ['Overdue', d.overdue, true], ['Damaged', d.damaged, true]]
    .map(([l, n, w]) => `<div class="stat ${w && n ? 'warn' : ''}"><b>${n}</b><span>${l}</span></div>`).join('');
  $('#recent').innerHTML = reqTable(reqs.slice(0, 6));
  $('#lowStock').innerHTML = d.lowStock.length
    ? `<table><thead><tr><th>Equipment</th><th>Lab</th><th>Available</th></tr></thead><tbody>${d.lowStock.map((e) => `<tr><td>${esc(e.name)}</td><td>${esc(e.lab)}</td><td>${e.availableQty} of ${e.totalQty}</td></tr>`).join('')}</tbody></table>`
    : empty('Stock looks healthy', 'Items running low will show up here.');
};

pages.equipment = async () => {
  const cats = await api('/categories');
  $('#category').innerHTML += cats.map((c) => `<option>${esc(c.name)}</option>`).join('');
  let timer;
  const load = async () => {
    const q = new URLSearchParams({ search: $('#search').value.trim(), category: $('#category').value, status: $('#status').value });
    const items = await api('/equipment?' + q);
    $('#table').innerHTML = items.length
      ? `<table><thead><tr><th></th><th>Name</th><th>Category</th><th>Lab</th><th>Location</th><th>Available</th><th>Damaged</th><th>Status</th><th></th></tr></thead><tbody>${items.map((e) =>
        `<tr><td>${photo(e, 'thumb')}</td><td>${esc(e.name)}</td><td>${esc(e.category)}</td><td>${esc(e.lab)}</td><td>${esc(e.location)}</td><td>${e.availableQty} of ${e.totalQty}</td><td>${e.damagedQty || 0}</td><td>${badge(e.displayStatus)}</td>
        <td class="actions"><a class="btn btn-secondary btn-sm" href="add-equipment.html?id=${e._id}">Edit</a><button class="btn btn-danger btn-sm" data-del="${e._id}" data-name="${esc(e.name)}">Delete</button></td></tr>`).join('')}</tbody></table>`
      : empty('No equipment found', 'Add equipment or change the filters.');
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!(await ask({ title: 'Delete equipment?', message: `${b.dataset.name} will be removed permanently.`, confirmText: 'Delete', danger: true }))) return;
      await api('/equipment/' + b.dataset.del, { method: 'DELETE' });
      toast('Equipment deleted.'); load();
    }));
  };
  $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load().catch((e) => toast(e.message, 'error')), 250); });
  ['category', 'status'].forEach((id) => $('#' + id).addEventListener('change', () => load().catch((e) => toast(e.message, 'error'))));
  await load();
};

pages.addEquipment = async () => {
  const id = new URLSearchParams(location.search).get('id');
  const cats = await api('/categories');
  $('#f_category').innerHTML = '<option value="">Choose a category</option>' + cats.map((c) => `<option>${esc(c.name)}</option>`).join('');
  if (id) {
    $('#heading').textContent = 'Edit equipment';
    const e = await api('/equipment/' + id);
    ['name', 'category', 'lab', 'location', 'totalQty', 'availableQty', 'status', 'description'].forEach((k) => ($('#f_' + k).value = e[k] ?? ''));
    $('#current').textContent = [e.image && 'A photo is already uploaded.', e.manual && 'A manual is already uploaded.'].filter(Boolean).join(' ') + (e.image || e.manual ? ' Choose a new file only to replace it.' : '');
  }
  $('#equipForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#formError'); err.textContent = '';
    const fd = new FormData();
    ['name', 'category', 'lab', 'location', 'totalQty', 'availableQty', 'status', 'description'].forEach((k) => fd.append(k, $('#f_' + k).value));
    const img = $('#f_image').files[0], man = $('#f_manual').files[0];
    if (img) fd.append('image', img);
    if (man) fd.append('manual', man);
    if (Number($('#f_availableQty').value) > Number($('#f_totalQty').value)) return (err.textContent = 'Available quantity cannot be more than total quantity.');
    try {
      await api(id ? '/equipment/' + id : '/equipment', { method: id ? 'PUT' : 'POST', form: fd });
      toast(id ? 'Changes saved.' : 'Equipment added.');
      setTimeout(() => (location.href = 'equipment.html'), 800);
    } catch (x) { err.textContent = x.message; }
  });
};

pages.requests = async () => {
  const load = async () => {
    const rows = await api('/requests?' + new URLSearchParams({ status: $('#status').value }));
    $('#table').innerHTML = reqTable(rows, (r) => r.status === 'Pending'
      ? `<button class="btn btn-primary btn-sm" data-approve="${r._id}">Approve</button><button class="btn btn-danger btn-sm" data-reject="${r._id}">Reject</button>` : '');
    $$('[data-approve]').forEach((b) => (b.onclick = async () => {
      try { await api(`/requests/${b.dataset.approve}/approve`, { method: 'PATCH' }); toast('Request approved.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
    $$('[data-reject]').forEach((b) => (b.onclick = async () => {
      const v = await ask({ title: 'Reject this request', message: 'The student will see your reason.', confirmText: 'Reject request', danger: true, fields: [{ name: 'reason', label: 'Reason', type: 'textarea', required: true }] });
      if (!v) return;
      try { await api(`/requests/${b.dataset.reject}/reject`, { method: 'PATCH', body: { reason: v.reason } }); toast('Request rejected.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
  };
  $('#status').addEventListener('change', () => load().catch((e) => toast(e.message, 'error')));
  await load();
};

pages.issueReturn = async () => {
  const load = async () => {
    const [approved, issued] = await Promise.all([api('/requests?status=Approved'), api('/requests?status=Issued')]);
    $('#toIssue').innerHTML = reqTable(approved, (r) => `<button class="btn btn-primary btn-sm" data-issue="${r._id}">Mark as issued</button>`);
    $('#toReturn').innerHTML = reqTable(issued, (r) => `<button class="btn btn-primary btn-sm" data-return="${r._id}">Mark as returned</button>`);
    $$('[data-issue]').forEach((b) => (b.onclick = async () => {
      try { await api(`/requests/${b.dataset.issue}/issue`, { method: 'PATCH' }); toast('Marked as issued.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
    $$('[data-return]').forEach((b) => (b.onclick = async () => {
      const v = await ask({ title: 'Record the return', message: 'Damaged items are not added back to stock. They move to the damaged list.', confirmText: 'Mark as returned', fields: [{ name: 'condition', label: 'Condition on return', type: 'select', options: ['Good', 'Damaged'], value: 'Good' }] });
      if (!v) return;
      try { await api(`/requests/${b.dataset.return}/return`, { method: 'PATCH', body: { condition: v.condition } }); toast('Return recorded.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
  };
  await load();
};

pages.categories = async () => {
  const load = async () => {
    const cats = await api('/categories');
    $('#table').innerHTML = cats.length
      ? `<table><thead><tr><th>Category</th><th></th></tr></thead><tbody>${cats.map((c) => `<tr><td>${esc(c.name)}</td><td class="actions"><button class="btn btn-secondary btn-sm" data-edit="${c._id}" data-name="${esc(c.name)}">Rename</button><button class="btn btn-danger btn-sm" data-del="${c._id}" data-name="${esc(c.name)}">Delete</button></td></tr>`).join('')}</tbody></table>`
      : empty('No categories yet', 'Add your first category above.');
    $$('[data-edit]').forEach((b) => (b.onclick = async () => {
      const v = await ask({ title: 'Rename category', confirmText: 'Save', fields: [{ name: 'name', label: 'Category name', value: b.dataset.name, required: true }] });
      if (!v) return;
      try { await api('/categories/' + b.dataset.edit, { method: 'PUT', body: { name: v.name } }); toast('Category renamed.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!(await ask({ title: 'Delete category?', message: `"${b.dataset.name}" will be removed.`, confirmText: 'Delete', danger: true }))) return;
      try { await api('/categories/' + b.dataset.del, { method: 'DELETE' }); toast('Category deleted.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
  };
  $('#catForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await api('/categories', { method: 'POST', body: { name: $('#catName').value } }); ev.target.reset(); toast('Category added.'); load(); } catch (e) { toast(e.message, 'error'); }
  });
  await load();
};

pages.maintenance = async () => {
  const items = await api('/equipment');
  $('#m_equipment').innerHTML = items.map((e) => `<option value="${e._id}">${esc(e.name)}</option>`).join('');
  $('#m_date').value = todayStr();
  const load = async () => {
    const rows = await api('/maintenance');
    $('#table').innerHTML = rows.length
      ? `<table><thead><tr><th>Equipment</th><th>Service date</th><th>Work</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((m) => `<tr><td>${esc(m.equipment?.name)}</td><td>${fmtDate(m.serviceDate)}</td><td>${esc(m.description)}</td><td>${badge(m.status)}</td>
        <td class="actions"><button class="btn btn-secondary btn-sm" data-status="${m._id}" data-current="${m.status}">Update status</button><button class="btn btn-danger btn-sm" data-del="${m._id}">Delete</button></td></tr>`).join('')}</tbody></table>`
      : empty('No maintenance records', 'Schedule a service above.');
    $$('[data-status]').forEach((b) => (b.onclick = async () => {
      const v = await ask({ title: 'Update repair status', message: 'In Progress marks the equipment as under maintenance. Completed makes it available again.', confirmText: 'Save', fields: [{ name: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'In Progress', 'Completed'], value: b.dataset.current }] });
      if (!v) return;
      try { await api('/maintenance/' + b.dataset.status, { method: 'PUT', body: { status: v.status } }); toast('Status updated.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!(await ask({ title: 'Delete this record?', confirmText: 'Delete', danger: true }))) return;
      await api('/maintenance/' + b.dataset.del, { method: 'DELETE' }); toast('Record deleted.'); load();
    }));
  };
  $('#mForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await api('/maintenance', { method: 'POST', body: { equipment: $('#m_equipment').value, serviceDate: $('#m_date').value, description: $('#m_desc').value, status: $('#m_status').value } });
      toast('Maintenance saved.'); ev.target.reset(); $('#m_date').value = todayStr(); load();
    } catch (e) { toast(e.message, 'error'); }
  });
  await load();
};

pages.reports = async () => {
  const [usage, history, damaged, feedback] = await Promise.all([api('/reports/usage'), api('/reports/history'), api('/reports/damaged'), api('/feedback')]);
  const max = Math.max(1, ...usage.map((u) => u.timesBorrowed));
  $('#usage').innerHTML = usage.length
    ? `<table><thead><tr><th>Equipment</th><th>Lab</th><th>Times borrowed</th><th></th></tr></thead><tbody>${usage.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.lab)}</td><td>${u.timesBorrowed}</td><td><div class="bar"><i style="width:${(u.timesBorrowed / max) * 100}%"></i></div></td></tr>`).join('')}</tbody></table>`
    : empty('No usage yet', 'Usage appears after requests are approved.');
  const drawHistory = () => {
    const st = $('#hStatus').value;
    const rows = history.filter((r) => !st || (st === 'Overdue' ? r.overdue : r.status === st));
    $('#history').innerHTML = reqTable(rows);
  };
  $('#hStatus').addEventListener('change', drawHistory); drawHistory();
  $('#damaged').innerHTML = damaged.length
    ? `<table><thead><tr><th>Equipment</th><th>Lab</th><th>Damaged units</th><th>Status</th></tr></thead><tbody>${damaged.map((e) => `<tr><td>${esc(e.name)}</td><td>${esc(e.lab)}</td><td>${e.damagedQty || 0}</td><td>${badge(e.displayStatus)}</td></tr>`).join('')}</tbody></table>`
    : empty('Nothing damaged', 'Items returned in damaged condition are listed here.');
  $('#feedback').innerHTML = feedback.length
    ? `<ul class="list">${feedback.map((f) => `<li><span><b>${esc(f.student?.name)}</b> (${esc(f.student?.usn)})${f.equipment ? ' on ' + esc(f.equipment.name) : ''}<br>${esc(f.message)}</span><span class="when">${fmtDate(f.createdAt)}</span></li>`).join('')}</ul>`
    : empty('No feedback yet', 'Issues reported by students appear here.');
};

pages.users = async () => {
  const roleSel = $('#u_role');
  const sync = () => { const s = roleSel.value === 'student'; $('#u_student').hidden = !s; $('#u_admin').hidden = s; };
  roleSel.addEventListener('change', sync); sync();

  const load = async () => {
    const q = new URLSearchParams({ role: $('#fRole').value, search: $('#fSearch').value.trim() });
    const rows = await api('/users?' + q);
    $('#count').textContent = `${rows.length} user${rows.length === 1 ? '' : 's'}`;
    $('#table').innerHTML = rows.length
      ? `<table><thead><tr><th>Name</th><th>Role</th><th>USN / Username</th><th></th></tr></thead><tbody>${rows.map((u) =>
        `<tr><td>${esc(u.name)}</td><td>${esc(u.role === 'admin' ? 'Admin' : 'Student')}</td><td>${esc(u.usn || u.username)}</td>
        <td><button class="btn btn-danger btn-sm" data-del="${u._id}" data-name="${esc(u.name)}">Delete</button></td></tr>`).join('')}</tbody></table>`
      : empty('No users found', 'Register someone above or change the filters.');
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!(await ask({ title: 'Delete this user?', message: `${b.dataset.name} will no longer be able to log in.`, confirmText: 'Delete', danger: true }))) return;
      try { await api('/users/' + b.dataset.del, { method: 'DELETE' }); toast('User deleted.'); load(); } catch (e) { toast(e.message, 'error'); }
    }));
  };

  $('#userForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const role = roleSel.value;
    const body = role === 'student'
      ? { role, name: $('#u_name').value, usn: $('#u_usn').value, dob: $('#u_dob').value }
      : { role, name: $('#u_name').value, username: $('#u_username').value, password: $('#u_password').value };
    try {
      await api('/users', { method: 'POST', body });
      toast(role === 'student' ? 'Student registered.' : 'Admin registered.');
      ev.target.reset(); sync(); load();
    } catch (e) { toast(e.message, 'error'); }
  });

  // ---- bulk add from CSV: name,usn,dob ----
  $('#csvFile').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    if (f) $('#csvText').value = await f.text();
  });
  const toIso = (v) => { const m = String(v).trim().match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(v).trim(); };
  $('#bulkBtn').addEventListener('click', async () => {
    const lines = $('#csvText').value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const students = lines.map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')))
      .filter((c, i) => !(i === 0 && !/\d/.test(c[2] || '')))   // skip a header row
      .map(([name, usn, dob]) => ({ name, usn, dob: toIso(dob || '') }));
    if (!students.length) return toast('Paste or upload at least one student first.', 'error');
    $('#bulkBtn').disabled = true;
    try {
      const r = await api('/users/bulk', { method: 'POST', body: { students } });
      $('#bulkResult').innerHTML = `<p><b>${r.created}</b> student${r.created === 1 ? '' : 's'} added.${r.skipped.length ? ` <b>${r.skipped.length}</b> skipped:` : ''}</p>` +
        (r.skipped.length ? `<ul class="list">${r.skipped.map((s) => `<li><span>Row ${s.row} ${esc(s.usn)}</span><span class="when">${esc(s.reason)}</span></li>`).join('')}</ul>` : '');
      if (r.created) { $('#csvText').value = ''; $('#csvFile').value = ''; load(); }
    } catch (e) { toast(e.message, 'error'); }
    $('#bulkBtn').disabled = false;
  });

  let timer;
  $('#fSearch').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load().catch((e) => toast(e.message, 'error')), 250); });
  $('#fRole').addEventListener('change', () => load().catch((e) => toast(e.message, 'error')));
  await load();
};

startPage('admin', pages);
