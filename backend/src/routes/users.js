const router = require('express').Router();
const User = require('../models/User');
const Request = require('../models/Request');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

router.use(protect, requireRole('admin'));

const createOne = require('../utils/createUser');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// List users (never returns password hashes)
router.get('/', wrap(async (req, res) => {
  const { role, search } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: re }, { usn: re }, { username: re }];
  }
  res.json(await User.find(filter).select('-passwordHash').sort('role name').limit(500));
}));

// Register one user
router.post('/', wrap(async (req, res) => {
  const u = await createOne(req.body);
  res.status(201).json({ id: u._id, role: u.role, name: u.name });
}));

// Register many students at once: { students: [{ name, usn, dob }, ...] }
router.post('/bulk', wrap(async (req, res) => {
  const rows = req.body.students;
  if (!Array.isArray(rows) || !rows.length) throw httpError(400, 'No students found to add.');
  if (rows.length > 300) throw httpError(400, 'Add at most 300 students at a time.');
  let created = 0;
  const skipped = [];
  for (let i = 0; i < rows.length; i++) {
    try { await createOne({ ...rows[i], role: 'student' }); created++; }
    catch (e) { skipped.push({ row: i + 1, usn: rows[i].usn || '', reason: e.message }); }
  }
  res.json({ created, skipped });
}));

router.delete('/:id', wrap(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw httpError(404, 'User not found.');
  if (String(u._id) === String(req.user._id)) throw httpError(400, 'You cannot delete the account you are logged in with.');
  if (u.role === 'admin' && (await User.countDocuments({ role: 'admin' })) <= 1) throw httpError(400, 'You cannot delete the last admin.');
  if (u.role === 'student' && (await Request.exists({ student: u._id, status: { $in: ['Approved', 'Issued'] } })))
    throw httpError(400, 'This student has approved or issued items. Finish those requests first.');
  await u.deleteOne();
  res.json({ message: 'User deleted.' });
}));

module.exports = router;
