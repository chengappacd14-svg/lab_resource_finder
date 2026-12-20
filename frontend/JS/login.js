Auth.clear(); // opening the login page always starts a fresh session

const roleSel = $('#role');
const form = $('#loginForm');
const errorBox = $('#error');

function syncFields() {
  const student = roleSel.value === 'student';
  $('#studentFields').hidden = !student;
  $('#adminFields').hidden = student;
  $('#usn').required = student; $('#dob').required = student;
  $('#username').required = !student; $('#password').required = !student;
  errorBox.hidden = true;
}
roleSel.addEventListener('change', syncFields);
syncFields();

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.hidden = true;
  const btn = $('#loginBtn');
  btn.disabled = true; btn.textContent = 'Logging in...';
  const role = roleSel.value;
  const body = role === 'student'
    ? { role, usn: $('#usn').value, dob: $('#dob').value }
    : { role, username: $('#username').value, password: $('#password').value };
  try {
    const { token, user } = await api('/auth/login', { method: 'POST', body });
    Auth.save(token, user);
    location.href = `../${user.role}/dashboard.html`;
  } catch (err) {
    errorBox.textContent = err.message; errorBox.hidden = false;
    btn.disabled = false; btn.textContent = 'Log in';
  }
});
