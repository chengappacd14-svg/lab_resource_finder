const router = require('express').Router();
const Request = require('../models/Request');
const Equipment = require('../models/Equipment');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');

router.use(protect, requireRole('admin'));

// Most borrowed equipment
router.get('/usage', wrap(async (req, res) => {
  const rows = await Request.aggregate([
    { $match: { status: { $in: ['Approved', 'Issued', 'Returned'] } } },
    { $group: { _id: '$equipment', timesBorrowed: { $sum: 1 }, unitsBorrowed: { $sum: '$quantity' } } },
    { $sort: { timesBorrowed: -1 } },
    { $limit: 10 },
    { $lookup: { from: Equipment.collection.name, localField: '_id', foreignField: '_id', as: 'eq' } },
    { $unwind: '$eq' },
    { $project: { name: '$eq.name', category: '$eq.category', lab: '$eq.lab', timesBorrowed: 1, unitsBorrowed: 1 } },
  ]);
  res.json(rows);
}));

// Full borrowing history (every request that was approved or later)
router.get('/history', wrap(async (req, res) => {
  res.json(
    await Request.find({ status: { $in: ['Approved', 'Issued', 'Returned'] } })
      .populate('student', 'name usn')
      .populate('equipment', 'name')
      .sort('-createdAt')
  );
}));

// Damaged list
router.get('/damaged', wrap(async (req, res) => {
  res.json(await Equipment.find({ $or: [{ status: 'Damaged' }, { damagedQty: { $gt: 0 } }] }).sort('name'));
}));

module.exports = router;
