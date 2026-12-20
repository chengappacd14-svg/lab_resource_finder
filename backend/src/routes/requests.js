const router = require('express').Router();
const Request = require('../models/Request');
const Equipment = require('../models/Equipment');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const notify = require('../utils/notify');
const { DAY, parseDay, todayUTC } = require('../utils/dates');

const maxDays = () => Number(process.env.MAX_BORROW_DAYS) || 14;
const fullPopulate = (q) => q.populate('student', 'name usn').populate('equipment', 'name image lab category');

router.use(protect);

router.get('/rules', (req, res) => res.json({ maxBorrowDays: maxDays() }));

// ---------- student ----------
router.get(
  '/mine',
  requireRole('student'),
  wrap(async (req, res) => {
    res.json(await fullPopulate(Request.find({ student: req.user._id }).sort('-createdAt')));
  })
);

router.post(
  '/',
  requireRole('student'),
  wrap(async (req, res) => {
    const { equipmentId, quantity = 1, borrowDate, returnDate } = req.body;
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) throw httpError(400, 'Quantity must be at least 1.');

    const borrow = parseDay(borrowDate);
    const ret = parseDay(returnDate);
    if (!borrow || !ret) throw httpError(400, 'Pick a borrow date and a return date.');
    if (borrow < todayUTC()) throw httpError(400, 'The borrow date cannot be in the past.');
    if (ret <= borrow) throw httpError(400, 'The return date must be after the borrow date.');
    if ((ret - borrow) / DAY > maxDays()) throw httpError(400, `You can borrow equipment for at most ${maxDays()} days.`);

    const item = await Equipment.findById(equipmentId);
    if (!item) throw httpError(404, 'Equipment not found.');
    if (item.status !== 'Available' || item.availableQty < 1) throw httpError(400, 'This equipment is not available right now.');
    if (qty > item.availableQty) throw httpError(400, `Only ${item.availableQty} unit(s) are available.`);

    const doc = await Request.create({ student: req.user._id, equipment: item._id, quantity: qty, borrowDate: borrow, returnDate: ret });
    res.status(201).json(doc);
  })
);

router.patch(
  '/:id/cancel',
  requireRole('student'),
  wrap(async (req, res) => {
    const doc = await Request.findOne({ _id: req.params.id, student: req.user._id });
    if (!doc) throw httpError(404, 'Request not found.');
    if (doc.status !== 'Pending') throw httpError(400, 'Only pending requests can be cancelled.');
    doc.status = 'Cancelled';
    await doc.save();
    res.json(doc);
  })
);

// ---------- admin ----------
router.get(
  '/',
  requireRole('admin'),
  wrap(async (req, res) => {
    const { status } = req.query;
    const filter = {};
    if (status === 'Overdue') Object.assign(filter, { status: 'Issued', returnDate: { $lt: todayUTC() } });
    else if (status) filter.status = status;
    res.json(await fullPopulate(Request.find(filter).sort('-createdAt')));
  })
);

async function loadWithStatus(id, expected) {
  const doc = await Request.findById(id).populate('equipment', 'name');
  if (!doc) throw httpError(404, 'Request not found.');
  if (doc.status !== expected) throw httpError(400, `This request is ${doc.status.toLowerCase()}, so it cannot be changed this way.`);
  return doc;
}

router.patch(
  '/:id/approve',
  requireRole('admin'),
  wrap(async (req, res) => {
    const doc = await loadWithStatus(req.params.id, 'Pending');
    // Atomic: only decrease stock if enough is still available
    const updated = await Equipment.findOneAndUpdate(
      { _id: doc.equipment._id, status: 'Available', availableQty: { $gte: doc.quantity } },
      { $inc: { availableQty: -doc.quantity } }
    );
    if (!updated) throw httpError(400, 'Not enough units are available to approve this request.');
    doc.status = 'Approved';
    await doc.save();
    await notify(doc.student, `Your request for ${doc.equipment.name} was approved. Collect it from the lab on your borrow date.`);
    res.json(doc);
  })
);

router.patch(
  '/:id/reject',
  requireRole('admin'),
  wrap(async (req, res) => {
    const reason = String(req.body.reason || '').trim();
    if (!reason) throw httpError(400, 'Give a reason for rejecting this request.');
    const doc = await loadWithStatus(req.params.id, 'Pending');
    doc.status = 'Rejected';
    doc.rejectReason = reason;
    await doc.save();
    await notify(doc.student, `Your request for ${doc.equipment.name} was rejected: ${reason}`);
    res.json(doc);
  })
);

router.patch(
  '/:id/issue',
  requireRole('admin'),
  wrap(async (req, res) => {
    const doc = await loadWithStatus(req.params.id, 'Approved');
    doc.status = 'Issued';
    doc.issuedOn = new Date();
    await doc.save();
    await notify(doc.student, `${doc.equipment.name} has been issued to you. Return it by ${doc.returnDate.toISOString().slice(0, 10)}.`);
    res.json(doc);
  })
);

router.patch(
  '/:id/return',
  requireRole('admin'),
  wrap(async (req, res) => {
    const { condition } = req.body;
    if (!['Good', 'Damaged'].includes(condition)) throw httpError(400, 'Record the condition as Good or Damaged.');
    const doc = await loadWithStatus(req.params.id, 'Issued');
    doc.status = 'Returned';
    doc.returnedOn = new Date();
    doc.condition = condition;
    await doc.save();
    // Good: back on the shelf. Damaged: goes to the damaged list instead.
    await Equipment.findByIdAndUpdate(
      doc.equipment._id,
      condition === 'Good' ? { $inc: { availableQty: doc.quantity } } : { $inc: { damagedQty: doc.quantity } }
    );
    await notify(doc.student, `Thanks for returning ${doc.equipment.name}.`);
    res.json(doc);
  })
);

module.exports = router;
