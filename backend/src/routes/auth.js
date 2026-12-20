const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

const publicUser = (u) => ({ id: u._id, role: u.role, name: u.name, usn: u.usn, username: u.username });

// POST /api/auth/login
// student: { role:'student', usn, dob:'YYYY-MM-DD' }   admin: { role:'admin', username, password }
router.post(
  '/login',
  wrap(async (req, res) => {
    const { role, usn, dob, username, password } = req.body;
    let user, secret;

    if (role === 'student') {
      if (!usn || !dob) throw httpError(400, 'Enter your USN and date of birth.');
      user = await User.findOne({ role: 'student', usn: String(usn).trim().toUpperCase() });
      secret = dob;
    } else if (role === 'admin') {
      if (!username || !password) throw httpError(400, 'Enter your username and password.');
      user = await User.findOne({ role: 'admin', username: String(username).trim().toLowerCase() });
      secret = password;
    } else {
      throw httpError(400, 'Choose whether you are a student or an admin.');
    }

    if (!user || !(await user.matches(String(secret)))) {
      throw httpError(401, 'Those details do not match. Check them and try again.');
    }
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    });
    res.json({ token, user: publicUser(user) });
  })
);

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
