const router = require('express').Router();
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');

router.use(protect);

router.get('/', wrap(async (req, res) => res.json(await Notification.find({ user: req.user._id }).sort('-createdAt').limit(30))));

router.patch('/read-all', wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read.' });
}));

router.patch('/:id/read', wrap(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
  res.json({ message: 'Marked as read.' });
}));

module.exports = router;
