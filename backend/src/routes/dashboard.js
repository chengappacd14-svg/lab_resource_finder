const router = require('express').Router();
const Request = require('../models/Request');
const Equipment = require('../models/Equipment');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const { todayUTC } = require('../utils/dates');

router.use(protect);

router.get(
  '/student',
  requireRole('student'),
  wrap(async (req, res) => {
    const student = req.user._id;
    const [pending, approved, borrowed, overdue] = await Promise.all([
      Request.countDocuments({ student, status: 'Pending' }),
      Request.countDocuments({ student, status: 'Approved' }),
      Request.countDocuments({ student, status: 'Issued' }),
      Request.countDocuments({ student, status: 'Issued', returnDate: { $lt: todayUTC() } }),
    ]);
    res.json({ pending, approved, borrowed, overdue });
  })
);

router.get(
  '/admin',
  requireRole('admin'),
  wrap(async (req, res) => {
    const low = Number(process.env.LOW_STOCK_THRESHOLD) || 2;
    const [totalEquipment, pending, issued, overdue, damaged, lowStock] = await Promise.all([
      Equipment.countDocuments(),
      Request.countDocuments({ status: 'Pending' }),
      Request.countDocuments({ status: 'Issued' }),
      Request.countDocuments({ status: 'Issued', returnDate: { $lt: todayUTC() } }),
      Equipment.countDocuments({ $or: [{ status: 'Damaged' }, { damagedQty: { $gt: 0 } }] }),
      Equipment.find({ availableQty: { $lte: low } }).sort('availableQty').limit(10),
    ]);
    res.json({ totalEquipment, pending, issued, overdue, damaged, lowStock });
  })
);

module.exports = router;
