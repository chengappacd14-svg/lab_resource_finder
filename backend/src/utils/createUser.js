const User = require('../models/User');
const httpError = require('./httpError');

const DOB = /^\d{4}-\d{2}-\d{2}$/;

// Creates one student or admin. Throws a readable error if something is wrong.
module.exports = async function createUser(d) {
  const name = String(d.name || '').trim();
  if (!name) throw httpError(400, 'Name is required.');

  if (d.role === 'student') {
    const usn = String(d.usn || '').trim().toUpperCase();
    if (!usn) throw httpError(400, 'USN is required.');
    if (!DOB.test(String(d.dob)) || isNaN(new Date(d.dob))) throw httpError(400, 'Date of birth must look like 2003-05-14.');
    try {
      return await User.create({ role: 'student', name, usn, passwordHash: await User.hash(d.dob) });
    } catch (e) {
      if (e.code === 11000) throw httpError(409, `USN ${usn} is already registered.`);
      throw e;
    }
  }

  if (d.role === 'admin') {
    const username = String(d.username || '').trim().toLowerCase();
    if (!username) throw httpError(400, 'Username is required.');
    if (String(d.password || '').length < 6) throw httpError(400, 'Password must be at least 6 characters.');
    try {
      return await User.create({ role: 'admin', name, username, passwordHash: await User.hash(d.password) });
    } catch (e) {
      if (e.code === 11000) throw httpError(409, `The username "${username}" is already taken.`);
      throw e;
    }
  }
  throw httpError(400, 'Choose student or admin.');
};
