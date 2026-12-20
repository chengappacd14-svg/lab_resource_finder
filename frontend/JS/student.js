const IDEAS = [
  [/arduino/i, 'Automatic plant watering with a soil moisture sensor'],
  [/raspberry/i, 'Motion-triggered camera that sends you a photo'],
  [/oscilloscope/i, 'Build an audio filter and measure its response'],
  [/multimeter/i, 'Battery tester that logs discharge curves'],
  [/3d printer/i, 'Print a custom enclosure for an electronics project'],
  [/microscope/i, 'Compare plant and animal cell slides and photograph them'],
];

const pages = {};

pages.dashboard = async () => {
  const [sum, mine, notes, equipment] = await Promise.all([
    api('/dashboard/student'), api('/requests/mine'), api('/notifications'), api('/equipment'),
  ]);
  $('#welcome').textContent = 'Welcome, ' + Auth.user.name;
  $('#cards').innerHTML = [['Pending', sum.pending], ['Approved', sum.approved], ['Currently borrowed', sum.borrowed], ['Overdue', sum.overdue, true]]
    .map(([l, n, w]) => `<div class="stat ${w && n ? 'warn' : ''}"><b>${n}</b><span>${l}</span></div>`).join('');

  const recent = mine.slice(0, 5);
  $('#recent').innerHTML = recent.length
    ? `<table><thead><tr><th>Equipment</th><th>Borrow date</th><th>Return date</th><th>Status</th></tr></thead><tbody>${recent.map((r) =>
      `<tr><td>${esc(r.equipment?.name)}</td><td>${fmtDate(r.borrowDate)}</td><td>${fmtDate(r.returnDate)}</td><td>${badge(reqStatus(r))}</td></tr>`).join('')}</tbody></table>`
    : empty('No requests yet', 'Find equipment and send your first request.');

  renderNotes(notes);
  $('#markRead').onclick = async () => { await api('/notifications/read-all', { method: 'PATCH' }); renderNotes(notes.map((n) => ({ ...n, read: true }))); };

  const ideas = [];
  equipment.filter((e) => e.availableQty > 0 && e.status === 'Available').forEach((e) => {
    const hit = IDEAS.find(([re]) => re.test(e.name));
    if (hit) ideas.push({ idea: hit[1], uses: e.name });
  });
  $('#ideas').innerHTML = ideas.length
    ? ideas.slice(0, 4).map((i) => `<div class="idea">${esc(i.idea)}<small>Uses ${esc(i.uses)}</small></div>`).join('')
    : empty('No ideas right now', 'Ideas appear when matching equipment is in stock.');
};

function renderNotes(notes) {
  $('#notes').innerHTML = notes.length
    ? `<ul class="list">${notes.slice(0, 6).map((n) => `<li class="${n.read ? '' : 'unread'}"><span>${esc(n.message)}</span><span class="when">${fmtDate(n.createdAt)}</span></li>`).join('')}</ul>`
    : empty('No notifications', 'You will see approvals and rejections here.');
  const unread = notes.filter((n) => !n.read).length;
  const bell = $('#bell');
  if (bell) bell.innerHTML = 'Notifications' + (unread ? `<span class="count">${unread}</span>` : '');
}

pages.equipment = async () => {
  const [cats, labs] = await Promise.all([api('/categories'), api('/equipment/labs')]);
  $('#category').innerHTML += cats.map((c) => `<option>${esc(c.name)}</option>`).join('');
  $('#lab').innerHTML += labs.map((l) => `<option>${esc(l)}</option>`).join('');
  let timer;
  const load = async () => {
    const q = new URLSearchParams({ search: $('#search').value.trim(), category: $('#category').value, lab: $('#lab').value });
    const items = await api('/equipment?' + q);
    $('#results').innerHTML = items.length ? items.map((e) => `<article class="eq-card">${photo(e)}<div class="body"><h3>${esc(e.name)}</h3>
      <div class="meta">${esc(e.category)}<br>${esc(e.lab)}</div>
      <div class="foot">${badge(e.displayStatus)}<span class="meta">${e.availableQty} of ${e.totalQty} free</span></div>
      <a class="btn btn-secondary btn-sm" href="equipment-details.html?id=${e._id}">View details</a></div></article>`).join('')
      : empty('No equipment found', 'Try a different name, category or laboratory.');
  };
  $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load().catch((e) => toast(e.message, 'error')), 250); });
  ['category', 'lab'].forEach((id) => $('#' + id).addEventListener('change', () => load().catch((e) => toast(e.message, 'error'))));
  await load();
};

pages.details = async () => {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) { $('#detail').innerHTML = empty('No equipment selected', 'Go back to the list and pick an item.'); return; }
  const [e, rules] = await Promise.all([api('/equipment/' + id), api('/requests/rules')]);
  const canRequest = e.status === 'Available' && e.availableQty > 0;
  $('#detail').innerHTML = `${photo(e)}<div><h1>${esc(e.name)}</h1>${badge(e.displayStatus)}
    <p>${esc(e.description || 'No description added yet.')}</p>
    <dl class="facts"><dt>Category</dt><dd>${esc(e.category)}</dd><dt>Laboratory</dt><dd>${esc(e.lab)}</dd><dt>Location</dt><dd>${esc(e.location || '-')}</dd>
    <dt>Available</dt><dd>${e.availableQty} of ${e.totalQty}</dd>
    ${e.manual ? `<dt>Manual</dt><dd><a href="${esc(assetUrl(e.manual))}" target="_blank" rel="noopener">Open specifications (PDF)</a></dd>` : ''}</dl></div>`;

  const f = $('#requestForm');
  const borrow = $('#borrowDate'), ret = $('#returnDate'), qty = $('#quantity');
  borrow.min = todayStr(); qty.max = e.availableQty;
  $('#maxDays').textContent = `You can borrow for up to ${rules.maxBorrowDays} days.`;
  borrow.addEventListener('change', () => { ret.min = addDays(borrow.value, 1); ret.max = addDays(borrow.value, rules.maxBorrowDays); });
  if (!canRequest) {
    $$('input, button', f).forEach((el) => (el.disabled = true));
    $('#blocked').textContent = e.availableQty === 0 ? 'Out of stock. You can request this item again when units are returned.' : `This item is ${e.status.toLowerCase()} and cannot be requested.`;
  }
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#formError'); err.textContent = '';
    const q = Number(qty.value);
    if (borrow.value < todayStr()) return (err.textContent = 'The borrow date cannot be in the past.');
    if (ret.value <= borrow.value) return (err.textContent = 'The return date must be after the borrow date.');
    if ((new Date(ret.value) - new Date(borrow.value)) / 86400000 > rules.maxBorrowDays) return (err.textContent = `You can borrow for at most ${rules.maxBorrowDays} days.`);
    if (!Number.isInteger(q) || q < 1 || q > e.availableQty) return (err.textContent = `Choose a quantity between 1 and ${e.availableQty}.`);
    try {
      await api('/requests', { method: 'POST', body: { equipmentId: e._id, quantity: q, borrowDate: borrow.value, returnDate: ret.value } });
      toast('Request sent. It is pending approval.');
      setTimeout(() => (location.href = 'my-requests.html'), 900);
    } catch (x) { err.textContent = x.message; }
  });
};

pages.requests = async () => {
  const load = async () => {
    const rows = await api('/requests/mine');
    $('#table').innerHTML = rows.length
      ? `<table><thead><tr><th>Equipment</th><th>Qty</th><th>Borrow date</th><th>Return date</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) =>
        `<tr class="${r.overdue ? 'overdue' : ''}"><td>${esc(r.equipment?.name)}</td><td>${r.quantity}</td><td>${fmtDate(r.borrowDate)}</td><td>${fmtDate(r.returnDate)}</td>
        <td>${badge(reqStatus(r))}${r.status === 'Rejected' ? `<div class="hint">Reason: ${esc(r.rejectReason)}</div>` : ''}</td>
        <td>${r.status === 'Pending' ? `<button class="btn btn-secondary btn-sm" data-cancel="${r._id}">Cancel request</button>` : ''}</td></tr>`).join('')}</tbody></table>`
      : empty('No requests yet', 'Requests you send will be listed here.');
    $$('[data-cancel]').forEach((b) => (b.onclick = async () => {
      if (!(await ask({ title: 'Cancel this request?', message: 'The lab will not see it any more.', confirmText: 'Cancel request', danger: true }))) return;
      await api(`/requests/${b.dataset.cancel}/cancel`, { method: 'PATCH' });
      toast('Request cancelled.'); load();
    }));
  };
  await load();
};

pages.history = async () => {
  const all = (await api('/requests/mine')).filter((r) => ['Issued', 'Returned'].includes(r.status));
  const draw = () => {
    const st = $('#status').value, from = $('#from').value, to = $('#to').value;
    const rows = all.filter((r) => (!st || (st === 'Overdue' ? r.overdue : r.status === st))
      && (!from || ymd(r.borrowDate) >= from) && (!to || ymd(r.borrowDate) <= to));
    $('#table').innerHTML = rows.length
      ? `<table><thead><tr><th>Equipment</th><th>Qty</th><th>Issued on</th><th>Due date</th><th>Returned on</th><th>Status</th></tr></thead><tbody>${rows.map((r) =>
        `<tr class="${r.overdue ? 'overdue' : ''}"><td>${esc(r.equipment?.name)}</td><td>${r.quantity}</td><td>${fmtDate(r.issuedOn)}</td><td>${fmtDate(r.returnDate)}</td><td>${fmtDate(r.returnedOn)}</td><td>${badge(reqStatus(r))}</td></tr>`).join('')}</tbody></table>`
      : empty('Nothing here', 'Items you borrow will appear after the lab issues them.');
  };
  ['status', 'from', 'to'].forEach((id) => $('#' + id).addEventListener('change', draw));
  draw();
};

pages.feedback = async () => {
  const items = await api('/equipment');
  $('#equipment').innerHTML += items.map((e) => `<option value="${e._id}">${esc(e.name)}</option>`).join('');
  $('#feedbackForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await api('/feedback', { method: 'POST', body: { equipmentId: $('#equipment').value, message: $('#message').value } });
      toast('Sent. Thank you for letting the lab know.');
      ev.target.reset();
    } catch (x) { toast(x.message, 'error'); }
  });
};

startPage('student', pages);
