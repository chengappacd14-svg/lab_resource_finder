const router = require('express').Router();
const Feedback = require('../models/Feedback');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');

router.use(protect);

router.post(
  '/',
  requireRole('student'),
  wrap(async (req, res) => {
    const { equipmentId, message } = req.body;
    const doc = await Feedback.create({ student: req.user._id, equipment: equipmentId || undefined, message });
    res.status(201).json(doc);
  })
);

router.get(
  '/',
  requireRole('admin'),
  wrap(async (req, res) => {
    res.json(await Feedback.find().populate('student', 'name usn').populate('equipment', 'name').sort('-createdAt'));
  })
);

module.exports = router;
