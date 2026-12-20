// Private registration endpoint used by /register-portal/register.html
// It is protected by REGISTRATION_KEY (from .env), so it works even when no admin exists yet.
const router = require('express').Router();
const crypto = require('crypto');
const createUser = require('../utils/createUser');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

// Stop key guessing: 10 wrong keys per address per 15 minutes
const fails = new Map();
const LIMIT = 10;
const WINDOW = 15 * 60 * 1000;

router.post('/', wrap(async (req, res) => {
  const now = Date.now();
  let f = fails.get(req.ip);
  if (!f || f.reset < now) { f = { count: 0, reset: now + WINDOW }; fails.set(req.ip, f); }
  if (f.count >= LIMIT) throw httpError(429, 'Too many wrong keys. Try again in a few minutes.');

  const key = req.headers['x-registration-key'] || '';
  if (!crypto.timingSafeEqual(sha(key), sha(process.env.REGISTRATION_KEY))) {
    f.count++;
    throw httpError(403, 'That registration key is not correct.');
  }
  const u = await createUser(req.body);
  res.status(201).json({ role: u.role, name: u.name });
}));

module.exports = router;
