const roleSel = $('#role');
const errorBox = $('#error');
const done = $('#done');

function syncFields() {
  const student = roleSel.value === 'student';
  $('#studentFields').hidden = !student;
  $('#adminFields').hidden = student;
  errorBox.hidden = true;
}
roleSel.addEventListener('change', syncFields);

$('#regForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.hidden = true;
  const btn = $('#regBtn');
  const role = roleSel.value;
  const body = role === 'student'
    ? { role, name: $('#name').value, usn: $('#usn').value, dob: $('#dob').value }
    : { role, name: $('#name').value, username: $('#username').value, password: $('#password').value };
  btn.disabled = true;
  try {
    const res = await fetch(API_BASE + '/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-registration-key': $('#key').value },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Something went wrong.');
    const line = document.createElement('div');
    line.textContent = `Registered ${data.role}: ${data.name}`;
    done.prepend(line);
    // keep the key and role, clear the person's details for the next one
    ['name', 'usn', 'dob', 'username', 'password'].forEach((id) => ($('#' + id).value = ''));
    $('#name').focus();
  } catch (err) {
    errorBox.textContent = err.message === 'Failed to fetch' ? 'Cannot reach the server. Check that the backend is running.' : err.message;
    errorBox.hidden = false;
  }
  btn.disabled = false;
});
